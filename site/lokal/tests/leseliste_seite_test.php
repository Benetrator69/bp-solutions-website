<?php
// php site/lokal/tests/leseliste_seite_test.php  ·  Seitenvorlage /leseliste/ ohne Datenbank: Gruppen, Links, Escaping, Leertext; Textliste „leseliste“
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/leseliste.php';
require __DIR__ . '/../../app/seiten/leseliste.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$eintrag = static fn (string $titel, string $typ = 'buch', array $mehr = []): array => array_replace(['typ' => $typ, 'titel' => $titel, 'autor' => 'A. Autor', 'grund' => 'Kurz und gut.', 'grund_en' => '', 'link' => $typ === 'artikel' ? 'https://example.org/a' : ''], $mehr);
$liste = static fn (array ...$e): array => ['eintraege' => $e];

// Seitenvorlage
$t = array_map(static fn (array $f): string => $f['vorgabe'], texte_liste('leseliste')['felder']);
$html = leseliste_seite_html($t, []);
pruefe('leer: Leertext, keine Gruppenüberschrift, kein <li>', str_contains($html, '<p class="lead">Die Leseliste folgt.</p>') && !str_contains($html, '<li') && !str_contains($html, '<h2'));
$html = leseliste_seite_html($t, leseliste_pruefen($liste($eintrag('Art1', 'artikel'), $eintrag('<b>B1</b>', 'buch', ['autor' => 'A & B', 'grund' => '"><script>alert(1)</script>'])))[0]['eintraege']);
pruefe('Gruppen: Bücher vor Artikel', strpos($html, '>Bücher</h2>') < strpos($html, '>Artikel</h2>') && substr_count($html, '<h2') === 2);
pruefe('alles escaped, keine Skripte', str_contains($html, '&lt;b&gt;B1&lt;/b&gt;') && str_contains($html, 'A &amp; B') && str_contains($html, '&quot;&gt;&lt;script&gt;') && !str_contains($html, '<script') && !str_contains($html, '<b>'));
pruefe('Artikel mit Link: https, neuer Tab, noopener noreferrer; Buch ohne Link ohne <a>', substr_count($html, '<a ') === 1
    && str_contains($html, '<h3><a href="https://example.org/a" target="_blank" rel="noopener noreferrer">Art1</a></h3>') && str_contains($html, '<h3>&lt;b&gt;B1&lt;/b&gt;</h3>'));
$html = leseliste_seite_html($t, [$eintrag('Mit Link', 'buch', ['link' => 'https://example.org/p?a=1&b=2'])]);
pruefe('Link im Attribut escaped (&)', str_contains($html, 'href="https://example.org/p?a=1&amp;b=2"'));
$html = leseliste_seite_html($t, [$eintrag('Mit Link', 'buch', ['link' => 'https://example.org/p?b="x"'])]);
pruefe('Link mit Anführungszeichen wird gar nicht verlinkt (gleich strenge Prüfung wie beim Speichern)', !str_contains($html, '<a ') && !str_contains($html, 'b="x"'));
foreach (['javascript:alert(1)', 'data:text/html,x', 'http://example.org/', ' https://example.org/', 'HTTPS://example.org/', '//example.org/', ''] as $link) {
    pruefe('Vorlage gibt keinen Link aus für ' . json_encode($link), !str_contains(leseliste_seite_html($t, [$eintrag('Test', 'artikel', ['link' => $link])]), '<a '));
}
$html = leseliste_seite_html($t, [$eintrag('Nur Artikel', 'artikel')]);
pruefe('leere Gruppe wird nicht angezeigt (nur Artikel: keine Überschrift „Bücher“)', !str_contains($html, '>Bücher</h2>') && str_contains($html, '>Artikel</h2>') && substr_count($html, '<h2') === 1);
pruefe('Überschriftenfolge h1, h2, h3', str_starts_with($html, '<main id="inhalt">') && substr_count($html, '<h1>') === 1 && substr_count($html, '<h3>') === 1);
pruefe('Sprungmarken passen zu aria-labelledby', preg_match_all('/aria-labelledby="([^"]+)"/', $html, $m) === 1 && str_contains($html, 'id="' . $m[1][0] . '"'));
pruefe('kein Lesestatus, kein englischer Satz', !preg_match('/gerade|Als Nächstes|Gelesen/', $html) && !str_contains(leseliste_seite_html($t, [$eintrag('X', 'buch', ['grund_en' => 'Secret EN'])]), 'Secret EN'));

// Textliste
$l = texte_liste('leseliste');
pruefe('Textliste: Pfad /leseliste/, Felder für Seitentitel, Beschreibung, Überschrift, Einleitung, zwei Gruppen, Leertext',
    $l['pfad'] === '/leseliste/' && array_keys($l['felder']) === ['seitentitel', 'beschreibung', 'titel', 'einleitung', 'buecher_titel', 'artikel_titel', 'leer']);
pruefe('Gruppenüberschriften der Vorgabe: Bücher, Artikel', [$l['felder']['buecher_titel']['vorgabe'], $l['felder']['artikel_titel']['vorgabe']] === ['Bücher', 'Artikel']);
pruefe('Seite „leseliste“ ist in TEXTE_SEITEN', in_array('leseliste', TEXTE_SEITEN, true));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
