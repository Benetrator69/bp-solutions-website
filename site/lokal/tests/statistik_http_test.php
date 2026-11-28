<?php
// php site/lokal/tests/statistik_http_test.php  ·  Besucherstatistik (Variante A, nur am Server) über HTTP gegen den LOKALEN Server
// (Standard http://127.0.0.1:8090) und die LOKALE Datenbank: Seiten, „/“ über raum.php, Lebenslauf-PDF, Chat, Methode/Status,
// Bots, GPC/DNT, Flutbremse, Löschung nach 24 Monaten, kein Cookie, alter Endpunkt weg. Dazu ein eigener Server ohne erreichbare
// Datenbank (127.0.0.1:8096): Seiten, Raum, PDF und Kontakt funktionieren, die Zählung scheitert nur still (eine Protokollzeile).
// Die heutigen Zeilen von statistik_tage werden vorher gesichert und am Ende (auch bei Fehlern) wiederhergestellt (nur lokale Testdatenbank).
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/statistik.php';
require __DIR__ . '/statistik_zustand.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** @return array{0:int,1:string,2:string} Status, Kopfzeilen, Körper */
function holen(string $url, string $methode = 'GET', array $kopf = [], string $ua = CHROME, ?string $text = null): array
{
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_CUSTOMREQUEST => $methode, CURLOPT_NOBODY => $methode === 'HEAD',
        CURLOPT_USERAGENT => $ua, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => $kopf]);
    if ($text !== null) { curl_setopt($c, CURLOPT_POSTFIELDS, $text); }
    $antwort = (string) curl_exec($c);
    $status = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    $laenge = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
    return [$status, substr($antwort, 0, $laenge), substr($antwort, $laenge)];
}
function anzahl(string $tag, string $pfad, string $ereignis): int
{
    return (int) (db_fetch_one('SELECT anzahl FROM statistik_tage WHERE tag = ? AND pfad = ? AND ereignis = ?', [$tag, $pfad, $ereignis])['anzahl'] ?? 0);
}
function summe(string $tag): int
{
    return (int) db_fetch_one('SELECT COALESCE(SUM(anzahl), 0) AS n FROM statistik_tage WHERE tag = ?', [$tag])['n'];
}

$site = realpath(__DIR__ . '/../..');
$heute = statistik_heute();
$gesichert = zustand_sichern($heute);
register_shutdown_function(static fn () => zustand_herstellen($heute, $gesichert)); // läuft auch nach Ausnahme oder exit
db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$heute]);

// Tabelle: nur Tagessummen je Seite und Ereignis
$spalten = array_column(db_fetch_all('SHOW COLUMNS FROM statistik_tage'), 'Field');
pruefe('Tabelle hat genau die vier Spalten tag, pfad, ereignis, anzahl', $spalten === ['tag', 'pfad', 'ereignis', 'anzahl'], implode(',', $spalten));

// alter Endpunkt ist weg
[$s] = holen("$BASIS/api/public/statistik/", 'POST', ['Content-Type: text/plain'], CHROME, '{"p":"/start/","e":"aufruf"}');
pruefe('alter Endpunkt /api/public/statistik/: 404', $s === 404, (string) $s);

// Seiten der schlichten Version
[$s, $k] = holen("$BASIS/start/");
pruefe('GET /start/: 200, kein Cookie', $s === 200 && stripos($k, 'Set-Cookie') === false, "$s");
pruefe('… gezählt als /start/ aufruf', anzahl($heute, '/start/', 'aufruf') === 1);
holen("$BASIS/start/?utm_source=test");
pruefe('zweiter Aufruf (mit Abfrage): Upsert auf 2, eine Zeile', anzahl($heute, '/start/', 'aufruf') === 2
    && (int) db_fetch_one('SELECT COUNT(*) AS n FROM statistik_tage WHERE tag = ?', [$heute])['n'] === 1);
foreach (['/projekte/marie/', '/blog/', '/datenschutz/', '/kontakt/'] as $p) {
    holen($BASIS . $p);
    pruefe("GET $p gezählt", anzahl($heute, $p, 'aufruf') === 1);
}

// nicht gezählt
$vorher = summe($heute);
$faelle = [
    'HEAD /start/' => ['/start/', 'HEAD', [], CHROME, 200],
    'POST /start/' => ['/start/', 'POST', [], CHROME, 200],
    'Sec-GPC: 1' => ['/start/', 'GET', ['Sec-GPC: 1'], CHROME, 200],
    'DNT: 1' => ['/start/', 'GET', ['DNT: 1'], CHROME, 200],
    'Googlebot' => ['/start/', 'GET', [], 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 200],
    'HeadlessChrome' => ['/start/', 'GET', [], 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36', 200],
    'leere Browserkennung' => ['/start/', 'GET', [], '', 200],
    '404-Seite' => ['/gibt-es-nicht/', 'GET', [], CHROME, 404],
    'unbekannter Blog-Artikel (404)' => ['/blog/gibt-es-nicht/', 'GET', [], CHROME, 404],
    'Admin' => ['/admin/login.php', 'GET', [], CHROME, 200],
];
foreach ($faelle as $name => [$pfad, $methode, $kopf, $ua, $erwartet]) {
    [$s] = holen($BASIS . $pfad, $methode, $kopf, $ua);
    pruefe("nicht gezählt: $name (Status $erwartet)", $s === $erwartet && summe($heute) === $vorher, "$s " . summe($heute));
}

// „/“ über raum.php: Datei unverändert, gezählt; HEAD nicht
[$s, $k, $b] = holen("$BASIS/");
pruefe('GET /: 200, Inhalt = index.html, text/html, no-cache', $s === 200 && $b === file_get_contents("$site/index.html")
    && stripos($k, 'Content-Type: text/html; charset=utf-8') !== false && stripos($k, 'Cache-Control: no-cache') !== false, "$s");
pruefe('GET /: Content-Length gesetzt (Antwort endet vor dem Zählen)', stripos($k, 'Content-Length: ' . filesize("$site/index.html")) !== false, $k);
usleep(300000);   // mit Content-Length ist curl fertig, sobald die Datei da ist; gezählt wird erst danach
pruefe('… gezählt als / aufruf', anzahl($heute, '/', 'aufruf') === 1);
[$s] = holen("$BASIS/", 'HEAD');
pruefe('HEAD /: 200, nicht gezählt', $s === 200 && anzahl($heute, '/', 'aufruf') === 1, (string) $s);

// Lebenslauf-PDF über lebenslauf-pdf.php: Datei unverändert, gezählt; HEAD (Prüfung im Raum) nicht
[$s, $k, $b] = holen("$BASIS/lebenslauf.pdf");
pruefe('GET /lebenslauf.pdf: 200, application/pdf, Inhalt = Datei', $s === 200 && stripos($k, 'Content-Type: application/pdf') !== false && $b === file_get_contents("$site/lebenslauf.pdf"), "$s");
usleep(300000);   // mit Content-Length ist curl fertig, sobald die Datei da ist; gezählt wird erst danach
pruefe('… gezählt als pdf (ohne Seite)', anzahl($heute, '-', 'pdf') === 1);
[$s, $k, $b] = holen("$BASIS/lebenslauf.pdf", 'HEAD');
pruefe('HEAD /lebenslauf.pdf: 200, application/pdf, nicht gezählt', $s === 200 && stripos($k, 'Content-Type: application/pdf') !== false && $b === '' && anzahl($heute, '-', 'pdf') === 1, (string) $s);

// Chat: nur beantwortete Fragen zählen (Status 200); ungültige Anfragen und falsche Methode nicht
$vorher = summe($heute);
[$s1] = holen("$BASIS/api/public/chat/");
[$s2] = holen("$BASIS/api/public/chat/", 'POST', ['Content-Type: application/json'], CHROME, '{"messages":"kaputt"}');
pruefe('Chat: GET 405, ungültige Frage 400/503, nichts gezählt', $s1 === 405 && in_array($s2, [400, 503], true) && summe($heute) === $vorher, "$s1 $s2");

// Flutbremse je Tag
db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$heute]);
db_execute('INSERT INTO statistik_tage (tag, pfad, ereignis, anzahl) VALUES (?, "/start/", "aufruf", ?)', [$heute, STATISTIK_MAX_TAG]);
holen("$BASIS/start/");
pruefe('ab ' . STATISTIK_MAX_TAG . ' Ereignissen am Tag wird nicht mehr gezählt', summe($heute) === STATISTIK_MAX_TAG);

// Löschung nach 24 Monaten (beim nächsten Zählen)
db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$heute]);
$grenze = statistik_grenze($heute);
$davor = (new DateTimeImmutable($grenze))->modify('-1 day')->format('Y-m-d');
db_execute('INSERT INTO statistik_tage (tag, pfad, ereignis, anzahl) VALUES (?, "/", "aufruf", 3), (?, "/", "aufruf", 4)', [$davor, $grenze]);
holen("$BASIS/start/");
pruefe('Tag vor der Grenze gelöscht, Grenztag bleibt', summe($davor) === 0 && summe($grenze) === 4);
db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$grenze]);

// Ohne erreichbare Datenbank: eigener Server auf einer Kopie mit Test-.env.php (die echte .env.php wird weder gelesen noch kopiert)
$tmp = sys_get_temp_dir() . '/statistik-ohne-db-' . bin2hex(random_bytes(4));
mkdir("$tmp/api/public", 0777, true);
foreach (['app', 'lokal', 'start', '404.php', 'raum.php', 'lebenslauf-pdf.php', 'lebenslauf.pdf', 'api/public/contact'] as $teil) {
    exec('cp -R ' . escapeshellarg("$site/$teil") . ' ' . escapeshellarg("$tmp/$teil"));
}
@unlink("$tmp/app/.env.php");
file_put_contents("$tmp/index.html", "<!doctype html><title>Raum</title>\n");
file_put_contents("$tmp/.env.php", "<?php\nreturn ['db_host' => 'db-nicht-erreichbar.invalid', 'db_name' => 'test', 'db_user' => 'test', 'db_pass' => 'test',"
    . " 'contact_to' => 'empfang@example.test', 'contact_from' => 'formular@example.test'];\n");
$log = "$tmp/server.log";
$server = proc_open([PHP_BINARY, '-d', "sendmail_path=cat >> $tmp/mail.log", '-S', '127.0.0.1:8096', '-t', $tmp, "$tmp/lokal/router.php"],
    [1 => ['file', $log, 'a'], 2 => ['file', $log, 'a']], $rohre);
usleep(500000);
$O = 'http://127.0.0.1:8096';
$json = ['Content-Type: application/json'];
$t0 = microtime(true);
[$sRaum, , $bRaum] = holen("$O/");
[$sStart, , $bStart] = holen("$O/start/");
[$sPdf, , $bPdf] = holen("$O/lebenslauf.pdf");
[$sKontakt, , $bKontakt] = holen("$O/api/public/contact/", 'POST', $json, CHROME, '{"name":"Test Person","email":"test@example.test","message":"Hallo","website":"","elapsed":5000}');
[$sTopf, , $bTopf] = holen("$O/api/public/contact/", 'POST', $json, CHROME, '{"name":"Test Person","email":"test@example.test","message":"Hallo","website":"spam","elapsed":5000}');
$dauer = microtime(true) - $t0;
usleep(200000);
proc_terminate($server);
proc_close($server);
$statistikZeilen = array_values(array_filter(explode("\n", (string) file_get_contents($log)), static fn (string $z): bool => str_contains($z, 'Statistik')));
pruefe('ohne Datenbank: Raum, Start, PDF liefern normal aus', $sRaum === 200 && $bRaum === "<!doctype html><title>Raum</title>\n" && $sStart === 200 && str_contains($bStart, '<main') && $sPdf === 200 && str_starts_with($bPdf, '%PDF-'), "$sRaum $sStart $sPdf");
pruefe('ohne Datenbank: Kontakt gesendet (200, Mail in der Datei)', $sKontakt === 200 && $bKontakt === '{"ok":true}' && str_contains((string) @file_get_contents("$tmp/mail.log"), 'Hallo'), "$sKontakt $bKontakt");
pruefe('ohne Datenbank: alle fünf Anfragen zusammen unter 5 s', $dauer < 5.0, sprintf('%.1f s', $dauer));
pruefe('ohne Datenbank: genau vier Zählversuche (Raum, Start, PDF, Kontakt; nicht der Honigtopf), Protokoll ohne Inhalte',
    count($statistikZeilen) === 4 && array_filter($statistikZeilen, static fn (string $z): bool => !str_ends_with($z, 'Statistik: Zählen fehlgeschlagen (PDOException)')) === [],
    implode(' | ', $statistikZeilen));
pruefe('ohne Datenbank: Honigtopf neutral 200', $sTopf === 200 && $bTopf === '{"ok":true}', "$sTopf $bTopf");
exec('rm -rf ' . escapeshellarg($tmp));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
