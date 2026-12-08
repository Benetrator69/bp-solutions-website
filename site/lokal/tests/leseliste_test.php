<?php
// php site/lokal/tests/leseliste_test.php  ·  Leseliste-CMS ohne Datenbank: Prüfung (Bücher und Artikel, Links streng), Gruppierung
// nach Typ, Rückfall bei ungültigem Stand (Protokoll ohne Inhalte), Formular-Knöpfe, veröffentlichte Felder
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/leseliste.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$eintrag = static fn (string $titel, string $typ = 'buch', array $mehr = []): array => array_replace(['typ' => $typ, 'titel' => $titel, 'autor' => 'A. Autor', 'grund' => 'Kurz und gut.', 'grund_en' => '', 'link' => $typ === 'artikel' ? 'https://example.org/a' : ''], $mehr);
$liste = static fn (array ...$e): array => ['eintraege' => $e];
$linkFehler = static fn (string $link, string $typ = 'buch'): ?string => leseliste_pruefen($liste($eintrag('T', $typ, ['link' => $link])))[1]['eintraege.0.link'] ?? null;

// Konstanten
pruefe('Typen: buch, artikel in dieser Reihenfolge', array_keys(LESELISTE_TYPEN) === ['buch', 'artikel']);
pruefe('Schlüssel mit Präfix schlicht. und ohne Überschneidung mit Textseiten', str_starts_with(LESELISTE_SCHLUESSEL, 'schlicht.')
    && array_filter(TEXTE_SEITEN, static fn (string $s): bool => str_starts_with(LESELISTE_SCHLUESSEL, texte_schluessel($s, ''))) === []);

// Prüfung
[$d, $f] = leseliste_pruefen(['eintraege' => []]);
pruefe('leere Liste ist gültig', $f === [] && $d === ['version' => 1, 'eintraege' => []]);
[$d, $f] = leseliste_pruefen($liste($eintrag(' Der  Titel ', 'buch', ['autor' => "  Ä\nB ", 'grund_en' => 'Short.', 'link' => ' https://example.org/buch ', 'fremd' => 'x'])));
pruefe('gültig: bereinigt, feste Feldfolge, fremde Felder fallen weg, Link getrimmt', $f === [] && $d['eintraege'] === [['typ' => 'buch', 'titel' => 'Der Titel', 'autor' => 'Ä B', 'grund' => 'Kurz und gut.', 'grund_en' => 'Short.', 'link' => 'https://example.org/buch']]
    && array_keys($d['eintraege'][0]) === ['typ', 'titel', 'autor', 'grund', 'grund_en', 'link']);
[, $f] = leseliste_pruefen($liste($eintrag('', 'buch', ['autor' => '', 'grund' => ''])));
pruefe('Titel, Autor und Satz sind Pflicht', ($f['eintraege.0.titel'] ?? '') === 'Bitte ausfüllen.' && isset($f['eintraege.0.autor'], $f['eintraege.0.grund']) && !isset($f['eintraege.0.grund_en'], $f['eintraege.0.link']));
[, $f] = leseliste_pruefen($liste($eintrag(str_repeat('ä', 81), 'buch', ['autor' => str_repeat('a', 61), 'grund' => str_repeat('g', 161), 'grund_en' => str_repeat('e', 161)])));
pruefe('Höchstlängen 80/60/160/160 (Zeichen, nicht Bytes)', ($f['eintraege.0.titel'] ?? '') === 'Höchstens 80 Zeichen.' && ($f['eintraege.0.autor'] ?? '') === 'Höchstens 60 Zeichen.'
    && ($f['eintraege.0.grund'] ?? '') === 'Höchstens 160 Zeichen.' && ($f['eintraege.0.grund_en'] ?? '') === 'Höchstens 160 Zeichen.');
[, $f] = leseliste_pruefen($liste($eintrag(str_repeat('ä', 80), 'buch', ['autor' => str_repeat('a', 60), 'grund' => str_repeat('g', 160), 'grund_en' => str_repeat('e', 160)])));
pruefe('genau an der Höchstlänge ist gültig', $f === []);
foreach (['', 'book', 'BUCH', 'buch ', '0', 'status'] as $typ) {
    [, $f] = leseliste_pruefen($liste($eintrag('T', $typ, ['link' => ''])));
    pruefe('Typ „' . $typ . '“ abgelehnt', ($f['eintraege.0.typ'] ?? '') === 'Bitte Buch oder Artikel wählen.');
}
[, $f] = leseliste_pruefen(['eintraege' => [['titel' => 'T', 'autor' => 'A', 'grund' => 'G', 'typ' => ['buch']]]]);
pruefe('Typ als Array abgelehnt', isset($f['eintraege.0.typ']));
pruefe('kein „status“ mehr: ein alter Eintrag ohne Typ ist ungültig', isset(leseliste_pruefen(['eintraege' => [['titel' => 'T', 'autor' => 'A', 'grund' => 'G', 'status' => 'lese']]])[1]['eintraege.0.typ']));
[, $f] = leseliste_pruefen(['eintraege' => array_fill(0, 30, $eintrag('T'))]);
pruefe('genau 30 Einträge sind erlaubt', $f === []);
[, $f] = leseliste_pruefen(['eintraege' => array_fill(0, 31, $eintrag('T'))]);
pruefe('31 Einträge: Fehler für die ganze Liste', ($f['eintraege'] ?? '') === 'Höchstens 30 Einträge.');
[, $f] = leseliste_pruefen(['eintraege' => ['kein Array', 5]]);
pruefe('Einträge, die keine Arrays sind, sind ungültig', isset($f['eintraege.0.titel'], $f['eintraege.1.titel']));
[, $f] = leseliste_pruefen(['eintraege' => 'kein Array']);
pruefe('„eintraege“ kein Array: wie leere Liste', $f === []);
[$d] = leseliste_pruefen($liste($eintrag('A1', 'artikel'), $eintrag('B1', 'buch'), $eintrag('A2', 'artikel'), $eintrag('B2', 'buch')));
pruefe('nach Typ gruppiert (Bücher, Artikel), innerhalb stabil', array_column($d['eintraege'], 'titel') === ['B1', 'B2', 'A1', 'A2']);
[$d, $f] = leseliste_pruefen($liste($eintrag('X', 'buch'), $eintrag('', 'artikel')));
pruefe('Fehlerposition = Position in der Eingabe (vor dem Gruppieren)', isset($f['eintraege.1.titel']) && !isset($f['eintraege.0.titel']));

// Links: Buch optional, Artikel Pflicht, nur https, streng
pruefe('Buch ohne Link ist gültig, Artikel ohne Link nicht', $linkFehler('', 'buch') === null && $linkFehler('', 'artikel') === 'Bitte ausfüllen.');
pruefe('Buch mit gültigem Link ist gültig', $linkFehler('https://www.example.org/buch?x=1&y=2#kapitel') === null && $linkFehler('https://example.org') === null && $linkFehler('https://sub.example.co.at:8443/a/b%20c') === null);
$meldung = LESELISTE_LINK_MELDUNG;
foreach ([
    'http://example.org/', 'HTTPS://example.org/', 'javascript:alert(1)', 'data:text/html,x', 'ftp://example.org/', '//example.org/', 'example.org', '/intern', 'https:/example.org',
    'https://', 'https:///pfad', 'https://localhost/', 'https://exa mple.org/', 'https://example.org/ a', "https://example.org/\ta", "https://example.org/\x07", "https://example.org/\u{202E}a", "https://example.org/\u{200B}a",
    "https://example.org/\u{00A0}a", 'https://example.org/ä', 'https://bücher.example/', 'https://user@example.org/', 'https://user:pass@example.org/', 'https://example.org@evil.example/',
    'https://example.org/"onmouseover="x', 'https://example.org/<a>', "https://example.org/'x", 'https://example.org/\\a', 'https://-example.org/', 'https://example..org/', 'https://example.org:99999/', 'https://[::1]/', 'https://127.0.0.1/', 'https://999.999.999.999/', 'https://0x7f.1/', 'https://example.org:0/',
] as $schlecht) {
    pruefe('Link abgelehnt: ' . json_encode($schlecht, JSON_UNESCAPED_UNICODE), $linkFehler($schlecht) === $meldung && $linkFehler($schlecht, 'artikel') === $meldung, (string) $linkFehler($schlecht));
}
pruefe('Link: genau 300 Zeichen gültig, 301 zu lang', $linkFehler('https://example.org/' . str_repeat('a', 280)) === null && $linkFehler('https://example.org/' . str_repeat('a', 281)) === 'Höchstens 300 Zeichen.');
pruefe('Link mit ungültigem UTF-8 gilt als leer (Buch ok, Artikel Pflichtfehler)', $linkFehler("https://example.org/\xFF") === null && $linkFehler("https://example.org/\xFF", 'artikel') === 'Bitte ausfüllen.');
pruefe('Link wird nicht still „repariert“: Richtungszeichen im Link machen ihn ungültig', leseliste_pruefen($liste($eintrag('T', 'buch', ['link' => "https://example.org/a\u{202E}b"])))[1] !== []);
[$d] = leseliste_pruefen($liste($eintrag('T', 'artikel', ['link' => "\n https://example.org/x \t"])));
pruefe('Link: Leerraum am Rand wird entfernt', $d['eintraege'][0]['link'] === 'https://example.org/x');

// Rückfall beim Lesen
pruefe('kein Stand: leer', leseliste_aus_stand(null) === [[], 'leer']);
pruefe('gültiger leerer Stand: leer', leseliste_aus_stand(['version' => 1, 'eintraege' => []]) === [[], 'leer']);
[$e, $stand] = leseliste_aus_stand(['version' => 1, 'eintraege' => [$eintrag('Gut', 'artikel')]]);
pruefe('gültiger Stand: eigen', $stand === 'eigen' && $e[0]['titel'] === 'Gut');
$logDatei = tempnam(sys_get_temp_dir(), 'log');
$altesLog = ini_set('error_log', $logDatei);
foreach ([['version' => 2, 'eintraege' => []], ['eintraege' => []], ['version' => 1, 'eintraege' => [$eintrag('<geheimer Titel>', 'xx')]], ['version' => 1, 'eintraege' => [$eintrag('')]],
    ['version' => 1, 'eintraege' => [$eintrag('Link kaputt', 'artikel', ['link' => 'javascript:alert(1)'])]]] as $kaputt) {
    pruefe('ungültiger Stand: keine Einträge', leseliste_aus_stand($kaputt) === [[], 'ungueltig']);
}
ini_set('error_log', $altesLog === false ? '' : $altesLog);
$log = (string) file_get_contents($logDatei);
unlink($logDatei);
pruefe('Protokoll nennt nur den Umstand, keine Inhalte', substr_count($log, 'Leseliste: gespeicherter Stand ungültig') === 5 && !str_contains($log, 'geheimer') && !str_contains($log, 'Autor') && !str_contains($log, 'javascript'));

// Veröffentlichte Felder
$oeff = leseliste_oeffentlich([$eintrag('T', 'artikel', ['grund_en' => 'Secret EN'])]);
pruefe('öffentlich: nur typ, titel, autor, grund, link – kein englischer Satz', $oeff === [['typ' => 'artikel', 'titel' => 'T', 'autor' => 'A. Autor', 'grund' => 'Kurz und gut.', 'link' => 'https://example.org/a']]);
pruefe('öffentlich: Buch ohne Link hat link ""', leseliste_oeffentlich([$eintrag('B')])[0]['link'] === '');

// Formular
$post = static fn (array $e, array $mehr = []): array => array_replace(['e' => $e, 'aktion' => 'speichern'], $mehr);
$titel = static fn (array $roh): array => array_column($roh['eintraege'], 'titel');
$a = [$eintrag('A'), $eintrag('B'), $eintrag('C')];
pruefe('speichern: Reihenfolge bleibt', $titel(leseliste_aus_formular($post($a))) === ['A', 'B', 'C']);
pruefe('hoch:1 → B A C', $titel(leseliste_aus_formular($post($a, ['aktion' => 'hoch:1']))) === ['B', 'A', 'C']);
pruefe('runter:1 → A C B', $titel(leseliste_aus_formular($post($a, ['aktion' => 'runter:1']))) === ['A', 'C', 'B']);
pruefe('hoch:0 und runter:2 ändern nichts', $titel(leseliste_aus_formular($post($a, ['aktion' => 'hoch:0']))) === ['A', 'B', 'C'] && $titel(leseliste_aus_formular($post($a, ['aktion' => 'runter:2']))) === ['A', 'B', 'C']);
pruefe('entfernen:1 → A C; auch der letzte Eintrag lässt sich entfernen', $titel(leseliste_aus_formular($post($a, ['aktion' => 'entfernen:1']))) === ['A', 'C'] && leseliste_aus_formular($post([$eintrag('A')], ['aktion' => 'entfernen:0'])) === ['eintraege' => []]);
pruefe('unbekannte Aktionen und Nummern ändern nichts', $titel(leseliste_aus_formular($post($a, ['aktion' => 'entfernen:9']))) === ['A', 'B', 'C'] && $titel(leseliste_aus_formular($post($a, ['aktion' => 'löschen:0']))) === ['A', 'B', 'C']
    && leseliste_aktion_lesen('hoch:123') === null && leseliste_aktion_lesen(['hoch:1']) === null && leseliste_aktion_lesen('runter:12') === ['art' => 'runter', 'nr' => 12]);
pruefe('neuer Eintrag kommt ans Ende', $titel(leseliste_aus_formular($post($a, ['neu' => $eintrag('Neu', 'artikel')]))) === ['A', 'B', 'C', 'Neu']);
pruefe('leerer neuer Eintrag und ganz leere Einträge entfallen (Typ allein zählt nicht)', $titel(leseliste_aus_formular($post(array_merge($a, [['typ' => 'buch', 'titel' => '', 'autor' => ' ', 'grund' => '', 'grund_en' => '', 'link' => '']]), ['neu' => ['typ' => 'artikel']]))) === ['A', 'B', 'C']);
pruefe('ein Eintrag nur mit Link bleibt (und wird bei der Prüfung wegen der Pflichtfelder abgelehnt)', $titel(leseliste_aus_formular($post([], ['neu' => ['typ' => 'artikel', 'link' => 'https://example.org/']]))) === ['']);
pruefe('Formular ohne Felder: leere Liste, kein Absturz', leseliste_aus_formular([]) === ['eintraege' => []] && leseliste_aus_formular(['e' => 'x', 'neu' => 'y']) === ['eintraege' => []]);
$roh = leseliste_aus_formular($post([$eintrag('B', 'buch'), $eintrag('A', 'artikel')], ['aktion' => 'runter:0']));
[$d] = leseliste_pruefen($roh);
pruefe('Verschieben über die Typgrenze (von Hand gesendet) wird durch die Gruppierung aufgehoben', $titel($roh) === ['A', 'B'] && array_column($d['eintraege'], 'titel') === ['B', 'A']);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
