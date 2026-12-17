<?php

declare(strict_types=1);

// Textliste der Projektübersicht (/projekte/). Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/projekte-vorher.html).
// Nicht hier: die Karten (Name, Kurzbeschreibung, Reihenfolge aus dem Bereich „Projekte“, Status aus der Projektseite).
return [
    'titel' => 'Projekte (Übersicht)',
    'pfad' => '/projekte/',
    'hinweis' => 'Die Karten kommen aus dem Bereich „Projekte“ (Name, Kurzbeschreibung, Reihenfolge); den Status je App ändern Sie hier unter „Projektseiten“.',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Projekte · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Projekte von Benedikt Pirker: Marie, FitWake, Stundenaufzeichnung und LernApp. Eigene Apps, umgesetzt mit KI-Agenten.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Projekte', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Einleitung', 'Eigene Projekte, die ich selbst nutze, einige davon täglich. Ich setze sie mit KI-Agenten um und prüfe sie selbst.', 300),
        'karten_weiter' => texte_feld('Karten', 'Hinweis unten auf jeder Karte', 'Zur Projektseite', 40),
    ],
];
