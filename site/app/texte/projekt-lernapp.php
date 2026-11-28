<?php

declare(strict_types=1);

// Textliste der Projektseite /projekte/lernapp/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/projekt-lernapp-vorher.html).
// Name, Kurzbeschreibung und Jahr stehen in der Tabelle projects (Admin „Projekte“), Bilddateien und Demo-Adresse in app/projekte.php.
require_once __DIR__ . '/_projektseite.php';

return texte_projekt('lernapp', 'LernApp', [
    'seitentitel' => 'LernApp · Projekte · Benedikt Pirker',
    'beschreibung' => 'LernApp: Lernplattform, in der KI-Agenten Inhalte und Tests erstellen und ein Mensch sie vor der Freigabe prüft.',
    'art' => 'Lernplattform im Browser',
    'status' => 'Eigenbau',
    'einleitung' => 'Die LernApp ist eine Lernplattform, die ich für mein eigenes Studium gebaut habe. KI-Agenten erstellen Lektionen und Tests weitgehend eigenständig aus dem Kursmaterial. Ich lerne damit Kapitel für Kapitel und sehe, wo noch Lücken sind.',
    'kann' => [
        'Ein Fach in fester Kapitelreihenfolge durcharbeiten: Erklärung, Beispiele, Aufgaben und ein Quiz am Ende.',
        'Nach jeder Antwort sofort eine Rückmeldung mit Begründung, Musterantwort und Quelle anzeigen.',
        'Offene Textantworten mit KI bewerten; unsichere Bewertungen werden als „unsicher“ angezeigt statt als richtig oder falsch.',
        'Fortschritt und Fehlerthemen festhalten und am Ende eine Wiederholung anbieten.',
    ],
    'entstanden' => 'Die Rollen sind getrennt: KI-Agenten erstellen die Inhalte außerhalb der App, weitere Prüfschritte gleichen sie mit den Quellen ab und suchen Lücken und Widersprüche. Ein Fach wird erst sichtbar, wenn jede Einheit belegt und freigegeben ist; veröffentlicht wird eine Einheit nur mit vollständigen Quellen und mindestens 95 % Sicherheit in der Prüfung. Die fachliche Freigabe ist ein eigener, menschlicher Schritt. Anforderungen, Ablauf und Prüfregeln dafür habe ich festgelegt.',
    'stand' => 'Die LernApp ist ein Eigenbau für mein eigenes Studium. Wer sie ausprobieren möchte, bekommt von mir gern einen kostenlosen Testzugang; eine kurze Nachricht über das Kontaktformular genügt.',
    'merkmale' => 'KI-Agenten, Lernen',
    'demo_hinweis' => 'Demo mit Beispiellektionen. Antworten bleiben nur in diesem Browser.',
    'bild_hinweis' => 'Aufnahmen der Demo mit Beispieldaten.',
    'bilder' => [
        ['Screenshot der Demo mit Beispieldaten: Lektion „Persistenz sehen: die ACF“ der LernApp mit Lernzielen und einer Auswahlfrage.',
         'Die Lektion „Persistenz sehen: die ACF“ mit Lernzielen und einer Auswahlfrage.'],
        ['Screenshot der Demo mit Beispieldaten: Kursübersicht der LernApp in Handybreite.',
         'Die Kursübersicht in Handybreite: zwei Beispiellektionen aus Statistical Computing.'],
    ],
]);
