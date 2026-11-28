<?php

declare(strict_types=1);

/*
 * Baut die Textliste einer Rechtsseite (/impressum/, /datenschutz/). Je Abschnitt ein Bereich im Admin mit
 * Überschrift (kurz), bei Sprungmarken zusätzlich dem Eintrag im Inhaltsverzeichnis (kurz), und dem Text (formatiert).
 * Welche Abschnitte es gibt und in welcher Reihenfolge, legt RECHT_ABSCHNITTE in app/recht.php fest (nicht der Admin).
 */
function texte_recht(string $seite, array $kopf, array $abschnitte, bool $sprungmarken): array
{
    if (array_keys($abschnitte) !== RECHT_ABSCHNITTE[$seite]) {
        throw new LogicException('Abschnitte von ' . $seite . ' passen nicht zu RECHT_ABSCHNITTE');
    }
    $felder = $kopf;
    $nr = 0;
    foreach ($abschnitte as $id => $v) {
        $nr++;
        $f = recht_feld($id);
        $bereich = 'Abschnitt ' . $nr . ': ' . $v['titel'] . ($sprungmarken ? ' (Sprungmarke #' . $id . ')' : '');
        $felder[$f . '_titel'] = texte_feld($bereich, 'Überschrift', $v['titel'], 80,
            $sprungmarken ? 'Die Nummer „' . $nr . '.“ wird automatisch davorgesetzt.' : '');
        if ($sprungmarken) {
            $felder[$f . '_verzeichnis'] = texte_feld($bereich, 'Eintrag im Inhaltsverzeichnis', $v['verzeichnis'], 40,
                'Kurzform für die Liste oben auf der Seite. Die Sprungmarke #' . $id . ' bleibt immer gleich' . ($id === 'ki-assistent' ? ' (der 3D-Raum verlinkt darauf).' : '.'));
        }
        $felder[$f . '_text'] = texte_formatiert($bereich, 'Text', $v['text'], 3000,
            'Formatierung siehe „So formatieren Sie die Abschnittstexte“ oben. Leer lassen stellt die Vorgabe wieder her.');
    }
    return $felder;
}
