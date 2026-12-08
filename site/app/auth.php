<?php

declare(strict_types=1);

function current_user(): ?array
{
    app_start_session();
    $userId = $_SESSION['user_id'] ?? null;

    if (!is_int($userId) && !ctype_digit((string) $userId)) {
        return null;
    }

    return db_fetch_one(
        'SELECT id, email, role FROM users WHERE id = :id LIMIT 1',
        ['id' => (int) $userId]
    );
}

function require_admin(): array
{
    $user = current_user();
    if ($user === null || ($user['role'] ?? '') !== 'admin') {
        redirect('/admin/login.php');
    }

    return $user;
}

function csrf_token(): string
{
    app_start_session();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="' . h(csrf_token()) . '">';
}

function verify_csrf(): void
{
    app_start_session();
    $posted = (string) ($_POST['csrf_token'] ?? '');
    $stored = (string) ($_SESSION['csrf_token'] ?? '');

    if ($posted === '' || $stored === '' || !hash_equals($stored, $posted)) {
        http_response_code(403);
        exit('CSRF validation failed');
    }
}

const LOGIN_STANDARD_PASSWOERTER = ['password', 'admin', 'admin123', '123456', 'changeme', 'change-me'];

/** Reservierte Domains (RFC 2606/6761) sind nie ein echtes Admin-Konto. */
function login_email_reserved(string $email): bool
{
    $host = strtolower(substr(strrchr($email, '@') ?: '', 1));
    return preg_match('/(^|\.)(example\.(com|org|net)|test|invalid|localhost|example)$/', $host) === 1;
}

/** Fehlversuch zählen und 1 s warten (bremst verteiltes Raten). */
function login_failed(string $email): bool
{
    record_login_failure($email);
    usleep(1000000);
    return false;
}

function login_user(string $email, string $password): bool
{
    if (login_is_rate_limited($email)) {
        return false;
    }

    $user = db_fetch_one(
        'SELECT id, password_hash FROM users WHERE email = :email LIMIT 1',
        ['email' => $email]
    );

    if ($user === null || login_email_reserved($email) || !password_verify($password, $user['password_hash'])) {
        return login_failed($email);
    }

    // Das Passwort stimmt, steht aber in öffentlichen Listen: kein Zugang (gleiche Antwort wie bei falschem Passwort).
    if (in_array($password, LOGIN_STANDARD_PASSWOERTER, true)) {
        error_log('Anmeldung mit Standard-Passwort abgelehnt');
        return login_failed($email);
    }

    app_start_session();
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    clear_login_failures($email);

    return true;
}

function logout_user(): void
{
    app_start_session();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'] ?? '', (bool) $params['secure'], (bool) $params['httponly']);
    }
    session_destroy();
}

const LOGIN_FENSTER = 900;          // Sekunden: Fehlversuche zählen 15 Minuten
const LOGIN_MAX_KOMBINATION = 8;    // je E-Mail + Herkunft
const LOGIN_MAX_HERKUNFT = 20;      // je Herkunft, egal welche E-Mail
// R3 (Übergabe 01.12.2026): je Konto über alle Herkünfte, gegen Durchprobieren mit wechselnden IPs (Botnetz).
// Preis: 30 Fehlversuche sperren auch den echten Admin bis zu 15 Minuten.
const LOGIN_MAX_KONTO = 30;

function login_is_rate_limited(string $email): bool
{
    return count(read_login_attempts(login_attempt_file($email))) >= LOGIN_MAX_KOMBINATION
        || count(read_login_attempts(login_attempt_file(null))) >= LOGIN_MAX_HERKUNFT
        || count(read_login_attempts(login_konto_file($email))) >= LOGIN_MAX_KONTO;
}

function record_login_failure(string $email): void
{
    login_cleanup_attempts();
    foreach ([[login_attempt_file($email), LOGIN_MAX_KOMBINATION], [login_attempt_file(null), LOGIN_MAX_HERKUNFT], [login_konto_file($email), LOGIN_MAX_KONTO]] as [$path, $max]) {
        $attempts = read_login_attempts($path);
        $attempts[] = time();
        write_login_attempts($path, array_slice($attempts, -$max));
    }
}

function clear_login_failures(string $email): void
{
    foreach ([login_attempt_file($email), login_konto_file($email)] as $path) {
        if (is_file($path)) {
            unlink($path);
        }
    }
}

function read_login_attempts(string $path): array
{
    if (!is_file($path)) {
        return [];
    }

    $decoded = json_decode((string) file_get_contents($path), true);
    if (!is_array($decoded)) {
        return [];
    }

    $cutoff = time() - LOGIN_FENSTER;
    return array_values(array_filter(
        array_map('intval', $decoded),
        static fn (int $timestamp): bool => $timestamp >= $cutoff
    ));
}

function write_login_attempts(string $path, array $attempts): void
{
    $dir = dirname($path);
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }

    file_put_contents($path, json_encode($attempts), LOCK_EX);
}

/** Zählerdatei je E-Mail + Herkunft, mit $email = null je Herkunft. Die IP liegt nur als HMAC mit Tagessalz vor. */
function login_attempt_file(?string $email): string
{
    $dir = rtrim((string) app_config()['login_attempt_dir'], '/');
    $salt = login_daily_salt($dir);
    $ip = hash_hmac('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), $salt);
    if ($email === null) {
        return $dir . '/ip-' . $ip . '.json';
    }
    return $dir . '/pair-' . hash_hmac('sha256', strtolower(trim($email)) . '|' . $ip, $salt) . '.json';
}

/** Zählerdatei je Konto (E-Mail), unabhängig von der Herkunft; die E-Mail liegt nur als HMAC mit Tagessalz vor. */
function login_konto_file(string $email): string
{
    $dir = rtrim((string) app_config()['login_attempt_dir'], '/');
    return $dir . '/konto-' . hash_hmac('sha256', strtolower(trim($email)), login_daily_salt($dir)) . '.json';
}

/** Zufälliges Salz, das jeden Tag neu entsteht (Datei wird nach einem Tag mit aufgeräumt). */
function login_daily_salt(string $dir): string
{
    $file = $dir . '/salt-' . date('Y-m-d') . '.key';
    if (!is_file($file)) {
        if (!is_dir($dir)) {
            mkdir($dir, 0700, true);
        }
        $tmp = $file . '.' . bin2hex(random_bytes(4));
        file_put_contents($tmp, bin2hex(random_bytes(32)));
        rename($tmp, $file);
    }
    return (string) file_get_contents($file);
}

function login_cleanup_attempts(): void
{
    $dir = rtrim((string) app_config()['login_attempt_dir'], '/');
    foreach (glob($dir . '/*') ?: [] as $file) {
        if (is_file($file) && filemtime($file) < time() - 86400) {
            unlink($file);
        }
    }
}
