<?php

declare(strict_types=1);

// Textliste der Seite /kontakt/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/kontakt-vorher.html).
// Nicht hier: Beschriftungen und Meldungen des Formulars (bleiben im Code, auch in assets/kontakt.js), E-Mail-Adresse (Settings).
return [
    'titel' => 'Kontakt',
    'pfad' => '/kontakt/',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Kontakt · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Kontakt zu Benedikt Pirker: Nachricht über das Formular oder per E-Mail an office@bp-solutions.at.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Schreiben Sie mir.', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Einleitung', 'Eine kurze Nachricht reicht. Ich antworte persönlich.', 300),
        'formular_titel' => texte_feld('Formular', 'Überschrift des Formulars (nur für Screenreader)', 'Nachricht schreiben', 60),
        'knopf_senden' => texte_feld('Formular', 'Knopf zum Absenden', 'Nachricht senden', 40),
        'danke_titel' => texte_feld('Nach dem Absenden', 'Überschrift', 'Danke. Die Nachricht ist unterwegs.', 80),
        'danke_text' => texte_feld('Nach dem Absenden', 'Text', 'Ich antworte persönlich, in der Regel innerhalb weniger Werktage.', 200),
        'knopf_neu' => texte_feld('Nach dem Absenden', 'Knopf für eine weitere Nachricht', 'Weitere Nachricht schreiben', 40),
        'direkt_titel' => texte_feld('Kasten „Direkt“', 'Überschrift', 'Direkt', 40),
        'schwerpunkt' => texte_feld('Kasten „Direkt“', 'Schwerpunkt', 'KI & Automatisierung', 60),
        'standort' => texte_feld('Kasten „Direkt“', 'Standort', 'Österreich', 60),
        'antwort' => texte_feld('Kasten „Direkt“', 'Antwort', 'Wenige Werktage', 60),
    ],
];
