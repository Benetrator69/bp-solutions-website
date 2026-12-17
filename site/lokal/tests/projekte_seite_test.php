<?php
// php site/lokal/tests/projekte_seite_test.php  ·  Projektübersicht als Vorlage: gleich wie vorher, Karten aus projekt_karten(), Escaping
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/projekte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/projekte.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$t = texte_mischen(texte_liste('projekte')['felder'], []);
$karten = projekt_karten(projekt_zeilen_vorgabe(), projekt_status_vorgabe());
$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/projekte-vorher.html'));
$nachher = struktur(schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/projekte/') . projekte_seite_html($t, $karten) . schlicht_seite_ende());
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}
pruefe('Status der Karten = Vorgaben der Projektseiten', array_column($karten, 'status') === ['Erhältlich', 'iPhone-App in Entwicklung (TestFlight)', 'Im Einsatz', 'Eigenbau']);

$boese = $t;
$boese['einleitung'] = '<script>alert(1)</script>';
$boese['karten_weiter'] = '<b>weiter</b>';
$html = projekte_seite_html($boese, $karten);
pruefe('Texte werden escaped', !str_contains($html, '<script>') && !str_contains($html, '<b>weiter') && str_contains($html, '&lt;b&gt;weiter&lt;/b&gt;'));
pruefe('keine data-Marken für schlicht.js mehr', !preg_match('/data-(projekte|slug|feld|ebene|weiter)/', $html));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
