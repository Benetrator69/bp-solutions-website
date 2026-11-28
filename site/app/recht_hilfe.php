<?php

declare(strict_types=1);

/*
 * Beispiele der Formatierungshilfe im Admin (admin/texte): EINE Quelle für die Anzeige (admin/texte/index.php) und
 * für den Test (lokal/tests/recht_hilfe_test.php), der jedes Beispiel gegen recht_fehler()/recht_markdown() prüft.
 * Was die Hilfe zeigt, verhält sich also genau so; wer hier etwas ändert, ändert Anzeige und Prüfung zugleich.
 *
 * Je Beispiel: eingabe = der gezeigte Text; fehler = true, wenn das Speichern ihn ablehnen muss;
 * sonst enthaelt = Merkmal der Ausgabe (und optional ohne = Merkmal, das fehlen muss).
 */
function recht_hilfe_beispiele(): array
{
    return [
        'absatz' => ['eingabe' => "Erster Absatz.\n\nZweiter Absatz.", 'fehler' => false, 'enthaelt' => "<p>Erster Absatz.</p>\n<p>Zweiter Absatz.</p>"],
        'zeilenumbruch' => ['eingabe' => "Musterstraße 1\n1010 Wien", 'fehler' => false, 'enthaelt' => "<br>\n"],
        'fett' => ['eingabe' => '**Rechtsgrundlage:**', 'fehler' => false, 'enthaelt' => '<strong>Rechtsgrundlage:</strong>'],
        'code' => ['eingabe' => '`/admin`', 'fehler' => false, 'enthaelt' => '<code>/admin</code>'],
        'liste' => ['eingabe' => "- Erster Punkt\n- Zweiter Punkt", 'fehler' => false, 'enthaelt' => '<ul>', 'ohne' => 'rechte'],
        'begriff' => ['eingabe' => "- **Auskunft**: Sie können Auskunft verlangen.\n- **Löschung**: Sie können Löschung verlangen.", 'fehler' => false, 'enthaelt' => 'class="rechte"'],
        'kasten' => ['eingabe' => "> Max Mustermann\n> Musterstraße 1", 'fehler' => false, 'enthaelt' => 'class="recht-kasten"'],
        'https' => ['eingabe' => '[www.dsb.gv.at](https://www.dsb.gv.at)', 'fehler' => false, 'enthaelt' => '<a href="https://www.dsb.gv.at"'],
        'mailto' => ['eingabe' => '[office@bp-solutions.at](mailto:office@bp-solutions.at)', 'fehler' => false, 'enthaelt' => '<a href="mailto:'],
        'tel' => ['eingabe' => '[+43 1 2345678](tel:+4312345678)', 'fehler' => false, 'enthaelt' => '<a href="tel:'],
        'mischfall' => ['eingabe' => "- **Auskunft**: Sie können Auskunft verlangen.\n- Ein normaler Punkt", 'fehler' => false, 'enthaelt' => '<ul>', 'ohne' => 'rechte'],
        'nicht-jede-zeile' => ['eingabe' => "- Ein Punkt\nEine Zeile ohne Bindestrich", 'fehler' => false, 'enthaelt' => '<p>- Ein Punkt', 'ohne' => '<ul>'],
        'http' => ['eingabe' => '[Text](http://www.beispiel.at)', 'fehler' => true],
        'leerzeichen' => ['eingabe' => '[Text](https://www.beispiel.at/meine seite)', 'fehler' => true],
        'backtick' => ['eingabe' => '[Text](https://www.beispiel.at/`x`)', 'fehler' => true],
        'klammern' => ['eingabe' => '[Text](https://www.beispiel.at/seite_(1))', 'fehler' => true],
        'html' => ['eingabe' => '<p>Text</p>', 'fehler' => true],
        'spitze-klammern' => ['eingabe' => 'Mail an <office@bp-solutions.at>', 'fehler' => true],
    ];
}

/** Ein Beispiel als <code> für die Hilfe: maskiert, Zeilenumbrüche als <br>. */
function recht_hilfe_code(string $id): string
{
    return '<code>' . str_replace("\n", '<br>', h(recht_hilfe_beispiele()[$id]['eingabe'])) . '</code>';
}
