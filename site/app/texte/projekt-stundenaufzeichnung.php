<?php

declare(strict_types=1);

// Textliste der Projektseite /projekte/stundenaufzeichnung/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/projekt-stundenaufzeichnung-vorher.html).
// Name, Kurzbeschreibung und Jahr stehen in der Tabelle projects (Admin „Projekte“), Bilddateien und Demo-Adresse in app/projekte.php.
require_once __DIR__ . '/_projektseite.php';

return texte_projekt('stundenaufzeichnung', 'Stundenaufzeichnung', [
    'seitentitel' => 'Stundenaufzeichnung · Projekte · Benedikt Pirker',
    'beschreibung' => 'Stundenaufzeichnung: Zeiterfassung nach Kunden, Projekten und Leistungen, mit Auswertung und Export als Excel oder PDF.',
    'art' => 'Web-App und iOS-App',
    'status' => 'Im Einsatz',
    'einleitung' => 'Die Stundenaufzeichnung ist eine App zur Zeiterfassung, die ich selbst im Alltag nutze. Ich wollte sehen, wie viel Zeit in welches Projekt fließt, und Stunden für Kunden abrechnen können. Daraus ist eine Web-App entstanden, die auch ohne Internetverbindung funktioniert.',
    'kann' => [
        'Arbeitszeit per Start und Stopp erfassen, im Browser oder in der iOS-App; beide gleichen ihre Daten ab.',
        'Kunden, Projekte und Leistungen anlegen und Zeiten zuordnen.',
        'Ein Dashboard zeigt erfasste Zeit, Sollzeit, Auslastung und den abrechenbaren Anteil, gefiltert nach Zeitraum.',
        'Auswertungen als Excel oder PDF exportieren.',
    ],
    'entstanden' => 'Am Anfang stand ein kurzer Fragebogen: Wofür brauche ich die Stunden, woran erkenne ich das Projekt, was soll am Ende herauskommen? Meine Antworten wurden zu den Anforderungen. Statt einer automatischen Erkennung habe ich mich für einen einfachen Start-und-Stopp-Knopf entschieden, der im Browser und auf dem iPhone gleich funktioniert. Umgesetzt habe ich die App mit KI-Agenten.',
    'stand' => 'Die Stundenaufzeichnung ist im Einsatz; ich nutze sie selbst.',
    'merkmale' => 'Zeiterfassung, Eigennutzung',
    'demo_hinweis' => 'Demo mit Beispieldaten. Eingaben bleiben nur in diesem Browser und werden nicht übertragen.',
    'bild_hinweis' => 'Aufnahmen der Demo mit Beispieldaten.',
    'bilder' => [
        ['Screenshot der Demo mit Beispieldaten: Dashboard der Stundenaufzeichnung im Browser mit erfasster Arbeitszeit, Sollzeit und Auslastung.',
         'Das Dashboard im Browser: erfasste Arbeitszeit, Sollzeit und Auslastung für den gewählten Zeitraum. Alle Daten sind erfunden.'],
        ['Screenshot der Demo mit Beispieldaten: Dashboard der Stundenaufzeichnung in Handybreite mit Zeitraumfilter.',
         'Dasselbe Dashboard in Handybreite mit dem Zeitraumfilter.'],
    ],
]);
