<?php
// php site/lokal/tests/texte_test.php  ·  Kern der CMS-Texte ohne Datenbank
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/texte.php';

$fehler = 0;
function pruefe(string $name, bool $ok): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . "$name\n"; $fehler += $ok ? 0 : 1; }

$liste = texte_liste('start');
pruefe('Startseite: Titel und Pfad', $liste['titel'] === 'Startseite' && $liste['pfad'] === '/start/');
pruefe('jedes Feld hat Bezeichnung, Vorgabe, Höchstlänge, Art', array_reduce($liste['felder'], static fn ($ok, $f) => $ok
    && is_string($f['label']) && $f['label'] !== '' && is_string($f['vorgabe']) && is_int($f['max'])
    && mb_strlen($f['vorgabe']) <= $f['max'] && $f['art'] === 'kurz', true));
pruefe('jedes Feld hat einen Bereich', array_reduce($liste['felder'], static fn ($ok, $f) => $ok && is_string($f['bereich'] ?? null) && $f['bereich'] !== '', true));
pruefe('Einleitung mit heutigem Text', str_starts_with($liste['felder']['einleitung']['vorgabe'], 'Ich möchte KI sinnvoll einsetzen.'));

try { texte_liste('../etc'); $wirft = false; } catch (InvalidArgumentException) { $wirft = true; }
pruefe('unbekannte Seite wird abgelehnt', $wirft);

$felder = ['a' => ['label' => 'A', 'vorgabe' => 'Vorgabe A', 'max' => 10, 'art' => 'kurz'],
           'b' => ['label' => 'B', 'vorgabe' => 'Vorgabe B', 'max' => 10, 'art' => 'kurz']];
pruefe('ohne gespeicherte Werte: Vorgaben', texte_mischen($felder, []) === ['a' => 'Vorgabe A', 'b' => 'Vorgabe B']);
pruefe('gespeicherter Wert gewinnt, leerer nicht', texte_mischen($felder, ['a' => 'Neu', 'b' => '   ']) === ['a' => 'Neu', 'b' => 'Vorgabe B']);
pruefe('fremde Schlüssel werden ignoriert', !array_key_exists('x', texte_mischen($felder, ['x' => 'boese'])));

[$werte, $fehlerListe] = texte_pruefen($felder, ['a' => "  Hallo\x07\r\nWelt  ", 'b' => str_repeat('ä', 11)]);
pruefe('bereinigt: Steuerzeichen raus, Zeilenumbruch normalisiert, getrimmt', $werte['a'] === "Hallo\nWelt");
pruefe('Höchstlänge in Zeichen (nicht Bytes)', ($fehlerListe['b'] ?? '') === 'Höchstens 10 Zeichen.' && !isset($fehlerListe['a']));
[$werte] = texte_pruefen($felder, []);
pruefe('fehlende Eingabe = leer (Vorgabe)', $werte === ['a' => '', 'b' => '']);
[$werte] = texte_pruefen($felder, ['a' => ['x'], 'b' => 5]);
pruefe('Array oder Zahl als Eingabe zählt als leer', $werte === ['a' => '', 'b' => '']);
pruefe('Schlüssel mit Präfix', texte_schluessel('start', 'einleitung') === 'schlicht.start.einleitung');

pruefe('texte_feld: Feld mit Hinweis', texte_feld('B', 'L', 'V', 10, 'H') === ['bereich' => 'B', 'label' => 'L', 'vorgabe' => 'V', 'max' => 10, 'art' => 'kurz', 'hinweis' => 'H']);
pruefe('texte_feld: ohne Hinweis kein Schlüssel hinweis', !array_key_exists('hinweis', texte_feld('B', 'L', 'V', 10)));
pruefe('texte_formatiert: wie texte_feld, aber Art formatiert', texte_formatiert('B', 'L', 'V', 10, 'H') === ['bereich' => 'B', 'label' => 'L', 'vorgabe' => 'V', 'max' => 10, 'art' => 'formatiert', 'hinweis' => 'H']);
$ff = ['t' => texte_formatiert('B', 'T', 'V', 50), 'k' => texte_feld('B', 'K', 'V', 50)];
[, $fl] = texte_pruefen($ff, ['t' => '<b>x</b>', 'k' => '<b>x</b>']);
pruefe('formatiertes Feld: HTML wird gemeldet, kurzes Feld nicht (dort wird escaped)', str_starts_with($fl['t'] ?? '', 'Bitte kein HTML') && !isset($fl['k']));
[, $fl] = texte_pruefen($ff, ['t' => '[x](javascript:alert(1))']);
pruefe('formatiertes Feld: nicht erlaubter Link wird gemeldet', str_starts_with($fl['t'] ?? '', 'Ein Link wurde nicht erkannt'));
[, $fl] = texte_pruefen($ff, ['t' => str_repeat('a', 51) . '<b>']);
pruefe('formatiertes Feld: Höchstlänge wird zuerst gemeldet', ($fl['t'] ?? '') === 'Höchstens 50 Zeichen.');
[$w, $fl] = texte_pruefen($ff, ['t' => "**a** [b](mailto:a@b.at)\r\n\r\n- c"]);
pruefe('formatiertes Feld: gültiger Text ohne Fehler, Zeilenenden normalisiert', $fl === [] && $w['t'] === "**a** [b](mailto:a@b.at)\n\n- c");

$gruppen = texte_gruppen();
pruefe('Seitenauswahl: drei Gruppen, zusammen genau alle Seiten', array_keys($gruppen) === ['Seiten', 'Projektseiten', 'Rechtliches']
    && count(array_merge(...array_values($gruppen))) === count(TEXTE_SEITEN) && array_diff(TEXTE_SEITEN, array_merge(...array_values($gruppen))) === []);
pruefe('Projektseiten-Gruppe: gemeinsame Texte zuerst, dann die Apps', $gruppen['Projektseiten'] === ['projektseite', 'projekt-marie', 'projekt-fitwake', 'projekt-stundenaufzeichnung', 'projekt-lernapp']);

pruefe('Rechtliches: Impressum und Datenschutz', $gruppen['Rechtliches'] === ['impressum', 'datenschutz']);

foreach (TEXTE_SEITEN as $seite) {
    $l = texte_liste($seite);
    pruefe("$seite: Titel und Pfad", is_string($l['titel']) && $l['titel'] !== '' && is_string($l['pfad']) && str_starts_with($l['pfad'], '/'));
    $rechtstext = array_key_exists($seite, RECHT_ABSCHNITTE);
    pruefe("$seite: jedes Feld gültig (Bereich, Bezeichnung, Vorgabe ≤ Höchstlänge, Art kurz; formatiert nur in Rechtstexten)", $l['felder'] !== [] && array_reduce($l['felder'], static fn (bool $ok, array $f): bool => $ok
        && is_string($f['bereich'] ?? null) && $f['bereich'] !== '' && is_string($f['label']) && $f['label'] !== ''
        && is_string($f['vorgabe']) && trim($f['vorgabe']) !== '' && is_int($f['max']) && mb_strlen($f['vorgabe']) <= $f['max']
        && ($f['art'] === 'kurz' || ($f['art'] === 'formatiert' && $rechtstext)), true));
    $vorgabenWerte = array_map(static fn (array $f): string => $f['vorgabe'], $l['felder']);
    pruefe("$seite: Vorgaben bestehen die Prüfung beim Speichern unverändert", texte_pruefen($l['felder'], $vorgabenWerte) === [$vorgabenWerte, []]);
    pruefe("$seite: Feldnamen nur a-z, 0-9, _", array_filter(array_keys($l['felder']), static fn (string $f): bool => preg_match('/^[a-z0-9_]+$/', $f) !== 1) === []);
    $bereiche = array_values(array_unique(array_column($l['felder'], 'bereich')));
    $folge = [];
    foreach ($l['felder'] as $f) { if (end($folge) !== $f['bereich']) { $folge[] = $f['bereich']; } }
    pruefe("$seite: jeder Bereich am Stück (ein fieldset je Bereich)", $folge === $bereiche);
    pruefe("$seite: Seitentitel und Beschreibung", $seite === 'projektseite' || isset($l['felder']['seitentitel'], $l['felder']['beschreibung']));
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
