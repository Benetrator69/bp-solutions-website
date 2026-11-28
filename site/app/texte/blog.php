<?php

declare(strict_types=1);

// Textliste des Kopfs der Blog-Liste (/blog/). Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/blog-vorher.html).
// Nicht hier: die Einträge selbst (Admin „Blog“) und die Meldungen „Noch keine Einträge.“ / Ladefehler.
return [
    'titel' => 'Blog',
    'pfad' => '/blog/',
    'hinweis' => 'Die Einträge bearbeiten Sie im Bereich „Blog“.',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Blog · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Artikel und Beiträge von Benedikt Pirker zu Daten, KI und Automatisierung.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Blog', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Einleitung', 'Eigene Artikel und Hinweise auf Beiträge, die anderswo erschienen sind.', 300),
    ],
];
