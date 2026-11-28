<?php

declare(strict_types=1);

// Textliste der Fehlerseite (404, site/404.php). Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/404-vorher.html).
return [
    'titel' => 'Seite nicht gefunden (404)',
    'pfad' => '/gibt-es-nicht/',
    'hinweis' => 'Erscheint bei jeder Adresse, die es nicht gibt.',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Seite nicht gefunden · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung', 'Diese Seite gibt es nicht.', 160),
        'zeile' => texte_feld('Seite', 'Zeile über der Überschrift', 'Fehler 404', 40),
        'titel' => texte_feld('Seite', 'Überschrift', 'Seite nicht gefunden', 60),
        'einleitung' => texte_feld('Seite', 'Text', 'Diese Adresse gibt es nicht oder nicht mehr.', 200),
        'knopf_start' => texte_feld('Seite', 'Knopf zur Startseite', 'Zur Startseite', 40),
        'link_projekte' => texte_feld('Seite', 'Link zu den Projekten', 'Projekte', 40),
    ],
];
