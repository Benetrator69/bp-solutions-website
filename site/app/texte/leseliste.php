<?php

declare(strict_types=1);

// Textliste der Seite /leseliste/: Seitentitel, Überschriften und der Text bei leerer Liste. Die Einträge selbst (Typ, Titel,
// Autor bzw. Quelle, Satz, Link) pflegt der Admin-Bereich „Leseliste“ (app/leseliste.php). Der Raum hat eigene feste
// Überschriften „Bücher“ und „Artikel“ (web/src/reading-list.js).
return [
    'titel' => 'Leseliste',
    'pfad' => '/leseliste/',
    'hinweis' => 'Die Einträge selbst (Bücher und Artikel mit Titel, Autor bzw. Quelle, Satz und Link) bearbeiten Sie im Bereich „Leseliste“ (Menü oben).',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Leseliste · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Bücher und Artikel, die Benedikt Pirker empfiehlt – jeweils mit einem Satz, warum sie lesenswert sind.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Leseliste', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Einleitungssatz', 'Bücher und Artikel, die ich empfehle – mit einem Satz, warum sie lesenswert sind.', 160),
        'buecher_titel' => texte_feld('Gruppenüberschriften', 'Bücher', 'Bücher', 40),
        'artikel_titel' => texte_feld('Gruppenüberschriften', 'Artikel', 'Artikel', 40),
        'leer' => texte_feld('Ohne Einträge', 'Text, solange die Liste leer ist', 'Die Leseliste folgt.', 120, 'Erscheint auch, wenn die Datenbank nicht erreichbar ist.'),
    ],
];
