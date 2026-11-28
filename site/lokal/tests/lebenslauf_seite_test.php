<?php
// php site/lokal/tests/lebenslauf_seite_test.php  ·  /lebenslauf/ als Vorlage (ohne DB): mit den Vorgaben gleich wie die
// bisherige statische Seite (Struktur, Markup, Wortlaut, Leerraum zwischen Tags), alle Eingaben escaped
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/lebenslauf.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/lebenslauf.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$texte = texte_mischen(texte_liste('lebenslauf')['felder'], []);
$seite = static fn (array $t, array $cv): string => schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/lebenslauf/') . lebenslauf_seite_html($t, $cv) . schlicht_seite_ende();
$vorherHtml = (string) file_get_contents(__DIR__ . '/fixtures/lebenslauf-vorher.html');
$html = $seite($texte, lebenslauf_vorgabe());

$vorher = struktur($vorherHtml);
$nachher = struktur($html);
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}
$mv = markup($vorherHtml);
$mn = markup($html);
$erste = 0;
while ($erste < count($mv) && ($mv[$erste] ?? null) === ($mn[$erste] ?? null)) { $erste++; }
pruefe('gleich wie vorher: jedes Element mit Attributen und Wortlaut', $mv === $mn, 'erste Abweichung: ' . ($mv[$erste] ?? '–') . ' ⇄ ' . ($mn[$erste] ?? '–'));
$rv = main_roh($vorherHtml);
$rn = main_roh($html);
$stelle = strspn($rv ^ $rn, "\0");
pruefe('gleich wie vorher: <main> Zeichen für Zeichen (Leerraum zusammengefasst, ohne Kommentare)', $rv === $rn, 'ab: ' . substr($rv, $stelle, 60) . ' ⇄ ' . substr($rn, $stelle, 60));
pruefe('genau eine h1, Menüpunkt Lebenslauf aktuell', substr_count($html, '<h1') === 1 && str_contains($html, '<a href="/lebenslauf/" aria-current="page">Lebenslauf</a>'));
pruefe('PDF-Knopf und Hinweis wie bisher (assets/schlicht.js hängt daran)', str_contains($html, '<button class="knopf knopf-rand" type="button" disabled data-pdf>PDF folgt</button>') && str_contains($html, '<p class="hinweis-klein" data-pdf-hinweis>'));

// Eingaben aus dem CMS: alles escaped, keine Attribute oder Links aus Eingaben
$boese = '"><script>alert(1)</script><a href="javascript:alert(1)">x</a>';
$cv = lebenslauf_vorgabe();
$cv['name'] = $boese;
$cv['profil'] = $boese;
$cv['beruf'][0] = ['zeitraum' => '2020', 'titel' => $boese, 'organisation' => $boese, 'text' => $boese];
$cv['kenntnisse'][0] = ['gruppe' => $boese, 'punkte' => 'a, <img src=x onerror=alert(1)>'];
$cv['sprachen'][0] = ['sprache' => $boese, 'niveau' => $boese];
$t = array_map(static fn (string $w): string => $boese, $texte);
$html = $seite($t, $cv);
$main = main_roh($html);
pruefe('kein Skript, kein javascript-Link, kein img aus Eingaben', !str_contains($html, '<script>alert') && !str_contains($html, 'href="javascript') && !str_contains($html, '<img'));
pruefe('Eingaben erscheinen als Text', substr_count($main, '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;') >= 10 && str_contains($main, '<li>&lt;img src=x onerror=alert(1)&gt;</li>'));
pruefe('Links und Attribute in <main> nur aus dem Code', preg_match_all('/<a href="([^"]*)"/', $main, $m) === 2 && $m[1] === ['mailto:office@bp-solutions.at', '/kontakt/']);
pruefe('Titel und Beschreibung escaped', str_contains($html, '<title>&quot;&gt;&lt;script&gt;') && str_contains($html, 'content="&quot;&gt;&lt;script&gt;'));

// Eintrag ohne Organisation und Beschreibung: keine leeren Absätze
$cv = lebenslauf_vorgabe();
$cv['beruf'] = [['zeitraum' => '03/2026 – heute', 'titel' => 'Nur Titel', 'organisation' => '', 'text' => '']];
$html = lebenslauf_seite_html($texte, $cv);
pruefe('Eintrag ohne Organisation und Text: nur Zeitraum und Titel', str_contains($html, "<p class=\"cv-zeit\"><time datetime=\"2026-03\">03/2026</time> – heute</p>\n          <div>\n            <h3>Nur Titel</h3>\n          </div>") && !str_contains($html, '<p class="cv-org"></p>') && !str_contains($html, '<p></p>'));
pruefe('geänderte Überschrift', str_contains(lebenslauf_seite_html(array_replace($texte, ['beruf_titel' => 'Beruf']), lebenslauf_vorgabe()), '<h2 id="cv-beruf">Beruf</h2>'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
