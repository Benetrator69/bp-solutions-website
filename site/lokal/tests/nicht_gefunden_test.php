<?php
// php site/lokal/tests/nicht_gefunden_test.php  ·  404 als Vorlage: gleich wie vorher (noindex), Escaping;
// dazu über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090): unbekannte Adresse → Status 404 mit dieser Seite.
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/nicht_gefunden.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$t = texte_mischen(texte_liste('nicht-gefunden')['felder'], []);
$html = schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/404/', true) . nicht_gefunden_html($t) . schlicht_seite_ende();
$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/404-vorher.html'));
$nachher = struktur($html);
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}
pruefe('kein Menüpunkt als aktuell markiert', !str_contains($html, 'aria-current'));

$boese = $t;
$boese['titel'] = '<script>alert(1)</script>';
pruefe('Texte werden escaped', !str_contains(nicht_gefunden_html($boese), '<script>') && str_contains(nicht_gefunden_html($boese), '&lt;script&gt;'));

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
foreach (['/gibt-es-nicht/', '/app/texte.php'] as $pfad) {
    $c = curl_init($BASIS . $pfad);
    curl_setopt($c, CURLOPT_RETURNTRANSFER, true);
    $body = (string) curl_exec($c);
    $code = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    pruefe("lokaler Server $pfad: Status 404 mit der PHP-Fehlerseite", $code === 404 && str_contains($body, '<h1>Seite nicht gefunden</h1>') && !str_contains($body, '<!-- kopf -->'), "$code");
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
