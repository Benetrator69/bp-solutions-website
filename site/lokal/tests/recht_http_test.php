<?php
// php site/lokal/tests/recht_http_test.php  ·  Impressum und Datenschutz über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090):
// gleich wie vorher, keine Cookies (so steht es in der Datenschutzerklärung), gespeicherte Texte – auch direkt in die
// Datenbank geschriebene – escaped bzw. gesäubert, nach dem Löschen wieder die Vorgabe.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/struktur.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
/** @return array{0:int,1:string,2:string} Status, Kopfzeilen, Körper */
$hole = static function (string $pfad) use ($BASIS): array {
    $c = curl_init($BASIS . $pfad);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true]);
    $antwort = (string) curl_exec($c);
    $laenge = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
    return [(int) curl_getinfo($c, CURLINFO_RESPONSE_CODE), substr($antwort, 0, $laenge), substr($antwort, $laenge)];
};

$id = texte_seiten_id();
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND (block_key LIKE "schlicht.impressum.%" OR block_key LIKE "schlicht.datenschutz.%")', ['p' => $id]);
$aufraeumen();
try {
    foreach (['impressum', 'datenschutz'] as $name) {
        $vorherHtml = (string) file_get_contents(__DIR__ . "/fixtures/$name-vorher.html");
        [$status, $kopf, $html] = $hole("/$name/");
        pruefe("$name: Status 200, PHP-Seite (keine Rahmen-Marken der statischen Datei)", $status === 200 && !str_contains($html, '<!-- kopf -->'), (string) $status);
        pruefe("$name: setzt kein Cookie", stripos($kopf, 'set-cookie') === false);
        $vorher = struktur($vorherHtml);
        $nachher = struktur($html);
        foreach (STRUKTUR_TEILE as $teil) {
            pruefe("$name gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
        }
        pruefe("$name gleich wie vorher: jedes Element mit Attributen und Wortlaut", markup($vorherHtml) === markup($html));
    }

    // direkt in die Datenbank geschrieben (ohne die Prüfung des Admin): Ausgabe trotzdem sicher
    texte_speichern('datenschutz', [
        'ki_assistent_titel' => 'KI <b>',
        'ki_assistent_text' => "<script>alert(1)</script>\n\n[x](javascript:alert(1)) [Mail](mailto:a@b.at)",
    ]);
    [, , $html] = $hole('/datenschutz/');
    pruefe('gespeicherte Überschrift escaped, Sprungmarke bleibt', str_contains($html, "<div class=\"recht-abschnitt\" id=\"ki-assistent\">\n      <h2>6. KI &lt;b&gt;</h2>"));
    pruefe('gespeicherter Text gesäubert: kein Skript, kein javascript-Link, mailto-Link', !str_contains($html, '<script>alert') && !str_contains($html, 'href="javascript') && str_contains($html, '<a href="mailto:a@b.at">Mail</a>'));
    $aufraeumen();
    [, , $html] = $hole('/datenschutz/');
    pruefe('ohne Einträge wieder die Vorgabe', markup($html) === markup((string) file_get_contents(__DIR__ . '/fixtures/datenschutz-vorher.html')));
} finally {
    $aufraeumen();
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
