<?php

declare(strict_types=1);

// Textliste der Seite /impressum/. Vorgaben = Stand 23.11.2026, Zeichen für Zeichen wie site/lokal/tests/fixtures/impressum-vorher.html
// (abgesichert durch lokal/tests/recht_seite_test.php). Abschnitte und Reihenfolge: RECHT_ABSCHNITTE in app/recht.php.
require_once __DIR__ . '/_recht.php';

return [
    'titel' => 'Impressum',
    'pfad' => '/impressum/',
    'hinweis' => 'Rechtstext: Änderungen bitte nur nach fachlicher Prüfung. Die Abschnitte und ihre Reihenfolge sind fest.',
    'felder' => texte_recht('impressum', [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Impressum · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Impressum von BP Solutions · Benedikt Pirker.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Impressum', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Zeile unter der Überschrift', 'Angaben gemäß § 5 ECG und § 25 MedienG', 200),
        'stand' => texte_feld('Seitenkopf', 'Stand', 'Stand: 01.12.2026', 60, 'Bei jeder inhaltlichen Änderung das Datum anpassen.'),
    ], [
        'anbieter' => [
            'titel' => 'Diensteanbieter und Medieninhaber',
            'text' => <<<'MD'
> **Benedikt Raphael Pirker**, Einzelunternehmer
> Reitberg 206b
> 5301 Eugendorf
> Österreich

Standort der Gewerbeberechtigung: Reitberg 206b, 5301 Eugendorf

Nicht im Firmenbuch eingetragen.
MD,
        ],
        'kontakt' => [
            'titel' => 'Kontakt',
            'text' => <<<'MD'
E-Mail: [office@bp-solutions.at](mailto:office@bp-solutions.at)
Telefon: [+43 664 9227961](tel:+436649227961)
MD,
        ],
        'gewerbe' => [
            'titel' => 'Unternehmensgegenstand und Gewerbeberechtigung',
            'text' => <<<'MD'
Unternehmensgegenstand: Dienstleistungen in der automatischen Datenverarbeitung und Informationstechnik

Gewerbewortlaut: Dienstleistungen in der automatischen Datenverarbeitung und Informationstechnik

GISA-Zahl: 40092027

Zuständige Gewerbebehörde: Bezirkshauptmannschaft Salzburg-Umgebung

Kammer: Wirtschaftskammer Salzburg, Fachgruppe Unternehmensberatung, Buchhaltung und Informationstechnologie

Berufsbezeichnung: Dienstleistungen in der automatischen Datenverarbeitung und Informationstechnik (verliehen in Österreich)

Anwendbare Rechtsvorschrift: Gewerbeordnung 1994, abrufbar im Rechtsinformationssystem des Bundes unter [www.ris.bka.gv.at](https://www.ris.bka.gv.at)
MD,
        ],
        'umsatzsteuer' => [
            'titel' => 'Umsatzsteuer',
            'text' => 'Der Diensteanbieter ist Kleinunternehmer im Sinn der Umsatzsteuer; es wird keine Umsatzsteuer ausgewiesen. Eine UID-Nummer besteht nicht.',
        ],
        'offenlegung' => [
            'titel' => 'Offenlegung nach § 25 Mediengesetz',
            'text' => <<<'MD'
Medieninhaber: Benedikt Raphael Pirker, Einzelunternehmer. Sitz: Eugendorf, Österreich. Unternehmensgegenstand: siehe oben.

Grundlegende Richtung: Diese Website dient der Darstellung des Unternehmens, seiner Projekte und Arbeitsweise sowie Beiträgen zu Daten und KI.
MD,
        ],
        'marie' => [
            'titel' => 'Hinweis zur App Marie',
            'text' => 'Für die App Marie gilt das eigene Impressum unter [https://marie.bp-solutions.at/impressum](https://marie.bp-solutions.at/impressum).',
        ],
        'haftung' => [
            'titel' => 'Haftungsausschluss',
            'text' => <<<'MD'
Die Inhalte dieser Website wurden mit größtmöglicher Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte können wir jedoch keine Gewähr übernehmen.

Als Diensteanbieter sind wir gemäß § 7 Abs.1 ECG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 ECG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen.
MD,
        ],
        'urheberrecht' => [
            'titel' => 'Urheberrecht',
            'text' => 'Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem österreichischen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers.',
        ],
        'bildnachweis' => [
            'titel' => 'Bildnachweis',
            'text' => <<<'MD'
Die gemalten Ausblicke im 3D-Raum sind eigene Entwürfe von Benedikt Pirker.
MD,
        ],
    ], false),
];
