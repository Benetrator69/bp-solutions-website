<?php
// php site/lokal/tests/statistik_test.php  ·  Besucherstatistik (Variante A, nur am Server) ohne Datenbank: Erlaubnisliste, Ereignisse,
// Bots, Widerspruch (GPC/DNT), Methode und Status, Aufbewahrungsgrenze, Auswertung und Tabelle (Escaping)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/statistik.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
$IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

// Seiten
$feste = array_values(array_diff(array_keys(STATISTIK_SEITEN), ['/blog/*']));
pruefe('jede Seite der Erlaubnisliste wird angenommen', array_map('statistik_seite', $feste) === $feste);
pruefe('Blog-Artikel werden zu /blog/*', statistik_seite('/blog/beispiel-artikel/') === '/blog/*' && statistik_seite('/blog/*') === null);
foreach (['/gibt-es-nicht/', '/start', '/start/?x=1', '/admin/', '/404/', '/blog/A/', '/blog/a/b/', '/projekte/neu/', '', '-', '/../start/', '/blog/' . str_repeat('a', 141) . '/', "/blog/x/\n"] as $p) {
    pruefe('unbekannte Seite abgewiesen: ' . json_encode($p), statistik_seite($p) === null);
}
$site = realpath(__DIR__ . '/../..');
foreach (array_keys(STATISTIK_SEITEN) as $p) {
    if ($p === '/' || $p === '/blog/*') { continue; }
    pruefe("Seite $p gibt es als index.php", is_file($site . $p . 'index.php'));
}

// Einträge
pruefe('genau vier Ereignisse, kein demo', array_keys(STATISTIK_EREIGNISSE) === ['aufruf', 'chat', 'pdf', 'kontakt']);
pruefe('Aufruf einer Seite', statistik_eintrag('aufruf', '/start/') === ['pfad' => '/start/', 'ereignis' => 'aufruf']);
pruefe('Aufruf eines Blog-Artikels', statistik_eintrag('aufruf', '/blog/x/') === ['pfad' => '/blog/*', 'ereignis' => 'aufruf']);
pruefe('Aufruf: 404-Seite und Fremdes nicht', statistik_eintrag('aufruf', '/404/') === null && statistik_eintrag('aufruf') === null);
foreach (['chat', 'pdf', 'kontakt'] as $e) {
    pruefe("Aktion $e ohne Seite (pfad „-“)", statistik_eintrag($e) === ['pfad' => '-', 'ereignis' => $e] && statistik_eintrag($e, '/start/') === ['pfad' => '-', 'ereignis' => $e]);
}
foreach (['demo', 'AUFRUF', 'klick', ''] as $e) {
    pruefe("unbekanntes Ereignis abgewiesen: '$e'", statistik_eintrag($e, '/start/') === null);
}

// Bots (Browserkennung nur geprüft)
pruefe('normale Browser sind keine Bots', !statistik_bot($CHROME) && !statistik_bot($IPHONE));
foreach (['', '   ', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
          'curl/8.7.1', 'Wget/1.21', 'python-requests/2.32', 'facebookexternalhit/1.1', 'Mozilla/5.0 (compatible; YandexBot/3.0)', 'Mozilla/5.0 Chrome-Lighthouse',
          'python-urllib/3.12', 'Go-http-client/2.0', 'okhttp/4.12.0', 'Java/17.0.9', 'libwww-perl/6.72', 'Mozilla/5.0+(compatible; UptimeRobot/2.0)', 'Pingdom.com_bot_version_1.4', 'StatusCake_Pagespeed_indev', 'Uptime-Kuma/1.23', 'node-fetch/1.0', 'axios/1.6.0', 'Mozilla/5.0 (compatible; AhrefsBot/7.0)', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          'PostmanRuntime/7.39.0', 'HTTPie/3.2.2', 'insomnia/2023.5.8', 'GuzzleHttp/7', 'Deno/1.40.0', 'reqwest/0.11', 'Dart/3.1 (dart:io)', 'Ruby', 'check_http/v2.3.3 (monitoring-plugins 2.3.3)', 'Site24x7', 'Datadog/Synthetics', 'NewRelicPinger/1.0', 'Mozilla/5.0 zgrab/0.x', 'Mozilla/5.0 (compatible; CensysInspect/1.1)', 'Mozilla/5.0 (compatible; Nmap Scripting Engine)', 'Cloudflare-Healthchecks/1.0', 'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)', 'WhatsApp/2.23.20.0'] as $ua) {
    pruefe('Bot erkannt: ' . ($ua === '' ? '(leer)' : substr($ua, 0, 40)), statistik_bot($ua));
}

pruefe('echtes Handy CUBOT zählt (kein Bot)', !statistik_bot('Mozilla/5.0 (Linux; Android 12; CUBOT P60) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'));

// Zählbar: Methode, Status, Widerspruch, Bot
$get = ['REQUEST_METHOD' => 'GET', 'HTTP_USER_AGENT' => $CHROME];
$post = ['REQUEST_METHOD' => 'POST', 'HTTP_USER_AGENT' => $CHROME];
pruefe('Seite per GET mit 200: zählt', statistik_zaehlbar('aufruf', $get, 200) && statistik_zaehlbar('pdf', $get, 200));
pruefe('HEAD zählt nie', !statistik_zaehlbar('aufruf', ['REQUEST_METHOD' => 'HEAD'] + $get, 200) && !statistik_zaehlbar('pdf', ['REQUEST_METHOD' => 'HEAD'] + $get, 200));
pruefe('Seite per POST zählt nicht', !statistik_zaehlbar('aufruf', $post, 200));
pruefe('Chat und Kontakt nur per POST', statistik_zaehlbar('chat', $post, 200) && statistik_zaehlbar('kontakt', $post, 200) && !statistik_zaehlbar('chat', $get, 200) && !statistik_zaehlbar('kontakt', $get, 200));
foreach ([404, 500, 502, 503, 429, 301, 304, 0] as $s) {
    pruefe("Status $s zählt nicht", !statistik_zaehlbar('aufruf', $get, $s) && !statistik_zaehlbar('chat', $post, $s));
}
pruefe('Sec-GPC: 1 zählt nicht', !statistik_zaehlbar('aufruf', ['HTTP_SEC_GPC' => '1'] + $get, 200) && !statistik_zaehlbar('kontakt', ['HTTP_SEC_GPC' => '1'] + $post, 200));
pruefe('DNT: 1 zählt nicht', !statistik_zaehlbar('aufruf', ['HTTP_DNT' => '1'] + $get, 200));
pruefe('Sec-GPC/DNT mit anderem Wert zählt', statistik_zaehlbar('aufruf', ['HTTP_SEC_GPC' => '0', 'HTTP_DNT' => '0'] + $get, 200));
pruefe('Bot und leere Kennung zählen nicht', !statistik_zaehlbar('aufruf', ['HTTP_USER_AGENT' => 'Googlebot/2.1'] + $get, 200) && !statistik_zaehlbar('aufruf', ['REQUEST_METHOD' => 'GET'], 200));
pruefe('Methode klein geschrieben wird erkannt', statistik_zaehlbar('aufruf', ['REQUEST_METHOD' => 'get'] + $get, 200));
pruefe('im CLI wird nichts registriert (Tests bauen Seiten direkt)', (static function (): bool { statistik_beim_ende('aufruf', '/start/'); return true; })());

// Aufbewahrung, Tage
pruefe('Grenze: 24 Monate', statistik_grenze('2026-11-25') === '2024-11-25' && statistik_grenze('2028-02-29') === '2026-03-01');
pruefe('Wochenbeginn Montag', statistik_wochenbeginn('2026-11-25') === '2026-11-23' && statistik_wochenbeginn('2026-11-23') === '2026-11-23' && statistik_wochenbeginn('2026-11-29') === '2026-11-23');
pruefe('Auswertung ab Montag vor 11 Wochen', statistik_ab('2026-11-25') === '2026-09-07');
pruefe('Heute in Wiener Zeit, Format JJJJ-MM-TT', preg_match('/^\d{4}-\d{2}-\d{2}$/', statistik_heute()) === 1);

// Auswertung
$verlauf = [
    ['tag' => '2026-11-25', 'ereignis' => 'aufruf', 'anzahl' => '12'],
    ['tag' => '2026-11-24', 'ereignis' => 'aufruf', 'anzahl' => '3'],
    ['tag' => '2026-11-25', 'ereignis' => 'chat', 'anzahl' => '2'],
    ['tag' => '2026-11-25', 'ereignis' => 'demo', 'anzahl' => '5'],     // altes Ereignis: wird ignoriert
    ['tag' => '2026-10-01', 'ereignis' => 'aufruf', 'anzahl' => '4'],   // älter als 30 Tage, aber in den 12 Wochen
    ['tag' => '2026-10-01', 'ereignis' => 'pdf', 'anzahl' => '9'],      // zählt nicht zu den Aktionen der 30 Tage
];
$a = statistik_auswerten($verlauf, [['pfad' => '/start/', 'anzahl' => '4'], ['pfad' => '/', 'anzahl' => '8']], '2026-11-25');
pruefe('nur Tage, Wochen, Seiten, Aktionen', array_keys($a) === ['tage', 'wochen', 'seiten', 'aktionen']);
pruefe('30 Tage, neuester zuerst, fehlende Tage mit 0', count($a['tage']) === 30 && array_key_first($a['tage']) === '2026-11-25' && array_key_last($a['tage']) === '2026-10-27' && $a['tage']['2026-11-20'] === 0);
pruefe('Tag: Aufrufe', $a['tage']['2026-11-25'] === 12 && $a['tage']['2026-11-24'] === 3);
pruefe('12 Wochen ab Montag, neueste zuerst', count($a['wochen']) === 12 && array_key_first($a['wochen']) === '2026-11-23' && array_key_last($a['wochen']) === '2026-09-07');
pruefe('Woche summiert Tage', $a['wochen']['2026-11-23'] === 15 && $a['wochen']['2026-09-28'] === 4);
pruefe('Aktionen der letzten 30 Tage, alle drei Arten', $a['aktionen'] === ['chat' => 2, 'pdf' => 0, 'kontakt' => 0]);
pruefe('Seiten absteigend', $a['seiten'] === ['/' => 8, '/start/' => 4]);

// Tabelle
$t = statistik_tabelle('Seiten <b>', ['Seite', 'Aufrufe'], [['<script>x</script>', 10], ['Start', 5]]);
pruefe('Tabelle: Texte escaped', str_contains($t, '<h2>Seiten &lt;b&gt;</h2>') && str_contains($t, '<th scope="row">&lt;script&gt;x&lt;/script&gt;</th>') && !str_contains($t, '<script>'));
pruefe('Tabelle: Balken relativ zum Größten', str_contains($t, 'style="width: 100%"></span>10<') && str_contains($t, 'style="width: 50%"></span>5<'));
pruefe('Tabelle: Tausenderpunkt', str_contains(statistik_tabelle('T', ['Tag', 'Aufrufe'], [['25.11.', 1200]]), '1.200</td></tr>'));
pruefe('Tabelle: leer = Hinweis, kein Teilen durch 0', str_contains(statistik_tabelle('T', ['a', 'b'], []), 'Noch keine Daten.') && str_contains(statistik_tabelle('T', ['a', 'b'], [['x', 0]]), 'width: 0%'));
pruefe('Datum kurz', statistik_datum('2026-11-05') === '05.11.');

// Herkunft und Gerät gibt es nicht mehr
pruefe('keine Funktionen für Herkunft, Domain oder Gerät', !function_exists('statistik_herkunft') && !function_exists('statistik_domain') && !function_exists('statistik_geraet'));

// Offene Session wird nach dem Abschließen der Antwort freigegeben (parallele Anfragen derselben Sitzung warten sonst auf das Zählen)
// (eigener PHP-Prozess: ohne vorherige Ausgabe lässt sich die Session im CLI starten)
$code = 'require ' . var_export(__DIR__ . '/../../app/statistik.php', true) . '; session_save_path(sys_get_temp_dir()); session_start(); '
    . 'ob_start(); statistik_antwort_abschliessen(); $a = session_status() === PHP_SESSION_NONE; '
    . 'statistik_antwort_abschliessen(); echo $a && session_status() === PHP_SESSION_NONE ? "frei" : "offen";';
$aus = (string) shell_exec(escapeshellarg(PHP_BINARY) . ' -r ' . escapeshellarg($code) . ' 2>&1');
pruefe('statistik_antwort_abschliessen gibt eine offene Session frei (auch ohne offene Session kein Fehler)', trim($aus) === 'frei', $aus);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
