<?php
// php site/lokal/tests/lebenslauf_http_test.php  ·  /lebenslauf/ über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090):
// ohne eigenen Stand gleich wie vorher, keine Cookies, direkt in die Datenbank geschriebene Stände (ohne die Prüfung des Admin)
// escaped bzw. bei Ungültigkeit die Vorgabe – die Seite ist nie leer.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/lebenslauf.php';
require __DIR__ . '/struktur.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
/** @return array{0:int,1:string,2:string} Status, Kopfzeilen, Körper */
$hole = static function (string $pfad) use ($BASIS): array {
    $c = curl_init($BASIS . $pfad);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true]);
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
    ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL, 'j' => $json]
);
$loeschbedingung = 'page_id = :p AND (block_key = :k OR block_key LIKE "schlicht.lebenslauf.%")';
// Vor dem ersten Löschen sichern, im finally wieder einfügen: der Test hinterlässt die lokale DB wie vorgefunden.
$gesichert = db_fetch_all("SELECT page_id, block_key, type, content_json, sort_order FROM content_blocks WHERE $loeschbedingung", ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL]);
$aufraeumen = static fn () => db_execute("DELETE FROM content_blocks WHERE $loeschbedingung", ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL]);
$vorherHtml = (string) file_get_contents(__DIR__ . '/fixtures/lebenslauf-vorher.html');
$fixture = main_roh($vorherHtml);
$aufraeumen();
try {
    [$status, $kopf, $html] = $hole('/lebenslauf/');
    pruefe('Status 200, PHP-Seite (keine Rahmen-Marken der statischen Datei)', $status === 200 && !str_contains($html, '<!-- kopf -->'), (string) $status);
    pruefe('setzt kein Cookie', stripos($kopf, 'set-cookie') === false);
    $vorher = struktur($vorherHtml);
    $nachher = struktur($html);
    foreach (STRUKTUR_TEILE as $teil) {
        pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
    }
    pruefe('gleich wie vorher: jedes Element mit Attributen und Wortlaut', markup($vorherHtml) === markup($html));
    pruefe('gleich wie vorher: <main> Zeichen für Zeichen', main_roh($html) === $fixture);

    // gültiger eigener Stand mit Angriffstexten: wird gezeigt, alles escaped
    $cv = lebenslauf_vorgabe();
    $cv['name'] = '<script>alert(1)</script>';
    $cv['beruf'][0]['titel'] = '"><img src=x onerror=alert(1)>';
    $cv['kenntnisse'][0]['punkte'] = 'SQL, <b onclick="x">fett</b>';
    $cv['sprachen'][0]['niveau'] = '<a href="javascript:alert(1)">x</a>';
    $schreibe((string) json_encode($cv, JSON_UNESCAPED_UNICODE));
    [, , $html] = $hole('/lebenslauf/');
    pruefe('eigener Stand wird gezeigt, escaped', str_contains($html, '<p class="lead" data-cv-name>&lt;script&gt;alert(1)&lt;/script&gt;</p>') && str_contains($html, '<h3>&quot;&gt;&lt;img src=x onerror=alert(1)&gt;</h3>')
        && str_contains($html, '<li>&lt;b onclick=&quot;x&quot;&gt;fett&lt;/b&gt;</li>'));
    pruefe('kein Skript, kein Bild, kein javascript-Link', !str_contains($html, '<script>alert') && !str_contains($html, '<img') && !str_contains($html, 'href="javascript'));

    // ungültige Stände: Vorgabe statt leerer oder kaputter Seite
    $ungueltig = [
        'andere Version' => array_replace(lebenslauf_vorgabe(), ['version' => 2, 'name' => 'Version zwei']),
        'leere Liste' => array_replace(lebenslauf_vorgabe(), ['beruf' => [], 'name' => 'Ohne Beruf']),
        '21 Einträge' => array_replace(lebenslauf_vorgabe(), ['beruf' => array_fill(0, 21, lebenslauf_vorgabe()['beruf'][0]), 'name' => 'Zu viele']),
        'Zeitraum mit HTML' => array_replace_recursive(lebenslauf_vorgabe(), ['beruf' => [['zeitraum' => '<b>2020</b>']], 'name' => 'Falscher Zeitraum']),
        'Name zu lang' => array_replace(lebenslauf_vorgabe(), ['name' => str_repeat('n', 81)]),
    ];
    foreach ($ungueltig as $fall => $stand) {
        $schreibe((string) json_encode($stand, JSON_UNESCAPED_UNICODE));
        [$status, , $html] = $hole('/lebenslauf/');
        pruefe("ungültig ($fall): Status 200, Vorgabe", $status === 200 && main_roh($html) === $fixture, (string) $status);
    }
    $schreibe('"nur ein Text"');
    [$status, , $html] = $hole('/lebenslauf/');
    pruefe('gespeichert ist kein Objekt: Vorgabe', $status === 200 && main_roh($html) === $fixture);
    $aufraeumen();
    [, , $html] = $hole('/lebenslauf/');
    pruefe('ohne Eintrag wieder die Vorgabe', main_roh($html) === $fixture);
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
