<?php
// php site/lokal/tests/start_seite_test.php  ·  Startseite als Vorlage: gleiche Texte, Überschriften, Links wie vorher; Escaping
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/projekte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/start.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/start-vorher.html'));
$t = texte_mischen(texte_liste('start')['felder'], []);
$karten = projekt_karten(projekt_zeilen_vorgabe(), projekt_status_vorgabe());
$nachher = struktur(schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/start/') . start_seite_html($t, $karten) . schlicht_seite_ende());

foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}

$boese = $t;
$boese['einleitung'] = '<script>alert(1)</script>';
$boese['knopf_projekte'] = '"><img src=x onerror=alert(1)>';
$html = start_seite_html($boese, $karten);
pruefe('kurz-Felder werden escaped', !str_contains($html, '<script>') && !str_contains($html, '<img src=x') && str_contains($html, '&lt;script&gt;'));
pruefe('keine data-Marken mehr (schlicht.js ersetzt nichts)', !preg_match('/data-(cms|projekte|slug|feld|ebene)/', $html));
pruefe('Karten aus projekt_karten() mit Status, Ebene h3', str_contains($html, '<h3><a href="/projekte/marie/">Marie</a></h3>') && str_contains($html, '<p class="status">Erhältlich</p>'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
