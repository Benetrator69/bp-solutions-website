<?php
// php site/lokal/tests/projekte_db_test.php  ·  Projekte aus der LOKALEN Datenbank (Tabelle projects; ab Task 4 auch Status aus den Texten)
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/../../app/projekte.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$zeilen = projekt_zeilen();
pruefe('veröffentlichte Projekte in derselben Reihenfolge wie /api/public/projects/', array_column($zeilen, 'slug') === array_column(public_projects(), 'slug'));
pruefe('lokale Daten ergeben dieselben Karten wie die Rückfallwerte', projekt_karten($zeilen, []) === projekt_karten(projekt_zeilen_vorgabe(), []),
    (string) json_encode([projekt_karten($zeilen, []), projekt_karten(projekt_zeilen_vorgabe(), [])], JSON_UNESCAPED_UNICODE));
pruefe('Kopf der Projektseite Marie aus der Tabelle', projekt_kopf('marie', $zeilen) === ['titel' => 'Marie', 'satz' => projekte_fest()['marie']['summary'], 'jahr' => '2026']);

$id = texte_seiten_id();
db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = "schlicht.projekt-marie.status"', ['p' => $id]);
pruefe('Status ohne Eintrag: Vorgabe der Projektseite', projekt_status_laden()['marie'] === 'Erhältlich');
texte_speichern('projekt-marie', ['status' => 'Neu im Test']);
pruefe('gespeicherter Status steht auf der ersten Karte', projekt_karten_laden()[0]['status'] === 'Neu im Test');
texte_zuruecksetzen('projekt-marie', 'status');
pruefe('nach dem Zurücksetzen wieder die Vorgabe', projekt_karten_laden()[0]['status'] === 'Erhältlich');

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
