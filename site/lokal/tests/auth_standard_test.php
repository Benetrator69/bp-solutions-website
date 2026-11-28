<?php
// php site/lokal/tests/auth_standard_test.php  ·  Kein Standard-Admin: seed.sql ohne Konto, reservierte Domains und bekannte Standard-Passwörter werden abgelehnt.
// Legt Testkonten mit Zufalls-E-Mail an (am Ende gelöscht). Läuft nur gegen die lokale Testdatenbank.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$_SERVER['REMOTE_ADDR'] = '203.0.113.' . random_int(1, 250);
$zaehlerDir = rtrim((string) app_config()['login_attempt_dir'], '/');
$vorher = glob($zaehlerDir . '/*') ?: [];
$log = tempnam(sys_get_temp_dir(), 'errlog');
ini_set('error_log', $log);
ini_set('log_errors', '1');

// 1. seed.sql legt kein Konto an
$seed = (string) file_get_contents(__DIR__ . '/../../database/seed.sql');
pruefe('seed.sql: kein Benutzer-Insert mit Hash', !preg_match('/INSERT INTO users[^;]*\$2y\$/s', $seed));
pruefe('seed.sql: kein admin@example.com', !str_contains($seed, 'admin@example.com'));

// 2. reservierte Domains (Passwort wäre korrekt und stark)
$stark = bin2hex(random_bytes(12));
$tag = bin2hex(random_bytes(4));
$konten = [];
foreach (['example.com', 'example.org', 'example.net', 'konto.test', 'konto.invalid', 'konto.localhost', 'sub.example.com'] as $domain) {
    $konten[] = "test+$tag@$domain";
}
$gut = "test+$tag@bp-solutions.at";
foreach ($konten as $mail) {
    db_execute('INSERT INTO users (email, password_hash, role) VALUES (:e, :h, "admin")', ['e' => $mail, 'h' => password_hash($stark, PASSWORD_DEFAULT)]);
}
try {
    foreach ($konten as $mail) {
        pruefe('Domain gesperrt: ' . substr($mail, strpos($mail, '@')), login_user($mail, $stark) === false);
    }

    // 3. Standard-Passwörter (Konto mit echtem Hash des schwachen Passworts)
    foreach (['password', 'admin', 'admin123', '123456', 'changeme', 'change-me'] as $i => $schwach) {
        $mail = "test+$tag-$i@bp-solutions.at";
        $konten[] = $mail;
        db_execute('INSERT INTO users (email, password_hash, role) VALUES (:e, :h, "admin")', ['e' => $mail, 'h' => password_hash($schwach, PASSWORD_DEFAULT)]);
        pruefe("Standard-Passwort abgelehnt: $schwach", login_user($mail, $schwach) === false);
    }
    $logText = (string) file_get_contents($log);
    pruefe('Log: Standard-Passwort vermerkt', str_contains($logText, 'Anmeldung mit Standard-Passwort abgelehnt'));
    pruefe('Log: weder Passwort noch E-Mail', !str_contains($logText, 'changeme') && !str_contains($logText, $tag));
} finally {
    foreach ($konten as $mail) {
        db_execute('DELETE FROM users WHERE email = :e', ['e' => $mail]);
    }
    unlink($log);
    foreach (array_diff(glob($zaehlerDir . '/*') ?: [], $vorher) as $f) { unlink($f); }
}
echo $fehler === 0 ? "ALLE OK\n" : "$fehler FEHLER\n";
exit($fehler === 0 ? 0 : 1);
