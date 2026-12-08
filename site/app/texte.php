<?php

declare(strict_types=1);

/*
 * Texte der schlichten Version im CMS.
 * Je Seite eine Textliste in app/texte/<seite>.php: einzige Quelle für Schlüssel, Bezeichnung, Vorgabe, Höchstlänge, Art (kurz = reiner Text; formatiert = Rechtstexte, app/recht.php).
 * Gespeichert in content_blocks (Seite „schlicht“), Schlüssel „schlicht.<seite>.<feld>“; fehlt ein Wert oder die
 * Datenbank, gilt die Vorgabe. Getestet in lokal/tests/texte_test.php (ohne DB) und texte_db_test.php (mit DB).
 */

const TEXTE_SEITEN = ['start', 'projekte', 'arbeitsweise', 'lebenslauf', 'leseliste', 'kontakt', 'blog', 'nicht-gefunden', 'projektseite', 'projekt-marie', 'projekt-fitwake', 'projekt-stundenaufzeichnung', 'projekt-lernapp', 'impressum', 'datenschutz'];

require_once __DIR__ . '/recht.php';

function texte_liste(string $seite): array
{
    if (!in_array($seite, TEXTE_SEITEN, true)) {
        throw new InvalidArgumentException('Unbekannte Textseite');
    }
    return require __DIR__ . '/texte/' . $seite . '.php';
}

/** Seitenauswahl im Admin: übrige Seiten, Projektseiten (gemeinsame Texte und je App), Rechtliches (Impressum, Datenschutz). */
function texte_gruppen(): array
{
    $projekt = array_values(array_filter(TEXTE_SEITEN, static fn (string $s): bool => $s === 'projektseite' || str_starts_with($s, 'projekt-')));
    $recht = array_values(array_intersect(TEXTE_SEITEN, array_keys(RECHT_ABSCHNITTE)));
    return ['Seiten' => array_values(array_diff(TEXTE_SEITEN, $projekt, $recht)), 'Projektseiten' => $projekt, 'Rechtliches' => $recht];
}

/** Ein Feld einer Textliste (Art „kurz“: reiner Text, bei der Ausgabe escaped). */
function texte_feld(string $bereich, string $label, string $vorgabe, int $max, string $hinweis = ''): array
{
    return ['bereich' => $bereich, 'label' => $label, 'vorgabe' => $vorgabe, 'max' => $max, 'art' => 'kurz']
        + ($hinweis !== '' ? ['hinweis' => $hinweis] : []);
}

/** Ein Feld der Art „formatiert“ (nur Rechtstexte): Ausgabe über recht_markdown() in app/recht.php. */
function texte_formatiert(string $bereich, string $label, string $vorgabe, int $max, string $hinweis = ''): array
{
    return array_replace(texte_feld($bereich, $label, $vorgabe, $max, $hinweis), ['art' => 'formatiert']);
}

function texte_schluessel(string $seite, string $feld): string
{
    return 'schlicht.' . $seite . '.' . $feld;
}

function texte_mischen(array $felder, array $gespeichert): array
{
    $werte = [];
    foreach ($felder as $feld => $def) {
        $wert = $gespeichert[$feld] ?? null;
        $werte[$feld] = is_string($wert) && trim($wert) !== '' ? $wert : $def['vorgabe'];
    }
    return $werte;
}

function texte_bereinigen(string $wert): string
{
    $wert = str_replace(["\r\n", "\r"], "\n", $wert);
    $wert = (string) preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $wert);
    return trim($wert);
}

function texte_pruefen(array $felder, array $eingabe): array
{
    $werte = [];
    $fehler = [];
    foreach ($felder as $feld => $def) {
        $wert = texte_bereinigen(is_string($eingabe[$feld] ?? null) ? $eingabe[$feld] : '');
        if (mb_strlen($wert) > $def['max']) {
            $fehler[$feld] = 'Höchstens ' . $def['max'] . ' Zeichen.';
        } elseif (($def['art'] ?? 'kurz') === 'formatiert' && ($meldung = recht_fehler($wert)) !== null) {
            $fehler[$feld] = $meldung;
        }
        $werte[$feld] = $wert;
    }
    return [$werte, $fehler];
}

function texte_seiten_id(): ?int
{
    $zeile = db_fetch_one('SELECT id FROM pages WHERE slug = :slug LIMIT 1', ['slug' => 'schlicht']);
    return $zeile === null ? null : (int) $zeile['id'];
}

function texte_aus_db(string $seite): array
{
    try {
        $id = texte_seiten_id();
        if ($id === null) {
            return [];
        }
        $praefix = texte_schluessel($seite, '');
        $zeilen = db_fetch_all(
            'SELECT block_key, content_json FROM content_blocks WHERE page_id = :p AND block_key LIKE :k',
            ['p' => $id, 'k' => $praefix . '%']
        );
    } catch (Throwable) {
        error_log('Texte: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
        return [];
    }
    $werte = [];
    foreach ($zeilen as $zeile) {
        $text = decode_json_array($zeile['content_json'])['text'] ?? null;
        if (is_string($text)) {
            $werte[substr($zeile['block_key'], strlen($praefix))] = $text;
        }
    }
    return $werte;
}

function texte_laden(string $seite): array
{
    return texte_mischen(texte_liste($seite)['felder'], texte_aus_db($seite));
}

function texte_speichern(string $seite, array $werte): void
{
    $id = texte_seiten_id();
    if ($id === null) {
        throw new RuntimeException('Seite schlicht fehlt');
    }
    foreach (texte_liste($seite)['felder'] as $feld => $def) {
        if (!array_key_exists($feld, $werte)) {
            continue;
        }
        $schluessel = texte_schluessel($seite, $feld);
        $wert = (string) $werte[$feld];
        if ($wert === '') {
            db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => $schluessel]);
            continue;
        }
        db_execute(
            'INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, "text", :j, 0)
             ON DUPLICATE KEY UPDATE type = "text", content_json = VALUES(content_json)',
            ['p' => $id, 'k' => $schluessel, 'j' => json_encode(['text' => $wert], JSON_UNESCAPED_UNICODE)]
        );
    }
}

function texte_zuruecksetzen(string $seite, string $feld): void
{
    $id = texte_seiten_id();
    if ($id === null || !array_key_exists($feld, texte_liste($seite)['felder'])) {
        return;
    }
    db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => texte_schluessel($seite, $feld)]);
}
