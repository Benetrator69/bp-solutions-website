<?php

declare(strict_types=1);

/*
 * Grundsätze der Seite /arbeitsweise/ aus der Tabelle services (Admin „Leistungen“, nur veröffentlichte, sortiert).
 * Fehlt die Datenbank oder gibt es keinen Eintrag mit Titel und Text, gelten die Rückfallwerte (Stand 24.11.2026,
 * gleich wie die Live-Daten). Ersetzt leistungen() in assets/schlicht.js. Getestet in lokal/tests/arbeitsweise_seite_test.php.
 */

function leistungen_vorgabe(): array
{
    return [
        ['title' => 'Erst verstehen, dann bauen', 'description' => 'Ich gehe von den Abläufen aus, die täglich Zeit kosten. Bevor ich baue, kläre ich Anforderungen, Scope und Ablauflogik.'],
        ['title' => 'Kontrolle von Anfang an', 'description' => 'Ein System erledigt die Vorarbeit, ein Mensch prüft das Ergebnis. Prüfsummen und manuelle Freigaben plane ich gleich mit ein.'],
        ['title' => 'Umsetzung mit KI-Agenten', 'description' => 'Ich schreibe Anforderungen und Prüfregeln, KI-Agenten wie Claude, ChatGPT und Gemini setzen um. Ich prüfe die Ergebnisse und finde ihre Fehler.'],
    ];
}

/** Nur Einträge mit Titel und Text (getrimmt), Reihenfolge bleibt. */
function leistungen_gueltig(array $zeilen): array
{
    $gueltig = [];
    foreach ($zeilen as $z) {
        $titel = trim((string) ($z['title'] ?? ''));
        $text = trim((string) ($z['description'] ?? ''));
        if ($titel !== '' && $text !== '') {
            $gueltig[] = ['title' => $titel, 'description' => $text];
        }
    }
    return $gueltig;
}

function leistungen_laden(): array
{
    try {
        $gueltig = leistungen_gueltig(public_services());
    } catch (Throwable) {
        error_log('Leistungen: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
        return leistungen_vorgabe();
    }
    return $gueltig !== [] ? $gueltig : leistungen_vorgabe();
}
