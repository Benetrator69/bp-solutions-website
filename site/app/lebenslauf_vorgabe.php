<?php

declare(strict_types=1);

// Vorgabe des Lebenslaufs der schlichten Version (/lebenslauf/): Startstand aus web/src/cv-data.js vom 25.11.2026, Zeichen für
// Zeichen wie site/lokal/tests/fixtures/lebenslauf-vorher.html (abgesichert durch lokal/tests/lebenslauf_seite_test.php).
// Gilt, solange im Admin „Lebenslauf“ nichts gespeichert ist oder die Datenbank fehlt. Der 3D-Raum liest weiter cv-data.js;
// beide dürfen sich ab jetzt unterscheiden (Spec). Form wie lebenslauf_pruefen() sie liefert (Test).
return [
    'version' => 1,
    'name' => 'Benedikt Raphael Pirker, BSc',
    'profil' => 'Demo & Stock Specialist bei Mercedes-Benz Österreich, daneben Master in Data Science an der Universität Salzburg. Schwerpunkt: Daten, KI und die Automatisierung manueller Abläufe.',
    'beruf' => [
        ['zeitraum' => '01/2024 – heute', 'titel' => 'Demo & Stock Specialist', 'organisation' => 'Mercedes-Benz Österreich GmbH',
            'text' => 'Management der gesamten Vorführwagenflotte in Österreich. Reporting, Datenaufbereitung, strategische Planung und Systemverantwortung. Automatisierung manueller Kontroll- und Reportingabläufe.'],
        ['zeitraum' => '02/2023 – 08/2023', 'titel' => 'Praktikum Marketing', 'organisation' => 'Porsche Holding GmbH (Škoda Österreich)',
            'text' => 'Marketingkommunikation, Handelsmarketing, CRM und Sponsoring. Planung und Umsetzung österreichweiter Marketingprojekte.'],
        ['zeitraum' => '05/2022 – 01/2024', 'titel' => 'Kaufmännischer Angestellter (Teilzeit)', 'organisation' => 'Alfred Gerold Pirker e.U.',
            'text' => 'Laufende Buchhaltung und Rechnungslegung.'],
        ['zeitraum' => '2014 – 2022', 'titel' => 'Ferialpraktika', 'organisation' => 'u. a. Porsche Holding, Palfinger, Strabag, Post AG',
            'text' => 'Distribution, Assistenz Einkauf, Bauassistenz und Festivallogistik.'],
    ],
    'ausbildung' => [
        ['zeitraum' => '03/2026 – heute', 'titel' => 'Master Wirtschaftswissenschaften / Data Science', 'organisation' => 'Paris Lodron Universität Salzburg',
            'text' => 'Neben dem Vollzeitjob.'],
        ['zeitraum' => '10/2019 – 06/2023', 'titel' => 'Bachelor Betriebswirtschaftslehre', 'organisation' => 'Wirtschaftsuniversität Wien',
            'text' => 'Spezialisierung Marketing-Management. Bachelorarbeit: Personal Branding im Profifußball.'],
        ['zeitraum' => '09/2010 – 06/2018', 'titel' => 'Matura', 'organisation' => 'Privatgymnasium der Herz-Jesu-Missionare',
            'text' => 'Humanistischer Zweig.'],
    ],
    'kenntnisse' => [
        ['gruppe' => 'Daten & Analyse', 'punkte' => 'SQL, Python, R, Power BI'],
        ['gruppe' => 'Systeme & Tools', 'punkte' => 'SAP, MS Office (VBA)'],
        ['gruppe' => 'KI & Automatisierung', 'punkte' => 'Claude, ChatGPT, Gemini, KI-Agenten, Prozessautomatisierung'],
    ],
    'sprachen' => [
        ['sprache' => 'Deutsch', 'niveau' => 'Muttersprache'],
        ['sprache' => 'Englisch', 'niveau' => 'fließend'],
    ],
];
