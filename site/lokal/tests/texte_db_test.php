<?php
// php site/lokal/tests/texte_db_test.php  ·  Datenbankteil der CMS-Texte gegen die LOKALE Datenbank
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/texte.php';

$fehler = 0;
function pruefe(string $name, bool $ok): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . "$name\n"; $fehler += $ok ? 0 : 1; }

$id = texte_seiten_id();
pruefe('Trägerseite „schlicht“ vorhanden (Migration eingespielt)', is_int($id));
db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.start.%"', ['p' => $id]);

$vorgabe = texte_liste('start')['felder']['einleitung']['vorgabe'];
pruefe('ohne Einträge: Vorgabe', texte_laden('start')['einleitung'] === $vorgabe);

texte_speichern('start', ['einleitung' => 'Neue <b>Einleitung</b> & mehr', 'zeile' => '']);
pruefe('gespeicherter Wert wird geladen (roh, Escaping erst bei der Ausgabe)', texte_laden('start')['einleitung'] === 'Neue <b>Einleitung</b> & mehr');
pruefe('Schlüssel mit Präfix in content_blocks', db_fetch_one('SELECT COUNT(*) AS n FROM content_blocks WHERE page_id = :p AND block_key = "schlicht.start.einleitung"', ['p' => $id])['n'] == 1);
pruefe('leerer Wert legt keine Zeile an', db_fetch_one('SELECT COUNT(*) AS n FROM content_blocks WHERE page_id = :p AND block_key = "schlicht.start.zeile"', ['p' => $id])['n'] == 0);

texte_speichern('start', ['einleitung' => 'Zweite Fassung']);
pruefe('erneutes Speichern überschreibt', texte_laden('start')['einleitung'] === 'Zweite Fassung');

texte_zuruecksetzen('start', 'einleitung');
pruefe('Zurücksetzen: wieder Vorgabe', texte_laden('start')['einleitung'] === $vorgabe);

texte_speichern('start', ['unbekannt' => 'x']);
pruefe('Felder außerhalb der Textliste werden nicht gespeichert', db_fetch_one('SELECT COUNT(*) AS n FROM content_blocks WHERE block_key = "schlicht.start.unbekannt"')['n'] == 0);

$home = db_fetch_one('SELECT id FROM pages WHERE slug = "home"');
pruefe('alte Bausteine der Seite home bleiben unberührt', $home === null || db_fetch_one('SELECT COUNT(*) AS n FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.%"', ['p' => (int) $home['id']])['n'] == 0);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
