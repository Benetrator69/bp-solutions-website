<?php
// php site/lokal/tests/projekte_test.php  ·  Projektdaten und -karten ohne Datenbank (übernimmt die Fälle aus schlicht-daten.test.mjs)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/projekte.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$fest = projekte_fest();
pruefe('vier Apps in fester Reihenfolge', PROJEKT_SLUGS === ['marie', 'fitwake', 'stundenaufzeichnung', 'lernapp'] && array_keys($fest) === PROJEKT_SLUGS);
pruefe('FitWake ohne Demo und ohne Mockup-Verweis', $fest['fitwake']['demo'] === null && !preg_match('/mockup|demos\//i', (string) json_encode($fest['fitwake'])));
pruefe('die anderen Apps mit Demo-Adresse', $fest['marie']['demo'] === '/demos/marie/' && $fest['stundenaufzeichnung']['demo'] === '/demos/stundenaufzeichnung/' && $fest['lernapp']['demo'] === '/demos/lernapp/');
pruefe('jedes Bild: Datei unter /assets/bilder/projekte/, Breite und Höhe', array_reduce($fest, static fn (bool $ok, array $p): bool => $ok && $p['bilder'] !== []
    && array_reduce($p['bilder'], static fn (bool $o, array $b): bool => $o && str_starts_with($b['src'], '/assets/bilder/projekte/') && is_int($b['breite']) && is_int($b['hoehe']), true), true));

pruefe('erster_satz schneidet nach dem ersten Satzende', erster_satz('Buchhaltung für die EAR. Mit Prüfsumme: ja.') === 'Buchhaltung für die EAR.' && erster_satz('Ohne Punkt') === 'Ohne Punkt' && erster_satz('  ') === '');
pruefe('Merkmale: Komma-Liste ohne Leerraum und leere Einträge', projekt_merkmale(' iOS, Web,, E/A-Rechnung ,') === ['iOS', 'Web', 'E/A-Rechnung'] && projekt_merkmale(' , ') === []);

$zeilen = [
    ['id' => 2, 'slug' => 'fitwake', 'title' => 'FitWake', 'summary' => 'Trainings-App. Zweiter Satz.', 'category' => 'Aktiv', 'year' => 2025, 'sort_order' => 20],
    ['id' => 5, 'slug' => 'rbi', 'title' => 'Marketing-Projekt RBI', 'summary' => 'x.', 'category' => 'Vergangen', 'year' => 2022, 'sort_order' => 60],
    ['id' => 1, 'slug' => 'marie', 'title' => 'Marie', 'summary' => 'Buchhaltung für die EAR. Mit Prüfsumme.', 'category' => 'Aktiv', 'year' => 2026, 'sort_order' => 10],
    ['id' => 9, 'slug' => '../böse', 'title' => 'X', 'summary' => 'y.', 'category' => 'aktiv', 'year' => null, 'sort_order' => 1],
    ['id' => 7, 'slug' => 'ohne-titel', 'title' => '', 'summary' => 'y.', 'category' => 'Aktiv', 'year' => null, 'sort_order' => 2],
];
$status = ['marie' => 'Erhältlich', 'fitwake' => 'Beta'];
pruefe('Karten: nur aktive mit gültigem Kurznamen und Titel, sortiert, erster Satz, Status', projekt_karten($zeilen, $status) === [
    ['slug' => 'marie', 'titel' => 'Marie', 'satz' => 'Buchhaltung für die EAR.', 'status' => 'Erhältlich', 'href' => '/projekte/marie/'],
    ['slug' => 'fitwake', 'titel' => 'FitWake', 'satz' => 'Trainings-App.', 'status' => 'Beta', 'href' => '/projekte/fitwake/'],
], (string) json_encode(projekt_karten($zeilen, $status), JSON_UNESCAPED_UNICODE));
pruefe('Karten: leere Daten ergeben keine Karten', projekt_karten([], $status) === []);
pruefe('Karten: neue App ohne Status bekommt keine Status-Zeile', projekt_karten([['id' => 3, 'slug' => 'neu', 'title' => 'Neu', 'summary' => 'S.', 'category' => 'Aktiv', 'sort_order' => 1]], $status)[0]['status'] === '');

$html = projekt_karten_html([['slug' => 'neu', 'titel' => 'A <b>&', 'satz' => 'Satz "x".', 'status' => '', 'href' => '/projekte/neu/']], 2, 'Zur Projektseite');
pruefe('Karten-HTML: Ebene 2, maskiert, Weiter-Hinweis, ohne Status-Zeile', $html === "        <li>\n          <article class=\"karte\">\n"
    . "            <h2><a href=\"/projekte/neu/\">A &lt;b&gt;&amp;</a></h2>\n            <p>Satz &quot;x&quot;.</p>\n"
    . "            <p class=\"weiter\" aria-hidden=\"true\">Zur Projektseite</p>\n          </article>\n        </li>", $html);
$html = projekt_karten_html([['slug' => 'marie', 'titel' => 'Marie', 'satz' => 'S.', 'status' => 'Beta', 'href' => '/projekte/marie/']], 3);
pruefe('Karten-HTML: Ebene 3 mit Status, ohne Weiter-Hinweis', str_contains($html, '<h3><a href="/projekte/marie/">Marie</a></h3>') && str_contains($html, '<p class="status">Beta</p>') && !str_contains($html, 'weiter'));

$vorgabe = projekt_zeilen_vorgabe();
pruefe('Rückfallzeilen: die vier Apps, aktiv, mit Kurztext und Jahr', array_column($vorgabe, 'slug') === PROJEKT_SLUGS
    && array_reduce($vorgabe, static fn (bool $ok, array $z): bool => $ok && $z['category'] === 'Aktiv' && $z['summary'] !== '' && $z['year'] === 2026, true));
pruefe('Kopf aus der Tabelle: Titel, ganzer Kurztext, Jahr', projekt_kopf('marie', $zeilen) === ['titel' => 'Marie', 'satz' => 'Buchhaltung für die EAR. Mit Prüfsumme.', 'jahr' => '2026']);
pruefe('Kopf ohne Zeile in der Tabelle: Rückfallwerte', projekt_kopf('lernapp', $zeilen) === ['titel' => 'LernApp', 'satz' => $fest['lernapp']['summary'], 'jahr' => '2026']);
pruefe('Kopf: fehlendes Jahr und leerer Kurztext aus den Rückfallwerten', projekt_kopf('marie', [['slug' => 'marie', 'title' => 'Marie', 'summary' => ' ', 'year' => null]]) === ['titel' => 'Marie', 'satz' => $fest['marie']['summary'], 'jahr' => '2026']);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
