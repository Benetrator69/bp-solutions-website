<?php
// php site/lokal/tests/arbeitsweise_seite_test.php  ·  Arbeitsweise als Vorlage: gleich wie vorher, Grundsätze aus services, Escaping
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/leistungen.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/arbeitsweise.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$t = texte_mischen(texte_liste('arbeitsweise')['felder'], []);
$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/arbeitsweise-vorher.html'));
$nachher = struktur(schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/arbeitsweise/') . arbeitsweise_seite_html($t, leistungen_vorgabe()) . schlicht_seite_ende());
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}

pruefe('Grundsätze: nur Einträge mit Titel und Text, getrimmt, Reihenfolge bleibt', leistungen_gueltig([
    ['title' => ' A ', 'description' => 'a', 'label' => 'x'], ['title' => '', 'description' => 'b'], ['title' => 'C', 'description' => '  '], ['title' => 'D', 'description' => 'd'],
]) === [['title' => 'A', 'description' => 'a'], ['title' => 'D', 'description' => 'd']]);

$boese = $t;
$boese['schritt3_text'] = '<script>alert(1)</script>';
$html = arbeitsweise_seite_html($boese, [['title' => '<b>T</b>', 'description' => '"><img src=x onerror=alert(1)>']]);
pruefe('Texte und Grundsätze werden escaped', !str_contains($html, '<script>') && !str_contains($html, '<b>T') && !str_contains($html, '<img src=x') && str_contains($html, '<li><h3>&lt;b&gt;T&lt;/b&gt;</h3>'));
pruefe('keine data-Marken für schlicht.js mehr', !preg_match('/data-(leistungen|feld)/', $html));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
