<?php

declare(strict_types=1);

// Textliste der Startseite (/start/). Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/start-vorher.html).
// Nicht hier: Projektkarten (Titel/Kurztext kommen aus dem Bereich „Projekte“), Navigation, Fußzeile.
$k = texte_feld(...);

return [
    'titel' => 'Startseite',
    'pfad' => '/start/',
    'felder' => [
        'seitentitel' => $k('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Benedikt Pirker · Wirtschaft, Daten und KI', 70),
        'beschreibung' => $k('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Benedikt Pirker: Wirtschaft, Daten und KI. Abläufe, die viel Zeit und Geld kosten, baue ich mit KI-Agenten um.', 160),
        'zeile' => $k('Einstieg', 'Zeile über dem Namen', 'KI & Prozessautomatisierung', 60),
        'name1' => $k('Einstieg', 'Name, Zeile 1', 'Benedikt', 8, 'Höchstens 8 Zeichen je Zeile, sonst passt der Name am Handy nicht in eine Zeile.'),
        'name2' => $k('Einstieg', 'Name, Zeile 2', 'Pirker', 8),
        'punkt1' => $k('Einstieg', 'Stichpunkt 1', 'Wirtschaft', 30, 'Leer lassen blendet den Punkt nicht aus, sondern zeigt die Vorgabe.'),
        'punkt2' => $k('Einstieg', 'Stichpunkt 2', 'Daten', 30),
        'punkt3' => $k('Einstieg', 'Stichpunkt 3', 'KI', 30),
        'einleitung' => $k('Einstieg', 'Einleitung', 'Ich möchte KI sinnvoll einsetzen. Mein Blick kommt aus Wirtschaft und Daten. Abläufe, die viel Zeit und Geld kosten, baue ich mit KI-Agenten um.', 300),
        'absatz' => $k('Einstieg', 'Absatz unter der Einleitung', 'Hauptberuflich bin ich Demo & Stock Specialist bei Mercedes-Benz Österreich. Daneben studiere ich den Master Wirtschaftswissenschaften mit Schwerpunkt Data Science in Salzburg.', 400),
        'knopf_projekte' => $k('Einstieg', 'Knopf „Projekte“', 'Projekte ansehen', 40),
        'knopf_kontakt' => $k('Einstieg', 'Link „Kontakt“', 'Kontakt', 40),
        'projekte_titel' => $k('Projekte', 'Überschrift Projekte', 'Projekte', 60),
        'projekte_text' => $k('Projekte', 'Text unter „Projekte“', 'Eigene Projekte, die ich selbst nutze, einige davon täglich. Ich setze sie mit KI-Agenten um und prüfe sie selbst.', 300),
        'projekte_mehr' => $k('Projekte', 'Link unter den Projekten', 'Alle Projekte im Überblick', 60),
        'weiter_titel' => $k('Mehr erfahren', 'Überschrift „Mehr erfahren“', 'Mehr erfahren', 60),
        'lebenslauf_titel' => $k('Mehr erfahren', 'Karte Lebenslauf: Titel', 'Lebenslauf', 40),
        'lebenslauf_text' => $k('Mehr erfahren', 'Karte Lebenslauf: Text', 'Profil, Ausbildung, Berufserfahrung und Kenntnisse.', 200),
        'lebenslauf_weiter' => $k('Mehr erfahren', 'Karte Lebenslauf: Hinweis', 'Zum Lebenslauf', 40),
        'kontakt_titel' => $k('Mehr erfahren', 'Karte Kontakt: Titel', 'Kontakt', 40),
        'kontakt_text' => $k('Mehr erfahren', 'Karte Kontakt: Text', 'Eine kurze Nachricht reicht. Ich antworte persönlich.', 200),
        'kontakt_weiter' => $k('Mehr erfahren', 'Karte Kontakt: Hinweis', 'Nachricht schreiben', 40),
    ],
];
