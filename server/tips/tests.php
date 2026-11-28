<?php

declare(strict_types=1);

/**
 * Tests ohne Framework für den Tipps-Vermittler (W11). Aufruf: php server/tips/tests.php
 * Ausgabe je Fall „ok“ oder „FEHLER“, Exit-Code 1, sobald ein Fall fehlschlägt.
 */

require __DIR__ . '/lib.php';

$failures = 0;
function check(string $name, bool $condition, string $detail = ''): void
{
    global $failures;
    if ($condition) { echo "ok      {$name}\n"; return; }
    $failures++;
    echo "FEHLER  {$name}" . ($detail !== '' ? " ({$detail})" : '') . "\n";
}

function good_entry(array $patch = []): array
{
    $entry = [
        'match' => ['home' => 'Liverpool', 'away' => 'Arsenal', 'kickoff' => '2026-11-22T17:30:00+01:00'],
        'probs' => ['home' => 0.5213, 'draw' => 0.2601, 'away' => 0.2186],
        'pick' => '2:1',
        'model' => 'PL-Elo',
        'generatedAt' => '2026-11-19T06:00:00+01:00',
    ];
    return array_replace_recursive($entry, $patch);
}
function body(array $tips, string $version = 'v1'): string
{
    return json_encode(['api_version' => $version, 'tips' => $tips]);
}

// ---------- Einträge ----------
$e = tips_validate_entry(good_entry());
check('gültiger Eintrag wird angenommen', $e !== null && $e['match']['home'] === 'Liverpool' && $e['pick'] === '2:1' && abs($e['probs']['home'] - 0.5213) < 1e-9);
check('Ausgabe enthält nur die bekannten Felder', $e !== null && array_keys($e) === ['match', 'probs', 'pick', 'model', 'generatedAt']);
$extra = good_entry(); $extra['secret'] = 'x'; $extra['match']['venue'] = 'Anfield';
$e = tips_validate_entry($extra);
check('fremde Zusatzfelder werden nicht durchgereicht', $e !== null && !isset($e['secret']) && !isset($e['match']['venue']));
check('pick null ist gültig', tips_validate_entry(good_entry(['pick' => null])) !== null && tips_validate_entry(good_entry(['pick' => null]))['pick'] === null);
$noPick = good_entry(); unset($noPick['pick']);
check('fehlendes pick zählt als null', tips_validate_entry($noPick) !== null && tips_validate_entry($noPick)['pick'] === null);

$bad = [
    'fehlendes match' => (function () { $x = good_entry(); unset($x['match']); return $x; })(),
    'fehlender Gast' => (function () { $x = good_entry(); unset($x['match']['away']); return $x; })(),
    'leerer Heimname' => good_entry(['match' => ['home' => '  ']]),
    'Name zu lang' => good_entry(['match' => ['home' => str_repeat('x', 61)]]),
    'Name mit Steuerzeichen' => good_entry(['match' => ['home' => "Liver\npool"]]),
    'Name als Zahl' => good_entry(['match' => ['home' => 7]]),
    'probs als Text' => good_entry(['probs' => ['home' => '0.5']]),
    'probs fehlt' => (function () { $x = good_entry(); unset($x['probs']['draw']); return $x; })(),
    'probs negativ' => good_entry(['probs' => ['home' => -0.1, 'draw' => 0.6, 'away' => 0.5]]),
    'probs-Summe weit weg von 1' => good_entry(['probs' => ['home' => 0.7, 'draw' => 0.3, 'away' => 0.3]]),
    'probs in Prozent' => good_entry(['probs' => ['home' => 52, 'draw' => 26, 'away' => 22]]),
    'ungültiges Anstoßdatum' => good_entry(['match' => ['kickoff' => 'morgen']]),
    'Anstoß ohne Zeitzone' => good_entry(['match' => ['kickoff' => '2026-11-22T17:30:00']]),
    'Anstoß unmöglicher Tag' => good_entry(['match' => ['kickoff' => '2026-02-30T17:30:00+01:00']]),
    'ungültiges generatedAt' => good_entry(['generatedAt' => 'gestern']),
    'pick-Format' => good_entry(['pick' => 'Sieg']),
    'pick dreistellig' => good_entry(['pick' => '100:1']),
    'pick als Zahl' => good_entry(['pick' => 21]),
    'model kein Text' => good_entry(['model' => ['x']]),
    'kein Objekt' => 'Liverpool',
];
foreach ($bad as $name => $entry) {
    check("fehlerhafter Eintrag abgewiesen: {$name}", tips_validate_entry($entry) === null);
}
check('probs-Summe knapp neben 1 (Rundung) ist gültig', tips_validate_entry(good_entry(['probs' => ['home' => 0.3334, 'draw' => 0.3333, 'away' => 0.3334]])) !== null);

// ---------- Antwort der Tipps-API ----------
$r = tips_parse_body(200, body([good_entry(), good_entry(['pick' => null]), ['kaputt' => true], good_entry(['probs' => ['home' => 'x']])]));
check('gültige Antwort: fehlerhafte Einträge übersprungen, gültige bleiben', $r['ok'] === true && count($r['tips']) === 2 && $r['skipped'] === 2);
$r = tips_parse_body(200, body([]));
check('leere Liste ist gültig', $r['ok'] === true && $r['tips'] === []);
foreach ([[401, '{"api_version":"v1","error":"unauthorized"}', 'unauthorized'], [400, '{"api_version":"v1","error":"invalid_request"}', 'invalid_request'], [500, '{"api_version":"v1","error":"internal_error"}', 'internal_error'], [503, '', 'status']] as [$status, $raw, $reason]) {
    $r = tips_parse_body($status, $raw);
    check("HTTP {$status} wird zu unavailable ({$reason})", $r['ok'] === false && $r['error'] === 'unavailable' && $r['reason'] === $reason);
}
$r = tips_parse_body(200, '{"api_version":"v1","tips":[');
check('kaputtes JSON wird zu unavailable', $r['ok'] === false && $r['reason'] === 'bad_json');
$r = tips_parse_body(200, body([good_entry()], 'v2'));
check('falsche api_version wird abgewiesen', $r['ok'] === false && $r['reason'] === 'bad_shape');
$r = tips_parse_body(200, '{"api_version":"v1","tips":"keine Liste"}');
check('tips keine Liste wird abgewiesen', $r['ok'] === false && $r['reason'] === 'bad_shape');
$r = tips_parse_body(0, null, 'timeout');
check('Zeitüberschreitung wird zu unavailable', $r['ok'] === false && $r['reason'] === 'timeout');
$many = array_fill(0, 320, good_entry());
check('höchstens 300 Einträge', count(tips_parse_body(200, body($many))['tips']) === 300);

// ---------- Konfiguration und Adresse ----------
$env = fn (array $vars) => fn (string $name) => $vars[$name] ?? false;
$c = tips_config(['tips_api_url' => 'https://elo.example/', 'tips_api_key' => 'k'], $env([]));
check('Konfiguration aus .env.php', $c['url'] === 'https://elo.example' && $c['key'] === 'k' && $c['testMode'] === false);
$c = tips_config([], $env(['TIPS_API_URL' => 'https://elo.example', 'TIPS_API_KEY' => 'k2']));
check('Rückfall auf Umgebungsvariablen', $c['url'] === 'https://elo.example' && $c['key'] === 'k2');
check('Testmodus nur mit eingebautem PHP-Server', tips_config([], $env(['TIPS_TEST_MODE' => '1']), 'apache2handler')['testMode'] === false && tips_config([], $env(['TIPS_TEST_MODE' => '1']), 'cli-server')['testMode'] === true);
check('Adresse: https erlaubt', tips_url_allowed('https://elo.example', false));
check('Adresse: http abgewiesen', !tips_url_allowed('http://elo.example', false));
check('Adresse: http://127.0.0.1 nur im Testmodus', tips_url_allowed('http://127.0.0.1:8098', true) && !tips_url_allowed('http://127.0.0.1:8098', false));
check('Adresse: im Testmodus kein anderer http-Host', !tips_url_allowed('http://localhost:8098', true) && !tips_url_allowed('http://elo.example', true));
check('Adresse: kein Benutzer/Passwort in der URL', !tips_url_allowed('https://user:pw@elo.example', false));
check('Abrufadresse mit limit', tips_request_url('https://elo.example') === 'https://elo.example/api/v1/tips?limit=50');

// ---------- Cache ----------
$now = 1_800_000_000;
check('Cache frisch', tips_cache_state(['fetchedAt' => $now - 100, 'tips' => []], $now) === 'fresh');
check('Cache abgelaufen, aber als Reserve nutzbar', tips_cache_state(['fetchedAt' => $now - 400, 'tips' => []], $now) === 'stale');
check('Cache älter als 24 h unbrauchbar', tips_cache_state(['fetchedAt' => $now - 90_000, 'tips' => []], $now) === 'expired');
check('kein Cache', tips_cache_state(null, $now) === 'none');
check('Cache aus der Zukunft gilt nicht als frisch', tips_cache_state(['fetchedAt' => $now + 1000, 'tips' => []], $now) === 'expired');

// ---------- Ablauf mit Cache-Datei und nachgebildeter API ----------
$dir = sys_get_temp_dir() . '/tips-test-' . bin2hex(random_bytes(4));
$cfg = ['url' => 'https://elo.example', 'key' => 'test-key', 'testMode' => false];
$calls = 0;
$okHttp = function (string $url, string $key) use (&$calls) { $calls++; return ['status' => 200, 'body' => body([good_entry()]), 'error' => null]; };
$failHttp = function (string $url, string $key) use (&$calls) { $calls++; return ['status' => 500, 'body' => '{"api_version":"v1","error":"internal_error"}', 'error' => null]; };
$timeoutHttp = function (string $url, string $key) use (&$calls) { $calls++; return ['status' => 0, 'body' => null, 'error' => 'timeout']; };

$res = tips_serve($cfg, $dir, $now, $okHttp);
check('erster Abruf holt von der API', $calls === 1 && $res['status'] === 200 && $res['body']['ok'] === true && $res['body']['stale'] === false && count($res['body']['tips']) === 1 && $res['body']['fetchedAt'] === gmdate('c', $now));
check('Antwort ohne Schlüssel und ohne Adresse', !str_contains(json_encode($res), 'test-key') && !str_contains(json_encode($res), 'elo.example'));
$res = tips_serve($cfg, $dir, $now + 200, $okHttp);
check('zweiter Abruf innerhalb von 300 s trifft die API nicht', $calls === 1 && $res['body']['ok'] === true && $res['body']['stale'] === false);
$res = tips_serve($cfg, $dir, $now + 400, $failHttp);
check('API-Fehler mit Cache unter 24 h: alter Stand mit stale', $calls === 2 && $res['status'] === 200 && $res['body']['ok'] === true && $res['body']['stale'] === true && $res['body']['fetchedAt'] === gmdate('c', $now));
$res = tips_serve($cfg, $dir, $now + 400, $timeoutHttp);
check('Zeitüberschreitung mit Cache: alter Stand mit stale', $res['body']['stale'] === true);
$res = tips_serve($cfg, $dir, $now + 90_000, $failHttp);
check('API-Fehler mit Cache über 24 h: neutraler Fehler', $res['status'] === 503 && $res['body'] === ['ok' => false, 'error' => 'unavailable']);
$res = tips_serve($cfg, $dir, $now + 90_100, $okHttp);
check('nach Fehler wieder frisch', $res['body']['ok'] === true && $res['body']['stale'] === false);
check('Cache-Datei liegt im Cache-Ordner', is_file($dir . '/tips.json'));

$before = $calls;
$res = tips_serve(['url' => '', 'key' => '', 'testMode' => false], $dir . '-leer', $now, $okHttp);
check('ohne Konfiguration: neutraler Fehler, kein Abruf', $res['status'] === 503 && $res['body']['error'] === 'unavailable' && $calls === $before);
$res = tips_serve(['url' => 'http://elo.example', 'key' => 'k', 'testMode' => false], $dir . '-http', $now, $okHttp);
check('http-Adresse ohne Testmodus: kein Abruf', $res['status'] === 503 && $calls === $before);

// aufräumen
foreach ([$dir, $dir . '-leer', $dir . '-http'] as $d) { foreach (glob($d . '/*') ?: [] as $f) { unlink($f); } @rmdir($d); }

echo $failures === 0 ? "\nAlle Fälle grün.\n" : "\n{$failures} Fall/Fälle fehlgeschlagen.\n";
exit($failures === 0 ? 0 : 1);
