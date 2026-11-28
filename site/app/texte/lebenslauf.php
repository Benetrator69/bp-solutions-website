<?php

declare(strict_types=1);

// Textliste der Seite /lebenslauf/: nur Seitentitel, Überschriften und der Abschnitt „Kontakt“. Vorgaben = Stand 25.11.2026
// (site/lokal/tests/fixtures/lebenslauf-vorher.html). Den Inhalt (Name, Profil, Einträge, Kenntnisse, Sprachen) pflegt der
// Admin-Bereich „Lebenslauf“ (app/lebenslauf.php). Fest im Code: E-Mail-Adresse im Abschnitt Kontakt, PDF-Knopf und -Hinweis
// (assets/schlicht.js ersetzt sie durch den Download-Link).
return [
    'titel' => 'Lebenslauf',
    'pfad' => '/lebenslauf/',
    'hinweis' => 'Name, Profil, Berufserfahrung, Ausbildung, Kenntnisse und Sprachen bearbeiten Sie im Bereich „Lebenslauf“ (Menü oben).',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Lebenslauf · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Lebenslauf von Benedikt Pirker: Profil, Berufserfahrung, Ausbildung und Kenntnisse.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Lebenslauf', 60),
        'profil_titel' => texte_feld('Abschnittsüberschriften', 'Profil', 'Profil', 40),
        'beruf_titel' => texte_feld('Abschnittsüberschriften', 'Berufserfahrung', 'Berufserfahrung', 40),
        'ausbildung_titel' => texte_feld('Abschnittsüberschriften', 'Ausbildung', 'Ausbildung', 40),
        'kenntnisse_titel' => texte_feld('Abschnittsüberschriften', 'Kenntnisse', 'Kenntnisse', 40),
        'sprachen_titel' => texte_feld('Abschnittsüberschriften', 'Sprachen', 'Sprachen', 40),
        'kontakt_titel' => texte_feld('Abschnittsüberschriften', 'Kontakt', 'Kontakt', 40),
        'kontakt_ort' => texte_feld('Abschnitt „Kontakt“', 'Ort', 'Österreich', 60, 'Die E-Mail-Adresse darüber ist fest (office@bp-solutions.at).'),
        'kontakt_link' => texte_feld('Abschnitt „Kontakt“', 'Link zum Kontaktformular', 'Nachricht über das Kontaktformular', 80),
    ],
];
