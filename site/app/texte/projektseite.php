<?php

declare(strict_types=1);

// Gemeinsame Texte aller vier Projektseiten (/projekte/<app>/). Vorgaben = Stand 24.11.2026 (fixtures/projekt-*-vorher.html).
// Nicht hier: Pfadnavigation „Projekte / …“ und die Begriffe „Art“, „Status“, „Seit“ (Beschriftungen, bleiben im Code).
return [
    'titel' => 'Gemeinsame Texte',
    'pfad' => '/projekte/marie/',
    'hinweis' => 'Diese Überschriften und Knöpfe gelten für alle vier Projektseiten.',
    'felder' => [
        'titel_worum' => texte_feld('Überschriften', 'Überschrift „Worum es geht“', 'Worum es geht', 60),
        'titel_kann' => texte_feld('Überschriften', 'Überschrift „Was die App kann“', 'Was die App kann', 60),
        'titel_entstanden' => texte_feld('Überschriften', 'Überschrift „Wie sie entstanden ist“', 'Wie sie entstanden ist', 60),
        'titel_stand' => texte_feld('Überschriften', 'Überschrift „Stand“', 'Stand', 60),
        'titel_demo' => texte_feld('Überschriften', 'Überschrift im Demo-Kasten', 'Demo', 60),
        'titel_bilder' => texte_feld('Überschriften', 'Überschrift „Bilder“', 'Bilder', 60),
        'knopf_demo' => texte_feld('Knöpfe und Links', 'Knopf im Demo-Kasten', 'Demo öffnen', 40),
        'link_alle' => texte_feld('Knöpfe und Links', 'Link am Seitenende', 'Alle Projekte', 40),
    ],
];
