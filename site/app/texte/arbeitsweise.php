<?php

declare(strict_types=1);

// Textliste der Seite /arbeitsweise/. Vorgaben = Stand 24.11.2026 (site/lokal/tests/fixtures/arbeitsweise-vorher.html).
// Nicht hier: die drei Grundsätze (Tabelle services, Admin „Leistungen“).
return [
    'titel' => 'Arbeitsweise',
    'pfad' => '/arbeitsweise/',
    'hinweis' => 'Die Grundsätze (Überschrift und Text je Punkt) stehen im Bereich „Leistungen“.',
    'felder' => [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Arbeitsweise · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Wie Benedikt Pirker arbeitet: erst verstehen, dann bauen; Kontrolle von Anfang an; Umsetzung mit KI-Agenten.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Arbeitsweise', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Einleitung', 'Ich gehe von Abläufen aus, die täglich Zeit kosten, und baue sie weg, statt sie auszuhalten. So gehe ich dabei vor.', 300),
        'grundsaetze_titel' => texte_feld('Grundsätze', 'Überschrift über den Grundsätzen', 'Grundsätze', 60),
        'ablauf_titel' => texte_feld('Ablauf', 'Überschrift', 'Wie ein Projekt bei mir entsteht', 80),
        'ablauf_text' => texte_feld('Ablauf', 'Satz unter der Überschrift', 'Fünf Schritte, die ich bei jedem Projekt gehe.', 200),
        'schritt1_titel' => texte_feld('Ablauf', 'Schritt 1: Überschrift', 'Den lästigen Ablauf finden', 80, 'Fünf Schritte; ein Schritt mehr oder weniger ist eine Änderung im Code.'),
        'schritt1_text' => texte_feld('Ablauf', 'Schritt 1: Text', 'Ich suche die Stelle, an der ein Ablauf Zeit und Geld frisst.', 250),
        'schritt2_titel' => texte_feld('Ablauf', 'Schritt 2: Überschrift', 'Anforderungen klären', 80),
        'schritt2_text' => texte_feld('Ablauf', 'Schritt 2: Text', 'Was soll das Ergebnis leisten, was darf nicht passieren? Das steht fest, bevor gebaut wird.', 250),
        'schritt3_titel' => texte_feld('Ablauf', 'Schritt 3: Überschrift', 'Mit KI-Agenten umsetzen', 80),
        'schritt3_text' => texte_feld('Ablauf', 'Schritt 3: Text', 'Die Agenten setzen um, ich gebe Ablauflogik und Prüfregeln vor.', 250),
        'schritt4_titel' => texte_feld('Ablauf', 'Schritt 4: Überschrift', 'Prüfen und absichern', 80),
        'schritt4_text' => texte_feld('Ablauf', 'Schritt 4: Text', 'Ich prüfe die Ergebnisse fachlich und baue Prüfsummen und Freigaben ein. Am Ende entscheidet ein Mensch.', 250),
        'schritt5_titel' => texte_feld('Ablauf', 'Schritt 5: Überschrift', 'Selbst nutzen und verbessern', 80),
        'schritt5_text' => texte_feld('Ablauf', 'Schritt 5: Text', 'Ich nutze meine Werkzeuge selbst, einige täglich, und arbeite über Monate daran weiter.', 250),
        'blick_titel' => texte_feld('Blickwinkel', 'Überschrift (nur für Screenreader)', 'Blickwinkel', 60),
        'blick_text' => texte_feld('Blickwinkel', 'Text', 'Mein Blick kommt von der Fachseite, nicht aus der IT. Ich sehe, wo agentische KI im Arbeitsalltag schnell etwas bewirkt, und achte darauf, dass der Nutzen bei den Menschen ankommt, die täglich damit arbeiten.', 500),
        'blick_link' => texte_feld('Blickwinkel', 'Link zu den Projekten', 'Projekte ansehen', 40),
    ],
];
