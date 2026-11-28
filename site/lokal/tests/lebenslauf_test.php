<?php
// php site/lokal/tests/lebenslauf_test.php  ·  Lebenslauf-CMS ohne Datenbank: Vorgabe, Bereinigen, Zeitraum, Prüfung, Knöpfe des
// Admin-Formulars, Rückfall bei ungültigem Stand (Protokoll ohne Inhalte)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/lebenslauf.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$v = lebenslauf_vorgabe();

// Vorgabe
pruefe('Vorgabe: Version 1 und feste Schlüsselfolge', array_keys($v) === ['version', 'name', 'profil', 'beruf', 'ausbildung', 'kenntnisse', 'sprachen'] && $v['version'] === LEBENSLAUF_VERSION);
pruefe('Vorgabe: 4 Berufe, 3 Ausbildungen, 3 Gruppen, 2 Sprachen', [count($v['beruf']), count($v['ausbildung']), count($v['kenntnisse']), count($v['sprachen'])] === [4, 3, 3, 2]);
pruefe('Vorgabe besteht die Prüfung unverändert (feste Form)', lebenslauf_pruefen($v) === [$v, []], (string) json_encode(lebenslauf_pruefen($v)[1], JSON_UNESCAPED_UNICODE));
pruefe('Schlüssel mit Präfix schlicht. und ohne Überschneidung mit Textseiten', str_starts_with(LEBENSLAUF_SCHLUESSEL, 'schlicht.')
    && array_filter(TEXTE_SEITEN, static fn (string $s): bool => str_starts_with(LEBENSLAUF_SCHLUESSEL, texte_schluessel($s, ''))) === []);

// Bereinigen
pruefe('bereinigen: Zeilenumbrüche und Tabs werden ein Leerzeichen, getrimmt', lebenslauf_bereinigen("  a\r\n\tb  \n c ") === 'a b c');
pruefe('bereinigen: Steuer- und Richtungszeichen raus', lebenslauf_bereinigen("a\x07b\u{202E}c\u{2066}d") === 'abcd');
pruefe('bereinigen: geschütztes Leerzeichen bleibt', lebenslauf_bereinigen("z.\u{00A0}B.") === "z.\u{00A0}B.");
pruefe('bereinigen: ungültiges UTF-8, Zahl, Array → leer', lebenslauf_bereinigen("a\xC3") === '' && lebenslauf_bereinigen(5) === '' && lebenslauf_bereinigen(['x']) === '');

// Zeitraum
$zeitraeume = ['01/2024 – heute' => '01/2024 – heute', '01/2024-heute' => '01/2024 – heute', '2014 - 2022' => '2014 – 2022',
    '02/2023—08/2023' => '02/2023 – 08/2023', '2018' => '2018', '03/2026 – HEUTE' => '03/2026 – heute', '2019 – 06/2023' => '2019 – 06/2023'];
foreach ($zeitraeume as $ein => $aus) {
    $ein = (string) $ein;   // „2018“ wird als Array-Schlüssel zur Zahl
    pruefe("Zeitraum „{$ein}“ → „{$aus}“", lebenslauf_zeitraum($ein) === $aus, (string) lebenslauf_zeitraum($ein));
}
foreach (['', '13/2020', '1/2020', '2020 – morgen', 'heute', '<b>2020</b>', '2020 – 2021 – 2022', '20200', 'seit 2020', '٢٠٢٠', '01/٢٠٢٠'] as $falsch) {
    pruefe("Zeitraum „{$falsch}“ abgelehnt", lebenslauf_zeitraum($falsch) === null);
}
pruefe('Zeitraum-HTML: Monat/Jahr mit datetime, „heute“ ohne', lebenslauf_zeitraum_html('01/2024 – heute') === '<time datetime="2024-01">01/2024</time> – heute');
pruefe('Zeitraum-HTML: Jahre', lebenslauf_zeitraum_html('2014 – 2022') === '<time datetime="2014">2014</time> – <time datetime="2022">2022</time>');
pruefe('Zeitraum-HTML: Fremdes wird escaped', lebenslauf_zeitraum_html('<script>x</script>') === '&lt;script&gt;x&lt;/script&gt;');

// Prüfung
$p = static fn (array $aenderung): array => lebenslauf_pruefen(array_replace($v, $aenderung));
[$d, $f] = $p(['name' => '', 'profil' => str_repeat('ä', 601)]);
pruefe('Name ist Pflicht, Profil höchstens 600 Zeichen (Zeichen, nicht Bytes)', ($f['name'] ?? '') === 'Bitte ausfüllen.' && ($f['profil'] ?? '') === 'Höchstens 600 Zeichen.');
[, $f] = $p(['profil' => str_repeat('ä', 600)]);
pruefe('Profil mit genau 600 Zeichen ist gültig', $f === []);
[$d, $f] = $p(['beruf' => [['zeitraum' => '2014-2022', 'titel' => ' T ', 'organisation' => '', 'text' => '', 'fremd' => 'x']]]);
pruefe('Eintrag: Zeitraum in fester Form, Organisation und Text dürfen leer sein, fremde Felder fallen weg', $f === []
    && $d['beruf'] === [['zeitraum' => '2014 – 2022', 'titel' => 'T', 'organisation' => '', 'text' => '']]);
[, $f] = $p(['beruf' => [['zeitraum' => 'bald', 'titel' => '', 'organisation' => str_repeat('o', 121), 'text' => str_repeat('t', 601)]]]);
pruefe('Eintrag: Zeitraum-Format, Titel Pflicht, Höchstlängen', ($f['beruf.0.zeitraum'] ?? '') === 'Zeitraum bitte wie 01/2024 – heute, 02/2023 – 08/2023 oder 2014 – 2022.'
    && ($f['beruf.0.titel'] ?? '') === 'Bitte ausfüllen.' && ($f['beruf.0.organisation'] ?? '') === 'Höchstens 120 Zeichen.' && ($f['beruf.0.text'] ?? '') === 'Höchstens 600 Zeichen.');
[, $f] = $p(['ausbildung' => []]);
pruefe('Liste: mindestens ein Eintrag', ($f['ausbildung'] ?? '') === 'Mindestens ein Eintrag ist nötig.');
[, $f] = $p(['sprachen' => array_fill(0, 11, ['sprache' => 'S', 'niveau' => 'N'])]);
pruefe('Liste: höchstens 10 Sprachen', ($f['sprachen'] ?? '') === 'Höchstens 10 Einträge.');
[, $f] = $p(['beruf' => array_fill(0, 20, $v['beruf'][0])]);
pruefe('Liste: genau 20 Einträge sind erlaubt', $f === []);
[, $f] = $p(['beruf' => ['kein Array', 5]]);
pruefe('Liste: Einträge, die keine Arrays sind, sind ungültig', isset($f['beruf.0.titel'], $f['beruf.1.zeitraum']));
[, $f] = $p(['kenntnisse' => 'kein Array']);
pruefe('Liste, die kein Array ist, zählt als leer', ($f['kenntnisse'] ?? '') === 'Mindestens ein Eintrag ist nötig.');
[$d, $f] = $p(['kenntnisse' => [['gruppe' => 'G', 'punkte' => ' SQL ,Python,, R ,']]]);
pruefe('Begriffe: mit Komma getrennt, leere entfallen, feste Form „a, b, c“', $f === [] && $d['kenntnisse'][0]['punkte'] === 'SQL, Python, R');
[, $f] = $p(['kenntnisse' => [['gruppe' => 'G', 'punkte' => ', ,']]]);
pruefe('Begriffe: nur Kommas zählt als leer', ($f['kenntnisse.0.punkte'] ?? '') === 'Bitte ausfüllen.');
[, $f] = $p(['kenntnisse' => [['gruppe' => 'G', 'punkte' => implode(',', range(1, 21))]]]);
pruefe('Begriffe: höchstens 20', ($f['kenntnisse.0.punkte'] ?? '') === 'Höchstens 20 Begriffe.');
[, $f] = $p(['kenntnisse' => [['gruppe' => 'G', 'punkte' => 'a, ' . str_repeat('b', 41)]]]);
pruefe('Begriffe: jeder höchstens 40 Zeichen', ($f['kenntnisse.0.punkte'] ?? '') === 'Jeder Begriff höchstens 40 Zeichen.');
[$d, $f] = $p(['name' => '<script>alert(1)</script>', 'beruf' => [['zeitraum' => '2020', 'titel' => '<img src=x onerror=alert(1)>', 'organisation' => '"><b>', 'text' => 'javascript:alert(1)']]]);
pruefe('HTML und Links in Eingaben sind erlaubter Text (Ausgabe escaped, siehe lebenslauf_seite_test.php)', $f === [] && $d['name'] === '<script>alert(1)</script>');

// Knöpfe des Admin-Formulars
pruefe('Aktion lesen', lebenslauf_aktion_lesen('runter:kenntnisse:2') === ['art' => 'runter', 'liste' => 'kenntnisse', 'nr' => 2]);
pruefe('Aktion: speichern, unbekannte Liste, Unsinn → null', lebenslauf_aktion_lesen('speichern') === null && lebenslauf_aktion_lesen('hoch:users:1') === null
    && lebenslauf_aktion_lesen('hoch:beruf:-1') === null && lebenslauf_aktion_lesen(['hoch:beruf:1']) === null && lebenslauf_aktion_lesen('hoch:beruf:1;x') === null);
$titel = static fn (array $roh): array => array_column($roh['beruf'], 'titel');
$post = ['name' => " N\n ", 'profil' => 'P', 'beruf' => [['titel' => 'A', 'zeitraum' => '2020'], ['titel' => 'B', 'zeitraum' => '2021'], ['titel' => 'C', 'zeitraum' => '2022']],
    'ausbildung' => $v['ausbildung'], 'kenntnisse' => $v['kenntnisse'], 'sprachen' => $v['sprachen']];
pruefe('Formular: Speichern lässt die Reihenfolge, bereinigt die Felder', $titel(lebenslauf_aus_formular($post + ['aktion' => 'speichern'])) === ['A', 'B', 'C'] && lebenslauf_aus_formular($post)['name'] === 'N');
pruefe('Formular: nach oben', $titel(lebenslauf_aus_formular($post + ['aktion' => 'hoch:beruf:1'])) === ['B', 'A', 'C']);
pruefe('Formular: nach unten', $titel(lebenslauf_aus_formular($post + ['aktion' => 'runter:beruf:1'])) === ['A', 'C', 'B']);
pruefe('Formular: erster nach oben / letzter nach unten ändert nichts', $titel(lebenslauf_aus_formular($post + ['aktion' => 'hoch:beruf:0'])) === ['A', 'B', 'C'] && $titel(lebenslauf_aus_formular($post + ['aktion' => 'runter:beruf:2'])) === ['A', 'B', 'C']);
pruefe('Formular: entfernen', $titel(lebenslauf_aus_formular($post + ['aktion' => 'entfernen:beruf:1'])) === ['A', 'C']);
pruefe('Formular: Nummer außerhalb der Liste ändert nichts', $titel(lebenslauf_aus_formular($post + ['aktion' => 'entfernen:beruf:7'])) === ['A', 'B', 'C']);
pruefe('Formular: Knopf einer anderen Liste lässt diese Liste stehen', $titel(lebenslauf_aus_formular($post + ['aktion' => 'entfernen:sprachen:0'])) === ['A', 'B', 'C'] && count(lebenslauf_aus_formular($post + ['aktion' => 'entfernen:sprachen:0'])['sprachen']) === 1);
pruefe('Formular: ausgefüllter neuer Eintrag kommt an den Anfang', $titel(lebenslauf_aus_formular($post + ['neu' => ['beruf' => ['titel' => 'Neu', 'zeitraum' => '2023']]])) === ['Neu', 'A', 'B', 'C']);
pruefe('Formular: neuer Eintrag und Verschieben zugleich (Nummern = Formular vor dem Einfügen)', $titel(lebenslauf_aus_formular($post + ['aktion' => 'runter:beruf:0', 'neu' => ['beruf' => ['titel' => 'Neu']]])) === ['Neu', 'B', 'A', 'C']);
pruefe('Formular: leerer neuer Eintrag und ganz leere Einträge fallen weg', $titel(lebenslauf_aus_formular(array_replace($post, ['beruf' => [['titel' => ' ', 'zeitraum' => ''], ['titel' => 'B']], 'neu' => ['beruf' => ['titel' => "\n"]]]))) === ['B']);
pruefe('Formular: „neu“ als Text statt Liste wird ignoriert', $titel(lebenslauf_aus_formular($post + ['neu' => 'x'])) === ['A', 'B', 'C']);
pruefe('Formular: fehlende Listen werden leer (Prüfung meldet es)', lebenslauf_aus_formular([])['beruf'] === [] && isset(lebenslauf_pruefen(lebenslauf_aus_formular([]))[1]['beruf']));
pruefe('Formular: Vorgabe unverändert abgeschickt = Vorgabe', lebenslauf_pruefen(lebenslauf_aus_formular($v + ['aktion' => 'speichern']))[0] === $v);

// Gespeicherter Stand → Seite; Protokoll ohne Inhalte
$log = tempnam(sys_get_temp_dir(), 'lebenslauf-log');
ini_set('error_log', $log);
pruefe('kein Stand: Vorgabe', lebenslauf_aus_stand(null) === [$v, 'vorgabe']);
$eigen = array_replace($v, ['name' => 'Eigener Name']);
pruefe('gültiger Stand: wird gezeigt', lebenslauf_aus_stand($eigen) === [$eigen, 'eigen']);
pruefe('andere Version: Vorgabe', lebenslauf_aus_stand(array_replace($eigen, ['version' => 2])) === [$v, 'ungueltig']);
pruefe('Version als Text: Vorgabe', lebenslauf_aus_stand(array_replace($eigen, ['version' => '1'])) === [$v, 'ungueltig']);
pruefe('ungültiger Stand (leere Liste): Vorgabe, Seite nie leer', lebenslauf_aus_stand(array_replace($eigen, ['name' => 'GEHEIMER-NAME', 'beruf' => []])) === [$v, 'ungueltig']);
$protokoll = (string) file_get_contents($log);
pruefe('Protokoll: Hinweis ohne Inhalte', str_contains($protokoll, 'Lebenslauf: gespeicherter Stand ungültig') && !str_contains($protokoll, 'GEHEIMER-NAME') && !str_contains($protokoll, 'Eigener Name'), $protokoll);
unlink($log);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
