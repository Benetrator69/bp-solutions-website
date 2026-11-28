<?php

declare(strict_types=1);

/*
 * Projekte der schlichten Version: feste Angaben je App (Bilddateien, Bildgrößen, Demo-Adresse) und die Projektkarten.
 * Name, Kurzbeschreibung, Jahr, Kategorie und Reihenfolge kommen aus der Tabelle projects (Admin „Projekte“); ist die
 * Datenbank nicht erreichbar, gelten die Rückfallwerte unten (Stand 24.11.2026, gleich wie die Live-Daten).
 * Alle übrigen Texte der Projektseiten: app/texte/projekt-<slug>.php (Admin „Texte“).
 * Ersetzt assets/projekte-daten.js und lokal/projektseiten.mjs. Getestet in lokal/tests/projekte_test.php.
 */

const PROJEKT_SLUGS = ['marie', 'fitwake', 'stundenaufzeichnung', 'lernapp'];

function projekte_fest(): array
{
    return [
        'marie' => [
            'titel' => 'Marie', 'jahr' => 2026, 'sort_order' => 10, 'demo' => '/demos/marie/',
            'summary' => 'Buchhaltung für die österreichische Einnahmen-Ausgaben-Rechnung, mit kontrollierter Übergabe an die Steuerberatung.',
            'bilder' => [
                ['src' => '/assets/bilder/projekte/marie-breit.webp', 'breite' => 1280, 'hoehe' => 800],
                ['src' => '/assets/bilder/projekte/marie-handy.webp', 'breite' => 600, 'hoehe' => 1298],
            ],
        ],
        'fitwake' => [
            'titel' => 'FitWake', 'jahr' => 2026, 'sort_order' => 20, 'demo' => null,
            'summary' => 'iPhone-App, die Training, Routinen und Tagesstart verbindet.',
            'bilder' => [
                ['src' => '/assets/bilder/projekte/fitwake-dashboard.webp', 'breite' => 600, 'hoehe' => 1304],
                ['src' => '/assets/bilder/projekte/fitwake-bewegung.webp', 'breite' => 600, 'hoehe' => 1304],
                ['src' => '/assets/bilder/projekte/fitwake-wecker.webp', 'breite' => 600, 'hoehe' => 1304],
            ],
        ],
        'stundenaufzeichnung' => [
            'titel' => 'Stundenaufzeichnung', 'jahr' => 2026, 'sort_order' => 30, 'demo' => '/demos/stundenaufzeichnung/',
            'summary' => 'Zeiterfassung nach Kunden, Projekten und Leistungen, mit Auswertung und Export als Excel oder PDF.',
            'bilder' => [
                ['src' => '/assets/bilder/projekte/stundenaufzeichnung-breit.webp', 'breite' => 1280, 'hoehe' => 800],
                ['src' => '/assets/bilder/projekte/stundenaufzeichnung-handy.webp', 'breite' => 600, 'hoehe' => 1298],
            ],
        ],
        'lernapp' => [
            'titel' => 'LernApp', 'jahr' => 2026, 'sort_order' => 40, 'demo' => '/demos/lernapp/',
            'summary' => 'Lernplattform, in der KI-Agenten Inhalte und Tests erstellen und ein Mensch sie vor der Freigabe prüft.',
            'bilder' => [
                ['src' => '/assets/bilder/projekte/lernapp-breit.webp', 'breite' => 1280, 'hoehe' => 800],
                ['src' => '/assets/bilder/projekte/lernapp-handy.webp', 'breite' => 600, 'hoehe' => 1298],
            ],
        ],
    ];
}

/** Erster Satz eines Textes (Satzende . ! ? gefolgt von Leerraum), wie bisher ersterSatz() in assets/schlicht-daten.js. */
function erster_satz(string $text): string
{
    $saetze = preg_split('/(?<=[.!?])\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);
    return is_array($saetze) ? ($saetze[0] ?? '') : '';
}

/** Merkmale aus einem Textfeld „iOS, Web, …“: getrimmt, leere Einträge entfernt. */
function projekt_merkmale(string $text): array
{
    return array_values(array_filter(array_map('trim', explode(',', $text)), static fn (string $m): bool => $m !== ''));
}

/** Rückfallzeilen im Format der Tabelle projects (nur die vier Apps, alle aktiv). */
function projekt_zeilen_vorgabe(): array
{
    $zeilen = [];
    foreach (projekte_fest() as $slug => $p) {
        $zeilen[] = ['id' => count($zeilen) + 1, 'slug' => $slug, 'title' => $p['titel'], 'summary' => $p['summary'],
            'category' => 'Aktiv', 'year' => $p['jahr'], 'sort_order' => $p['sort_order']];
    }
    return $zeilen;
}

/** Veröffentlichte Projekte aus der Datenbank; bei Datenbankfehler die Rückfallzeilen. */
function projekt_zeilen(): array
{
    try {
        return db_fetch_all('SELECT id, slug, title, summary, category, year, sort_order FROM projects WHERE status = "published" ORDER BY sort_order, id');
    } catch (Throwable) {
        error_log('Projekte: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
        return projekt_zeilen_vorgabe();
    }
}

/**
 * Karten für /start/ und /projekte/: nur Kategorie „aktiv“, gültiger Kurzname, Titel vorhanden; sortiert nach
 * sort_order, id; Text = erster Satz der Kurzbeschreibung; Status aus $status (Kurzname → Text), sonst leer.
 */
function projekt_karten(array $zeilen, array $status): array
{
    $gueltig = array_values(array_filter($zeilen, static fn (array $z): bool =>
        strtolower((string) ($z['category'] ?? '')) === 'aktiv'
        && preg_match('/^[a-z0-9-]+$/', (string) ($z['slug'] ?? '')) === 1
        && (string) ($z['title'] ?? '') !== ''));
    usort($gueltig, static fn (array $a, array $b): int =>
        [(int) ($a['sort_order'] ?? 0), (int) ($a['id'] ?? 0)] <=> [(int) ($b['sort_order'] ?? 0), (int) ($b['id'] ?? 0)]);
    return array_map(static fn (array $z): array => [
        'slug' => (string) $z['slug'],
        'titel' => (string) $z['title'],
        'satz' => erster_satz((string) ($z['summary'] ?? '')),
        'status' => (string) ($status[$z['slug']] ?? ''),
        'href' => '/projekte/' . $z['slug'] . '/',
    ], $gueltig);
}

/** Karten als <li>-Liste, eingerückt wie im HTML bis 24.11.2026. $ebene 2 oder 3 (Überschrift), $weiter = Hinweis unten. */
function projekt_karten_html(array $karten, int $ebene, string $weiter = ''): string
{
    $h = $ebene === 2 ? 'h2' : 'h3';
    $teile = [];
    foreach ($karten as $k) {
        $teile[] = "        <li>\n          <article class=\"karte\">\n"
            . "            <$h><a href=\"" . h($k['href']) . '">' . h($k['titel']) . "</a></$h>\n"
            . ($k['status'] !== '' ? '            <p class="status">' . h($k['status']) . "</p>\n" : '')
            . '            <p>' . h($k['satz']) . "</p>\n"
            . ($weiter !== '' ? '            <p class="weiter" aria-hidden="true">' . h($weiter) . "</p>\n" : '')
            . "          </article>\n        </li>";
    }
    return implode("\n", $teile);
}

/** Überschrift, Satz darunter und Jahr einer Projektseite aus den Zeilen der Tabelle; fehlt die Zeile: Rückfallwerte. */
function projekt_kopf(string $slug, array $zeilen): array
{
    $fest = projekte_fest()[$slug];
    foreach ($zeilen as $z) {
        if (($z['slug'] ?? null) === $slug && trim((string) ($z['title'] ?? '')) !== '') {
            $satz = trim((string) ($z['summary'] ?? ''));
            $jahr = (int) ($z['year'] ?? 0);
            return ['titel' => (string) $z['title'], 'satz' => $satz !== '' ? $satz : $fest['summary'], 'jahr' => (string) ($jahr > 0 ? $jahr : $fest['jahr'])];
        }
    }
    return ['titel' => $fest['titel'], 'satz' => $fest['summary'], 'jahr' => (string) $fest['jahr']];
}


/** Status je App aus den Vorgaben der Projektseiten (ohne Datenbank; für Tests und als Rückfall). */
function projekt_status_vorgabe(): array
{
    $status = [];
    foreach (PROJEKT_SLUGS as $slug) {
        $status[$slug] = texte_liste('projekt-' . $slug)['felder']['status']['vorgabe'];
    }
    return $status;
}

/** Status je App aus den Texten der Projektseiten (Admin „Texte“), sonst Vorgabe. */
function projekt_status_laden(): array
{
    $status = [];
    foreach (PROJEKT_SLUGS as $slug) {
        $status[$slug] = texte_laden('projekt-' . $slug)['status'];
    }
    return $status;
}

/** Karten für /start/ und /projekte/; gibt die Tabelle keine gültige Karte her, die Rückfallkarten (Seite nie leer). */
function projekt_karten_laden(): array
{
    $status = projekt_status_laden();
    $karten = projekt_karten(projekt_zeilen(), $status);
    return $karten !== [] ? $karten : projekt_karten(projekt_zeilen_vorgabe(), $status);
}
