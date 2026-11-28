<?php

declare(strict_types=1);

/*
 * Baut die Textliste einer Projektseite (/projekte/<slug>/) aus den Vorgaben in app/texte/projekt-<slug>.php.
 * Je Listenpunkt („Was die App kann“) und je Bild eigene Felder (Art „kurz“); wie viele es gibt, legen die Vorgaben
 * fest. Ein Punkt oder Bild mehr oder weniger ist eine Code-Änderung (Vorgaben, bei Bildern auch app/projekte.php).
 */
function texte_projekt(string $slug, string $name, array $v): array
{
    $felder = [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', $v['seitentitel'], 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', $v['beschreibung'], 160),
        'art' => texte_feld('Eckdaten', 'Art', $v['art'], 60),
        'status' => texte_feld('Eckdaten', 'Status', $v['status'], 60, 'Steht auch auf der Projektkarte (Startseite und Projekte).'),
        'einleitung' => texte_feld('Worum es geht', 'Text', $v['einleitung'], 600),
    ];
    foreach ($v['kann'] as $i => $punkt) {
        $felder['kann' . ($i + 1)] = texte_feld('Was die App kann', 'Punkt ' . ($i + 1), $punkt, 200,
            $i === 0 ? 'Leer lassen zeigt die Vorgabe; ein Punkt mehr oder weniger ist eine Änderung im Code.' : '');
    }
    $felder['entstanden'] = texte_feld('Wie sie entstanden ist', 'Text', $v['entstanden'], 800);
    $felder['stand'] = texte_feld('Stand und Merkmale', 'Text „Stand“', $v['stand'], 400);
    $felder['merkmale'] = texte_feld('Stand und Merkmale', 'Merkmale', $v['merkmale'], 150, 'Durch Kommas getrennt; jedes Merkmal wird ein eigenes Kästchen.');
    if ($v['demo_hinweis'] !== null) {
        $felder['demo_hinweis'] = texte_feld('Demo', 'Hinweis im Demo-Kasten', $v['demo_hinweis'], 200, 'Die Adresse der Demo steht im Code.');
    }
    $felder['bild_hinweis'] = texte_feld('Bilder', 'Satz unter „Bilder“', $v['bild_hinweis'], 150);
    foreach ($v['bilder'] as $i => [$alt, $unterschrift]) {
        $n = $i + 1;
        $felder["bild{$n}_alt"] = texte_feld('Bilder', "Bild $n: Alt-Text", $alt, 250,
            $i === 0 ? 'Beschreibt das Bild für Screenreader. Bilddatei und Größe stehen im Code.' : '');
        $felder["bild{$n}_text"] = texte_feld('Bilder', "Bild $n: Bildunterschrift", $unterschrift, 250);
    }
    return [
        'titel' => $name,
        'pfad' => '/projekte/' . $slug . '/',
        'hinweis' => 'Überschrift, Satz darunter und Jahr („Seit“) stehen im Bereich „Projekte“, ebenso die Reihenfolge der Karten.',
        'felder' => $felder,
    ];
}
