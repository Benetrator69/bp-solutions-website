<?php

declare(strict_types=1);

/**
 * VORSCHLAG (Paket W11), nicht in static-cms eingebaut. Ziel nach Prüfung: static-cms/api/public/tips/index.php
 * zusammen mit lib.php im selben Ordner. Siehe README.md.
 *
 * Vermittler zwischen dem Schal-Egg im Raum und der Tipps-API der PL-Elo-App. Der Browser fragt nur diese Adresse
 * auf der eigenen Seite; der Server ruft die Tipps-API mit dem Schlüssel auf, prüft die Antwort, cacht sie 300 s
 * und gibt nur geprüfte Tipps zurück: {ok, tips:[…], fetchedAt, stale} oder {ok:false, error:"unavailable"}.
 */

require_once __DIR__ . '/lib.php';

// Im eingebauten static-cms: Konfiguration aus app_config() (.env.php). Für den lokalen Test ohne static-cms:
// nur Umgebungsvariablen und ein Cache-Ordner aus TIPS_CACHE_DIR.
$bootstrap = __DIR__ . '/../../../app/bootstrap.php';
$app = [];
$cacheDir = null;
if (is_file($bootstrap)) {
    require_once $bootstrap;
    $app = app_config();
    $cacheDir = APP_ROOT . '/storage/tips-cache';
}
$env = static fn (string $name): string|false => getenv($name);
$cfg = tips_config($app, $env);
if ($cacheDir === null) {
    $cacheDir = (string) ($env('TIPS_CACHE_DIR') ?: sys_get_temp_dir() . '/tips-cache');
}

function tips_send(array $result): never
{
    http_response_code($result['status']);
    header_remove('X-Powered-By');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header($result['status'] === 200 ? 'Cache-Control: public, max-age=' . TIPS_TTL : 'Cache-Control: no-store');
    echo json_encode($result['body'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method !== 'GET') {
    header('Allow: GET');
    tips_send(['status' => 405, 'body' => ['ok' => false, 'error' => 'method_not_allowed']]);
}

try {
    tips_send(tips_serve($cfg, $cacheDir, time(), 'tips_http_curl'));
} catch (Throwable) {
    tips_log('internal');                  // ohne Meldungstext: er könnte Teile der Konfiguration enthalten
    tips_send(tips_unavailable());
}
