<?php
// php site/lokal/tests/recht_seite_test.php  ·  Impressum und Datenschutz als Vorlage: Wortlaut und Markup gleich wie vorher,
// Inhaltsverzeichnis und Sprungmarken fest, kurze Felder escaped, Abschnittstexte gesäubert (ohne DB)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/recht.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$seiten = ['impressum' => 'impressum_seite_html', 'datenschutz' => 'datenschutz_seite_html'];
$vorgaben = static fn (string $seite): array => texte_mischen(texte_liste($seite)['felder'], []);
$seite = static fn (string $name, array $t): string => schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], "/$name/") . $seiten[$name]($t) . schlicht_seite_ende();

foreach ($seiten as $name => $fn) {
    $vorherHtml = (string) file_get_contents(__DIR__ . "/fixtures/$name-vorher.html");
    $html = $seite($name, $vorgaben($name));
    $vorher = struktur($vorherHtml);
    $nachher = struktur($html);
    foreach (STRUKTUR_TEILE as $teil) {
        pruefe("$name gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
    }
    $mv = markup($vorherHtml);
    $mn = markup($html);
    $erste = 0;
    while ($erste < count($mv) && ($mv[$erste] ?? null) === ($mn[$erste] ?? null)) { $erste++; }
    pruefe("$name gleich wie vorher: jedes Element mit Attributen und Wortlaut", $mv === $mn, 'erste Abweichung: ' . ($mv[$erste] ?? '–') . ' ⇄ ' . ($mn[$erste] ?? '–'));
    pruefe("$name: genau eine h1", substr_count($html, '<h1') === 1);
}

$html = $seite('datenschutz', $vorgaben('datenschutz'));
pruefe('Datenschutz: Inhaltsverzeichnis verweist auf jede Sprungmarke, in Reihenfolge', preg_match_all('/<li><a href="#([a-z-]+)">/', $html, $m) === 10 && $m[1] === RECHT_ABSCHNITTE['datenschutz']);
pruefe('Datenschutz: Sprungmarke #ki-assistent mit Überschrift 6', str_contains($html, "<div class=\"recht-abschnitt\" id=\"ki-assistent\">\n      <h2>6. KI-Assistent im Terminal</h2>"));
pruefe('Impressum: keine Sprungmarken, kein Inhaltsverzeichnis (wie bisher)', !preg_match('/<main.*id="(?!inhalt")/s', $seite('impressum', $vorgaben('impressum'))) && !str_contains($seite('impressum', $vorgaben('impressum')), 'recht-inhalt'));

// Geänderte Texte: Überschrift und Verzeichnis-Eintrag ändern nichts an der Sprungmarke; alles escaped bzw. gesäubert
$t = $vorgaben('datenschutz');
$t['ki_assistent_titel'] = 'KI <b>neu</b>';
$t['ki_assistent_verzeichnis'] = '"><script>alert(1)</script>';
$t['ki_assistent_text'] = "<script>alert(1)</script>\n\n[x](javascript:alert(1)) [Mail](mailto:a@b.at)";
$t['titel'] = '<i>T</i>';
$t['inhalt_titel'] = '<u>I</u>';
$html = $seite('datenschutz', $t);
pruefe('geänderte Überschrift: Sprungmarke bleibt #ki-assistent', str_contains($html, '<div class="recht-abschnitt" id="ki-assistent">') && str_contains($html, '<h2>6. KI &lt;b&gt;neu&lt;/b&gt;</h2>') && str_contains($html, '<li><a href="#ki-assistent">&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</a></li>'));
pruefe('kurze Felder escaped', str_contains($html, '<h1>&lt;i&gt;T&lt;/i&gt;</h1>') && str_contains($html, '<h2 class="nur-bildleser">&lt;u&gt;I&lt;/u&gt;</h2>'));
pruefe('Abschnittstext gesäubert, mailto erlaubt, javascript nicht', !str_contains($html, '<script>') && !str_contains($html, 'href="javascript') && str_contains($html, '<a href="mailto:a@b.at">Mail</a>'));
$t = $vorgaben('impressum');
$t['stand'] = '<script>x</script>';
$t['kontakt_text'] = '[x](tel:+431234) <img src=x onerror=alert(1)>';
$html = $seite('impressum', $t);
pruefe('Impressum: Stand escaped, tel-Link, HTML als Text', str_contains($html, '<p>&lt;script&gt;x&lt;/script&gt;</p>') && str_contains($html, '<a href="tel:+431234">x</a> &lt;img src=x onerror=alert(1)&gt;'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
