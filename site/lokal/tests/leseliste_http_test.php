<?php
// php site/lokal/tests/leseliste_http_test.php  ·  /leseliste/ und /api/public/leseliste/ über HTTP gegen den LOKALEN Server
// (Standard http://127.0.0.1:8090) und die LOKALE Datenbank: ohne Baustein „Die Leseliste folgt.“, keine Cookies, Cache-Header,
// direkt in die Datenbank geschriebene Stände (ohne die Prüfung des Admin) kommen escaped bzw. nur veröffentlicht heraus,
// ungültige Stände (auch mit unsicheren Links) ergeben eine leere Liste – Seite und Endpunkt sind nie kaputt. Der Test stellt den Baustein danach wieder her.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/leseliste.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
/** @return array{0:int,1:string,2:string} Status, Kopfzeilen, Körper */
$hole = static function (string $pfad, string $methode = 'GET') use ($BASIS): array {
    $c = curl_init($BASIS . $pfad);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_CUSTOMREQUEST => $methode, CURLOPT_NOBODY => $methode === 'HEAD']);
    $antwort = curl_exec($c);
    if ($antwort === false || curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 0) {
        throw new RuntimeException("Server $BASIS nicht erreichbar"); // kein exit: das finally stellt die DB wieder her
    }
    $antwort = (string) $antwort;
    $laenge = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
    return [(int) curl_getinfo($c, CURLINFO_RESPONSE_CODE), substr($antwort, 0, $laenge), substr($antwort, $laenge)];
};

$id = texte_seiten_id();
$schreibe = static fn (string $json) => db_execute(
    'INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, "json", :j, 0) ON DUPLICATE KEY UPDATE content_json = VALUES(content_json)',
    ['p' => $id, 'k' => LESELISTE_SCHLUESSEL, 'j' => $json]
);
$gesichert = db_fetch_all('SELECT page_id, block_key, type, content_json, sort_order FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => LESELISTE_SCHLUESSEL]);
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => LESELISTE_SCHLUESSEL]);
$eintrag = static fn (string $titel, string $typ, array $mehr = []): array => array_replace(['typ' => $typ, 'titel' => $titel, 'autor' => 'A. Autor', 'grund' => 'Kurz und gut.', 'grund_en' => 'Secret EN', 'link' => $typ === 'artikel' ? 'https://example.org/a' : ''], $mehr);
$json = static fn (array $e, int $version = 1): string => (string) json_encode(['version' => $version, 'eintraege' => $e], JSON_UNESCAPED_UNICODE);
$leer = '{"ok":true,"eintraege":[]}';
$aufraeumen();
try {
    // ohne Baustein
    [$status, $kopf, $html] = $hole('/leseliste/');
    pruefe('Seite: Status 200, „Die Leseliste folgt.“, keine Rahmen-Marken der alten statischen Dateien', $status === 200 && str_contains($html, '<p class="lead">Die Leseliste folgt.</p>') && !str_contains($html, '<!-- kopf -->'), (string) $status);
    pruefe('Seite: setzt kein Cookie, genau eine h1, Menüpunkt aktuell', stripos($kopf, 'set-cookie') === false && substr_count($html, '<h1>') === 1 && str_contains($html, '<a href="/leseliste/" aria-current="page">Leseliste</a>'));
    pruefe('Seitentitel und Beschreibung', str_contains($html, '<title>Leseliste · Benedikt Pirker</title>') && str_contains($html, '<meta name="description" content="Bücher und Artikel, die Benedikt Pirker'));
    [, , $start] = $hole('/start/');
    pruefe('Menüpunkt auf anderen Seiten, nicht als aktuell', str_contains($start, '<li><a href="/leseliste/">Leseliste</a></li>') && !str_contains($start, '<a href="/leseliste/" aria-current'));
    [$status, $kopf, $body] = $hole('/api/public/leseliste/');
    pruefe('Endpunkt ohne Baustein: 200, JSON, leere Liste', $status === 200 && stripos($kopf, 'Content-Type: application/json') !== false && $body === $leer, $body);
    pruefe('Endpunkt: Cache-Control public, max-age=60; kein Cookie', stripos($kopf, 'Cache-Control: public, max-age=60') !== false && stripos($kopf, 'set-cookie') === false);
    [$status, $kopf, $body] = $hole('/api/public/leseliste/', 'POST');
    pruefe('Endpunkt: POST → 405 mit Allow, no-store', $status === 405 && stripos($kopf, 'Allow: GET, HEAD') !== false && stripos($kopf, 'Cache-Control: no-store') !== false && str_contains($body, 'method_not_allowed'), (string) $status);
    [$status, , $body] = $hole('/api/public/leseliste/', 'HEAD');
    pruefe('Endpunkt: HEAD → 200 ohne Körper', $status === 200 && $body === '');

    // gültiger Stand mit Angriffstexten: wird gezeigt, alles escaped; Reihenfolge nach Typ (Bücher, Artikel)
    $schreibe($json([
        $eintrag('Artikel eins', 'artikel', ['link' => 'https://example.org/artikel?a=1&b=2']),
        $eintrag('<script>alert(1)</script>', 'buch', ['autor' => 'A & B', 'grund' => '"><img src=x onerror=alert(1)>']),
        $eintrag('Buch mit Link', 'buch', ['link' => 'https://example.org/buch']),
    ]));
    [, , $html] = $hole('/leseliste/');
    pruefe('Seite: Gruppen in fester Reihenfolge (Bücher, Artikel)', strpos($html, '>Bücher</h2>') < strpos($html, 'Buch mit Link') && strpos($html, 'Buch mit Link') < strpos($html, '>Artikel</h2>') && strpos($html, '>Artikel</h2>') < strpos($html, 'Artikel eins'));
    pruefe('Seite: Einträge escaped, keine Skripte oder Bilder aus Eingaben', str_contains($html, '<h3>&lt;script&gt;alert(1)&lt;/script&gt;</h3>') && str_contains($html, '<p class="lese-autor">A &amp; B</p>') && str_contains($html, '<p>&quot;&gt;&lt;img src=x onerror=alert(1)&gt;</p>')
        && !str_contains($html, '<script>alert') && !str_contains($html, '<img') && !str_contains($html, 'Die Leseliste folgt.'));
    pruefe('Seite: Links nur mit https, neuer Tab, noopener noreferrer, & im Attribut escaped; Eintrag ohne Link ohne <a>', substr_count($html, '<a href="https://') === 2 && substr_count($html, 'target="_blank" rel="noopener noreferrer"') === 2
        && str_contains($html, '<a href="https://example.org/artikel?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">Artikel eins</a>') && !preg_match('~<a href="(?!https://)~', preg_match('~<main.*</main>~s', $html, $haupt) ? $haupt[0] : $html));
    pruefe('Seite: englischer Satz erscheint nicht, kein Lesestatus', !str_contains($html, 'Secret EN') && !str_contains($html, 'Lese gerade') && !str_contains($html, 'Gelesen'));
    [, , $body] = $hole('/api/public/leseliste/');
    $antwort = json_decode($body, true);
    pruefe('Endpunkt: nur typ, titel, autor, grund, link – englischer Satz nicht veröffentlicht', is_array($antwort) && $antwort['ok'] === true && count($antwort['eintraege']) === 3
        && array_keys($antwort['eintraege'][0]) === ['typ', 'titel', 'autor', 'grund', 'link'] && !str_contains($body, 'Secret EN') && !str_contains($body, 'grund_en') && !str_contains($body, 'status'), $body);
    pruefe('Endpunkt: Reihenfolge nach Typ, Text unverändert (der Raum setzt ihn als Text ein), Links als gespeichert', array_column($antwort['eintraege'] ?? [], 'titel') === ['<script>alert(1)</script>', 'Buch mit Link', 'Artikel eins']
        && array_column($antwort['eintraege'] ?? [], 'link') === ['', 'https://example.org/buch', 'https://example.org/artikel?a=1&b=2'] && array_column($antwort['eintraege'] ?? [], 'typ') === ['buch', 'buch', 'artikel']);

    // ungültige Stände: leere Liste statt kaputter Seite (auch unsichere Links, die am Admin vorbei in die Datenbank kamen)
    $ungueltig = [
        'andere Version' => $json([$eintrag('Version zwei', 'buch')], 2),
        'unbekannter Typ' => $json([$eintrag('Falscher Typ', 'zeitschrift')]),
        'alter Stand mit Status statt Typ' => (string) json_encode(['version' => 1, 'eintraege' => [['titel' => 'Alt', 'autor' => 'A', 'grund' => 'G', 'grund_en' => '', 'status' => 'lese']]]),
        'Titel leer' => $json([$eintrag('', 'buch')]),
        'Titel zu lang' => $json([$eintrag(str_repeat('t', 81), 'buch')]),
        'Artikel ohne Link' => $json([$eintrag('Ohne Link', 'artikel', ['link' => ''])]),
        'Link javascript:' => $json([$eintrag('Skript', 'artikel', ['link' => 'javascript:alert(1)'])]),
        'Link data:' => $json([$eintrag('Daten', 'buch', ['link' => 'data:text/html,<script>alert(1)</script>'])]),
        'Link http:' => $json([$eintrag('Unverschlüsselt', 'buch', ['link' => 'http://example.org/'])]),
        'Link mit Benutzer' => $json([$eintrag('Benutzer', 'artikel', ['link' => 'https://user:pw@example.org/'])]),
        'Link mit Anführungszeichen' => $json([$eintrag('Anführung', 'artikel', ['link' => 'https://example.org/"onmouseover="x'])]),
        'Link zu lang' => $json([$eintrag('Lang', 'artikel', ['link' => 'https://example.org/' . str_repeat('a', 281)])]),
        '31 Einträge' => $json(array_fill(0, 31, $eintrag('Zu viele', 'buch'))),
        'kein Objekt' => '"nur ein Text"',
        'Eintraege kein Array' => '{"version":1,"eintraege":"x"}',
    ];
    foreach ($ungueltig as $fall => $stand) {
        $schreibe($stand);
        [$status, , $html] = $hole('/leseliste/');
        [$statusApi, , $body] = $hole('/api/public/leseliste/');
        pruefe("ungültig ($fall): Seite 200 mit „Die Leseliste folgt.“ ohne Links, Endpunkt 200 mit leerer Liste", $status === 200 && str_contains($html, 'Die Leseliste folgt.') && !str_contains($html, '<li class="lese-eintrag">') && !str_contains($html, 'target="_blank"') && $statusApi === 200 && $body === $leer, "$status $statusApi $body");
    }
    $schreibe($json([]));
    [, , $html] = $hole('/leseliste/');
    pruefe('gültiger leerer Stand: „Die Leseliste folgt.“', str_contains($html, 'Die Leseliste folgt.'));
    $aufraeumen();
    [, , $body] = $hole('/api/public/leseliste/');
    pruefe('ohne Eintrag wieder leer', $body === $leer);
    $sitemap = (string) file_get_contents(__DIR__ . '/../../sitemap.xml');
    pruefe('Sitemap nennt /leseliste/', str_contains($sitemap, '<loc>https://www.bp-solutions.at/leseliste/</loc>'));
} catch (RuntimeException $e) {
    fwrite(STDERR, 'ABBRUCH: ' . $e->getMessage() . "\n");
    $abbruch = true;
} finally {
    $aufraeumen();
    foreach ($gesichert as $z) {
        db_execute('INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, :t, :j, :s)',
            ['p' => $z['page_id'], 'k' => $z['block_key'], 't' => $z['type'], 'j' => $z['content_json'], 's' => $z['sort_order']]);
    }
}

if (!empty($abbruch)) {
    exit(2);
}
echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
