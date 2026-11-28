<?php
// php site/lokal/tests/kontakt_seite_test.php  ·  Kontakt als Vorlage: gleich wie vorher (inkl. kontakt.js im Kopf), Escaping
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/seite.php';
require __DIR__ . '/../../app/seiten/kontakt.php';
require __DIR__ . '/struktur.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$t = texte_mischen(texte_liste('kontakt')['felder'], []);
$kopf = schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/kontakt/', false, KONTAKT_KOPF);
$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/kontakt-vorher.html'));
$nachher = struktur($kopf . kontakt_seite_html($t) . schlicht_seite_ende());
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}
pruefe('kontakt.js steht wie vorher direkt vor </head>', str_contains($kopf, "office@bp-solutions.at.\">\n<script type=\"module\" src=\"/assets/kontakt.js\"></script>\n</head>"));
pruefe('ohne Zusatz bleibt der Kopf wie bisher', str_contains(schlicht_seite_anfang('T', 'B', '/x/'), "<meta name=\"description\" content=\"B\">\n</head>"));

$boese = $t;
$boese['einleitung'] = '<script>alert(1)</script>';
$boese['knopf_senden'] = '</button><img src=x onerror=alert(1)>';
$html = kontakt_seite_html($boese);
pruefe('Texte werden escaped', !str_contains($html, '<script>') && !str_contains($html, '<img src=x') && str_contains($html, '&lt;script&gt;'));
pruefe('Marken für kontakt.js bleiben, data-cms für Texte entfällt', str_contains($html, 'data-kontakt-formular') && str_contains($html, 'data-kontakt-neu') && !str_contains($html, 'data-cms="kontakt'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
