<?php

declare(strict_types=1);

// Textliste der Projektseite /projekte/fitwake/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/projekt-fitwake-vorher.html).
// Name, Kurzbeschreibung und Jahr stehen in der Tabelle projects (Admin „Projekte“), Bilddateien und Demo-Adresse in app/projekte.php.
require_once __DIR__ . '/_projektseite.php';

return texte_projekt('fitwake', 'FitWake', [
    'seitentitel' => 'FitWake · Projekte · Benedikt Pirker',
    'beschreibung' => 'FitWake: iPhone-App, die Training, Routinen und Tagesstart verbindet.',
    'art' => 'iPhone-App',
    'status' => 'iPhone-App in Entwicklung (TestFlight)',
    'einleitung' => 'FitWake ist eine iPhone-App für Bewegung, Ernährung, Schlaf und Stimmung. Sie verbindet Training, Routinen und Tagesstart an einer Stelle.',
    'kann' => [
        'Ein Dashboard zeigt Schlafenszeit, Schritte, Kalorien, Stimmung und Training des Tages.',
        'Bewegung: Wochenplan, geplante Trainings und Einheiten per GPS-Lauf oder von Hand erfassen.',
        'Ernährung: Mahlzeiten, Kalorien und Nährwerte erfassen, dazu ein Wasserzähler.',
        'Ein Wecker mit Aufwachzeit, Schlafenszeit und gewünschter Schlafdauer.',
        'Stimmung und Journal mit Verlauf.',
    ],
    'entstanden' => 'Auch FitWake setze ich mit KI-Agenten um. Vor größeren Änderungen schreibe ich ein Konzept und entscheide zwischen Varianten, zum Beispiel bei der Neugestaltung mit einer eigenen Farbe für jeden Lebensbereich. Vor einer Veröffentlichung prüfe ich die App auf Datenschutz und die Vorgaben des App Store; dazu gehören mehrere hundert automatische Tests.',
    'stand' => 'FitWake ist eine iPhone-App in Entwicklung und wird derzeit über TestFlight getestet. Eine Demo im Browser gibt es nicht.',
    'merkmale' => 'Training, Routine',
    'demo_hinweis' => null,
    'bild_hinweis' => 'Aufnahmen aus dem iPhone-Simulator mit Beispieldaten.',
    'bilder' => [
        ['Screenshot aus dem iPhone-Simulator: FitWake-Dashboard mit Schlafenszeit, Schritten, Kalorien, Stimmung und Training.',
         'Das Dashboard: Schlafenszeit, Schritte, Kalorien, Stimmung und Training auf einen Blick.'],
        ['Screenshot aus dem iPhone-Simulator: FitWake-Bereich Bewegung mit Wochenplan und geplanten Trainings.',
         'Der Bereich Bewegung mit Wochenplan, neuer Einheit und geplanten Trainings.'],
        ['Screenshot aus dem iPhone-Simulator: FitWake-Wecker mit Aufwachzeit und gewünschter Schlafdauer.',
         'Der Wecker: Aufwachzeit wählen und die gewünschte Schlafdauer einstellen.'],
    ],
]);
