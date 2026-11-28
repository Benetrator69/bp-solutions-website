<?php

declare(strict_types=1);

// Textliste der Projektseite /projekte/marie/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/projekt-marie-vorher.html).
// Name, Kurzbeschreibung und Jahr stehen in der Tabelle projects (Admin „Projekte“), Bilddateien und Demo-Adresse in app/projekte.php.
require_once __DIR__ . '/_projektseite.php';

return texte_projekt('marie', 'Marie', [
    'seitentitel' => 'Marie · Projekte · Benedikt Pirker',
    'beschreibung' => 'Marie: Buchhaltung für die österreichische Einnahmen-Ausgaben-Rechnung, mit kontrollierter Übergabe an die Steuerberatung.',
    'art' => 'iPhone-App und Web-App',
    'status' => 'Erhältlich',
    'einleitung' => 'Marie ist eine Buchhaltungs-App für die österreichische Einnahmen-Ausgaben-Rechnung. Es gibt sie als iPhone-App und im Browser. Ich habe sie für kleine Unternehmen gebaut, die Belege und Rechnungen selbst führen und ihre Unterlagen danach an die Steuerberatung weitergeben.',
    'kann' => [
        'Belege scannen und Ausgaben erfassen.',
        'Rechnungen erstellen und Kunden verwalten.',
        'Banktransaktionen kategorisieren.',
        'Die Übergabe an die Steuerberatung kontrolliert abwickeln: mit Prüfsumme und manueller Freigabe.',
    ],
    'entstanden' => 'Marie ist in mehreren Phasen entstanden. Für jede Phase habe ich Anforderungen und Prüfregeln festgelegt und sie mit KI-Agenten umgesetzt. Jede Phase hat einen eigenen Prüflauf und eine Liste, die jede Anforderung bis zum Test zurückverfolgt. Steuerliche Vorschläge übernimmt die App erst nach ausdrücklicher Bestätigung; am Ende entscheidet ein Mensch.',
    'stand' => 'Marie ist erhältlich.',
    'merkmale' => 'iOS, Web, E/A-Rechnung, Prüfsumme, Österreich',
    'demo_hinweis' => 'Demo mit Beispieldaten. Eingaben bleiben nur in diesem Browser und werden nicht übertragen.',
    'bild_hinweis' => 'Aufnahmen der Demo mit Beispieldaten.',
    'bilder' => [
        ['Screenshot der Demo mit Beispieldaten: Übersicht von Marie im Browser mit Einnahmen, Ausgaben, offenen Rechnungen und dem Einnahmenverlauf.',
         'Die Übersicht im Browser: Einnahmen, Ausgaben, offene Rechnungen und der Verlauf der Einnahmen. Alle Daten sind erfunden.'],
        ['Screenshot der Demo mit Beispieldaten: Übersicht von Marie in Handybreite mit den Knöpfen „Beleg erfassen“ und „Rechnung erstellen“.',
         'Dieselbe Übersicht in Handybreite. Von hier aus werden Belege erfasst und Rechnungen erstellt.'],
    ],
]);
