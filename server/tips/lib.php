<?php

declare(strict_types=1);

/**
 * Tipps-Vermittler (W11): reine Funktionen für Prüfung, Konfiguration, Cache und Ablauf. Kein Zugriff auf
 * $_SERVER, keine Ausgabe; der HTTP-Abruf wird als Funktion übergeben (Tests ohne Netz). Siehe README.md.
 *
 * Sicherheitsregeln: Der Schlüssel verlässt nur im Authorization-Kopf den Server, wird nie geloggt, nie ausgegeben
 * und nie in die Cache-Datei geschrieben. Dem Browser gehen nur geprüfte Tipps ohne Adresse oder Fremd-Fehlertexte zu.
 */

const TIPS_TTL = 300;              // Sekunden: so lange gilt der Cache als frisch
const TIPS_MAX_STALE = 86400;      // Sekunden: so alt darf der Cache bei API-Fehlern noch ausgeliefert werden
const TIPS_MAX_ENTRIES = 300;
const TIPS_LIMIT = 50;
const TIPS_CACHE_FILE = 'tips.json';
const TIPS_ISO = '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/';

function tips_text(mixed $value, int $max): ?string
{
    if (!is_string($value)) {
        return null;
    }
    $value = trim($value);
    if ($value === '' || mb_strlen($value) > $max || preg_match('/[\x00-\x1F\x7F]/u', $value) !== 0) {
        return null;
    }
    return $value;
}

// ISO-8601 mit Zeitzone; ungültige Kalenderdaten (30. Februar) fallen durch.
function tips_time(mixed $value): ?string
{
    if (!is_string($value) || preg_match(TIPS_ISO, $value) !== 1) {
        return null;
    }
    try {
        $date = new DateTimeImmutable($value);
    } catch (Exception) {
        return null;
    }
    $errors = DateTimeImmutable::getLastErrors();
    if ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0)) {
        return null;
    }
    return substr($date->format('Y-m-d'), 0, 10) === substr($value, 0, 10) ? $value : null;
}

/** Ein Eintrag der Tipps-API, geprüft und auf die bekannten Felder reduziert; null bei jedem Fehler. */
function tips_validate_entry(mixed $entry): ?array
{
    if (!is_array($entry) || !is_array($entry['match'] ?? null) || !is_array($entry['probs'] ?? null)) {
        return null;
    }
    $home = tips_text($entry['match']['home'] ?? null, 60);
    $away = tips_text($entry['match']['away'] ?? null, 60);
    $kickoff = tips_time($entry['match']['kickoff'] ?? null);
    if ($home === null || $away === null || $kickoff === null) {
        return null;
    }
    $probs = [];
    foreach (['home', 'draw', 'away'] as $side) {
        $p = $entry['probs'][$side] ?? null;
        if (!(is_float($p) || is_int($p)) || $p < 0 || $p > 1) {
            return null;
        }
        $probs[$side] = (float) $p;
    }
    if (abs(array_sum($probs) - 1.0) > 0.02) {
        return null;
    }
    $pick = $entry['pick'] ?? null;
    if ($pick !== null && (!is_string($pick) || preg_match('/^\d{1,2}:\d{1,2}$/', $pick) !== 1)) {
        return null;
    }
    $model = $entry['model'] ?? null;
    if ($model !== null && tips_text($model, 60) === null) {
        return null;
    }
    $generated = tips_time($entry['generatedAt'] ?? null);
    if ($generated === null) {
        return null;
    }
    return [
        'match' => ['home' => $home, 'away' => $away, 'kickoff' => $kickoff],
        'probs' => $probs,
        'pick' => $pick,
        'model' => $model === null ? null : tips_text($model, 60),
        'generatedAt' => $generated,
    ];
}

/**
 * Antwort der Tipps-API auswerten. Fehler werden nur neutral benannt (reason für das eigene Protokoll),
 * Fehlertexte der Fremd-API werden nicht übernommen.
 */
function tips_parse_body(int $status, ?string $body, ?string $transportError = null): array
{
    $fail = static fn (string $reason): array => ['ok' => false, 'error' => 'unavailable', 'reason' => $reason];
    if ($transportError !== null) {
        return $fail($transportError === 'timeout' ? 'timeout' : 'network');
    }
    if ($status !== 200) {
        return $fail(match ($status) { 401 => 'unauthorized', 400 => 'invalid_request', 500 => 'internal_error', default => 'status' });
    }
    try {
        $data = json_decode((string) $body, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return $fail('bad_json');
    }
    if (!is_array($data) || ($data['api_version'] ?? null) !== 'v1' || !is_array($data['tips'] ?? null) || !array_is_list($data['tips'])) {
        return $fail('bad_shape');
    }
    $tips = [];
    $skipped = 0;
    foreach (array_slice($data['tips'], 0, TIPS_MAX_ENTRIES) as $entry) {
        $clean = tips_validate_entry($entry);
        if ($clean === null) {
            $skipped++;
            continue;
        }
        $tips[] = $clean;
    }
    return ['ok' => true, 'tips' => $tips, 'skipped' => $skipped];
}

/**
 * Konfiguration: tips_api_url und tips_api_key aus der Server-Konfiguration (.env.php über app_config()),
 * sonst aus den Umgebungsvariablen TIPS_API_URL und TIPS_API_KEY. Testmodus (http://127.0.0.1 erlaubt) nur mit
 * TIPS_TEST_MODE=1 UND dem eingebauten PHP-Server (cli-server), also nie auf dem Hoster.
 */
function tips_config(array $app, callable $env, string $sapi = PHP_SAPI): array
{
    $url = (string) ($app['tips_api_url'] ?? '') ?: (string) ($env('TIPS_API_URL') ?: '');
    $key = (string) ($app['tips_api_key'] ?? '') ?: (string) ($env('TIPS_API_KEY') ?: '');
    return [
        'url' => rtrim(trim($url), '/'),
        'key' => trim($key),
        'testMode' => $sapi === 'cli-server' && (string) $env('TIPS_TEST_MODE') === '1',
    ];
}

function tips_url_allowed(string $url, bool $testMode): bool
{
    $parts = parse_url($url);
    if (!is_array($parts) || isset($parts['user']) || isset($parts['pass']) || empty($parts['host'])) {
        return false;
    }
    if (($parts['scheme'] ?? '') === 'https') {
        return true;
    }
    return $testMode && ($parts['scheme'] ?? '') === 'http' && $parts['host'] === '127.0.0.1';
}

function tips_request_url(string $base): string
{
    return rtrim($base, '/') . '/api/v1/tips?limit=' . TIPS_LIMIT;
}

function tips_cache_state(?array $cache, int $now, int $ttl = TIPS_TTL, int $maxStale = TIPS_MAX_STALE): string
{
    if ($cache === null || !is_int($cache['fetchedAt'] ?? null) || !is_array($cache['tips'] ?? null)) {
        return 'none';
    }
    $age = $now - $cache['fetchedAt'];
    if ($age < 0 || $age > $maxStale) {
        return 'expired';
    }
    return $age <= $ttl ? 'fresh' : 'stale';
}

function tips_cache_read(string $dir): ?array
{
    $raw = @file_get_contents($dir . '/' . TIPS_CACHE_FILE);
    if ($raw === false) {
        return null;
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : null;
}

// Atomar: erst in eine temporäre Datei, dann umbenennen. Enthält nur geprüfte Tipps und den Zeitpunkt.
function tips_cache_write(string $dir, array $tips, int $now): void
{
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        throw new RuntimeException('Cache-Ordner nicht anlegbar');
    }
    $tmp = tempnam($dir, 'tips');
    if ($tmp === false || file_put_contents($tmp, json_encode(['fetchedAt' => $now, 'tips' => $tips], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) === false || !rename($tmp, $dir . '/' . TIPS_CACHE_FILE)) {
        if ($tmp !== false) {
            @unlink($tmp);
        }
        throw new RuntimeException('Cache nicht schreibbar');
    }
}

function tips_success(array $cache, bool $stale): array
{
    return ['status' => 200, 'body' => ['ok' => true, 'tips' => $cache['tips'], 'fetchedAt' => gmdate('c', $cache['fetchedAt']), 'stale' => $stale]];
}

function tips_unavailable(): array
{
    return ['status' => 503, 'body' => ['ok' => false, 'error' => 'unavailable']];
}

/** Protokoll nur mit neutralem Grund, nie mit Schlüssel, Adresse oder Kopfzeilen. */
function tips_log(string $reason): void
{
    error_log('Tipps: ' . preg_replace('/[^a-z_]/', '', $reason));
}

/**
 * Ablauf: frischer Cache -> ausliefern. Sonst unter Dateisperre (Schutz vor Cache-Sturm) erneut prüfen und genau
 * einmal abrufen. Fehler -> Cache bis 24 h mit stale: true, sonst neutraler Fehler.
 * $http(string $url, string $key): array{status:int, body:?string, error:?string}
 */
function tips_serve(array $cfg, string $cacheDir, int $now, callable $http): array
{
    $cache = tips_cache_read($cacheDir);
    if (tips_cache_state($cache, $now) === 'fresh') {
        return tips_success($cache, false);
    }
    if ($cfg['url'] === '' || $cfg['key'] === '' || !tips_url_allowed($cfg['url'], (bool) $cfg['testMode'])) {
        tips_log('not_configured');
        return tips_cache_state($cache, $now) === 'stale' ? tips_success($cache, true) : tips_unavailable();
    }
    if (!is_dir($cacheDir)) {
        @mkdir($cacheDir, 0750, true);
    }
    $lock = @fopen($cacheDir . '/tips.lock', 'c');
    if ($lock !== false) {
        flock($lock, LOCK_EX);
    }
    try {
        $cache = tips_cache_read($cacheDir);                 // inzwischen von einer anderen Anfrage erneuert?
        if (tips_cache_state($cache, $now) === 'fresh') {
            return tips_success($cache, false);
        }
        $response = $http(tips_request_url($cfg['url']), $cfg['key']);
        $parsed = tips_parse_body((int) ($response['status'] ?? 0), $response['body'] ?? null, $response['error'] ?? null);
        if ($parsed['ok']) {
            if ($parsed['skipped'] > 0) {
                tips_log('skipped_entries');
            }
            try {
                tips_cache_write($cacheDir, $parsed['tips'], $now);
            } catch (RuntimeException) {
                tips_log('cache_write');
            }
            return tips_success(['fetchedAt' => $now, 'tips' => $parsed['tips']], false);
        }
        tips_log($parsed['reason']);
        return tips_cache_state($cache, $now) === 'stale' ? tips_success($cache, true) : tips_unavailable();
    } finally {
        if ($lock !== false) {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
}

/** Echter Abruf per cURL: nur GET, Verbindung 3 s, gesamt 6 s, keine Weiterleitungen, Schlüssel nur im Kopf. */
function tips_http_curl(string $url, string $key): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_HTTPGET => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 6,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS | CURLPROTO_HTTP,   // http nur, wenn tips_url_allowed es im Testmodus zuließ
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_MAXFILESIZE => 2_000_000,
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $key, 'Accept: application/json'],
        CURLOPT_USERAGENT => 'arbeitszimmer-tips/1',
    ]);
    $body = curl_exec($ch);
    $errno = curl_errno($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    if ($errno !== 0) {
        return ['status' => 0, 'body' => null, 'error' => $errno === CURLE_OPERATION_TIMEDOUT ? 'timeout' : 'network'];
    }
    return ['status' => $status, 'body' => is_string($body) ? $body : null, 'error' => null];
}
