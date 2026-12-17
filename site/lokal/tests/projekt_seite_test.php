<?php
// php site/lokal/tests/projekt_seite_test.php  ·  Projektseiten als Vorlage: je App gleich wie vorher, Escaping, FitWake ohne Demo
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/projekte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/projekt.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$vorgaben = static fn (string $seite): array => texte_mischen(texte_liste($seite)['felder'], []);
$g = $vorgaben('projektseite');
$seiten = [];
foreach (PROJEKT_SLUGS as $slug) {
    $t = $vorgaben('projekt-' . $slug);
    $seiten[$slug] = $html = schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], "/projekte/$slug/")
        . projekt_seite_html($slug, $t, $g, projekt_kopf($slug, [])) . schlicht_seite_ende();
    $vorher = struktur((string) file_get_contents(__DIR__ . "/fixtures/projekt-$slug-vorher.html"));
    $nachher = struktur($html);
    foreach (STRUKTUR_TEILE as $teil) {
        pruefe("$slug gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
    }
    $altFelder = preg_grep('/^bild\d+_alt$/', array_keys(texte_liste('projekt-' . $slug)['felder']));
    pruefe("$slug: so viele Alt-Text-Felder wie Bilder im Code", count($altFelder) === count(projekte_fest()[$slug]['bilder']));
    pruefe("$slug: genau eine h1, jedes Bild mit Alt-Text ab 20 Zeichen", substr_count($html, '<h1') === 1 && preg_match_all('/<img [^>]*alt="[^"]{20,}"/', $html) === count(projekte_fest()[$slug]['bilder']));
    pruefe("$slug: keine veralteten Aussagen", !preg_match('/Quellcode ist privat|Repositories sind privat|prüfen|Beta|FitWake Plus|595/', $html));
}
pruefe('FitWake: kein Demo-Kasten, Status TestFlight', !preg_match('/Demo öffnen|mockup|\/demos\//i', $seiten['fitwake']) && str_contains($seiten['fitwake'], 'iPhone-App in Entwicklung (TestFlight)'));
pruefe('Marie: Demo-Knopf', str_contains($seiten['marie'], '<a class="knopf knopf-voll" href="/demos/marie/">Demo öffnen</a>'));
pruefe('Marie: Stand-Text', str_contains($seiten['marie'], 'Marie ist erhältlich.'));
pruefe('FitWake: Hinweis auf automatische Tests', str_contains($seiten['fitwake'], 'mehrere hundert automatische Tests'));

$t = $vorgaben('projekt-marie');
$t['einleitung'] = '<script>alert(1)</script>';
$t['bild1_alt'] = '" onerror="alert(1)';
$t['merkmale'] = '<b>x</b>, y';
$html = projekt_seite_html('marie', $t, $g, ['titel' => '<i>T</i>', 'satz' => 'S', 'jahr' => '2026']);
pruefe('Texte und Werte aus der Tabelle werden escaped', !str_contains($html, '<script>') && !str_contains($html, '" onerror=') && !str_contains($html, '<b>x')
    && !str_contains($html, '<i>T') && str_contains($html, 'alt="&quot; onerror=&quot;alert(1)"') && str_contains($html, '<li>&lt;b&gt;x&lt;/b&gt;</li><li>y</li>'));
pruefe('keine data-Marken für schlicht.js mehr', !preg_match('/data-(projekt|feld)/', $html));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
