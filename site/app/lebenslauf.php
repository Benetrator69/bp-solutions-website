<?php

declare(strict_types=1);

/*
 * Lebenslauf der schlichten Version (/lebenslauf/) im CMS.
 * Getestet in lokal/tests/lebenslauf_test.php (ohne DB), lebenslauf_http_test.php, admin_lebenslauf_test.php.
 *
 * Gespeichert als EIN Baustein in content_blocks: Seite „schlicht“, Schlüssel LEBENSLAUF_SCHLUESSEL, content_json =
 * {"version":1,"name":…,"profil":…,"beruf":[…],"ausbildung":[…],"kenntnisse":[…],"sprachen":[…]}.
 * Fehlt er, ist die Datenbank nicht erreichbar oder ist er ungültig: Vorgabe (app/lebenslauf_vorgabe.php, Startstand aus
 * web/src/cv-data.js). Protokolliert wird nur, DASS etwas fehlte – nie Inhalte (personenbezogene Daten).
 * Überschriften, Seitentitel und der Abschnitt „Kontakt“ sind normale Texte (app/texte/lebenslauf.php, Admin „Texte“).
 * Nicht hier: der 3D-Raum (liest web/src/cv-data.js), das PDF (Datei site/lebenslauf.pdf, wird als Datei ausgetauscht) und der alte
 * Baustein der früheren Website (Seite „lebenslauf“, Schlüssel profil/beruf/ausbildung/skills) – er wird weder gelesen
 * noch geschrieben.
 */

require_once __DIR__ . '/texte.php';

const LEBENSLAUF_SCHLUESSEL = 'schlicht.lebenslauf-inhalt';
const LEBENSLAUF_VERSION = 1;
/** Felder außerhalb der Listen → Höchstlänge (beide Pflicht). */
const LEBENSLAUF_KOPF = ['name' => 80, 'profil' => 600];
/**
 * Listen in Seitenreihenfolge. bezeichnung/eintrag/neu/anzeige: Wörter im Admin (anzeige = Feld, das einen Eintrag benennt);
 * hoechstens: Höchstzahl Einträge; felder: Feld → Höchstlänge; pflicht: Felder, die nicht leer sein dürfen.
 */
const LEBENSLAUF_LISTEN = [
    'beruf' => ['bezeichnung' => 'Berufserfahrung', 'eintrag' => 'Eintrag', 'neu' => 'Neuer Eintrag', 'anzeige' => 'titel', 'hoechstens' => 20,
        'felder' => ['zeitraum' => 20, 'titel' => 100, 'organisation' => 120, 'text' => 600], 'pflicht' => ['zeitraum', 'titel']],
    'ausbildung' => ['bezeichnung' => 'Ausbildung', 'eintrag' => 'Eintrag', 'neu' => 'Neuer Eintrag', 'anzeige' => 'titel', 'hoechstens' => 20,
        'felder' => ['zeitraum' => 20, 'titel' => 100, 'organisation' => 120, 'text' => 600], 'pflicht' => ['zeitraum', 'titel']],
    'kenntnisse' => ['bezeichnung' => 'Kenntnisse', 'eintrag' => 'Gruppe', 'neu' => 'Neue Gruppe', 'anzeige' => 'gruppe', 'hoechstens' => 8,
        'felder' => ['gruppe' => 60, 'punkte' => 300], 'pflicht' => ['gruppe', 'punkte']],
    'sprachen' => ['bezeichnung' => 'Sprachen', 'eintrag' => 'Sprache', 'neu' => 'Neue Sprache', 'anzeige' => 'sprache', 'hoechstens' => 10,
        'felder' => ['sprache' => 40, 'niveau' => 60], 'pflicht' => ['sprache', 'niveau']],
];
const LEBENSLAUF_BEGRIFFE = 20;      // höchstens Begriffe je Kenntnis-Gruppe
const LEBENSLAUF_BEGRIFF_MAX = 40;   // Zeichen je Begriff
const LEBENSLAUF_ZEITPUNKT = '(?:0[1-9]|1[0-2])/[0-9]{4}|[0-9]{4}';

function lebenslauf_vorgabe(): array
{
    return require __DIR__ . '/lebenslauf_vorgabe.php';
}

/** Eine Zeile Text: Steuer- und Richtungszeichen raus, jeder Leerraum (auch Zeilenumbrüche) ein Leerzeichen, getrimmt.
 *  Kein Text oder ungültiges UTF-8 → leer. */
function lebenslauf_bereinigen(mixed $wert): string
{
    if (!is_string($wert) || !mb_check_encoding($wert, 'UTF-8')) {
        return '';
    }
    $wert = (string) preg_replace('/[\x00-\x08\x0E-\x1F\x7F\x{202A}-\x{202E}\x{2066}-\x{2069}]/u', '', $wert);
    return trim((string) preg_replace('/[ \t\n\v\f\r]+/', ' ', $wert));
}

/** „01/2024-heute“ → „01/2024 – heute“, „2014 - 2022“ → „2014 – 2022“; null, wenn das Format nicht passt. */
function lebenslauf_zeitraum(string $wert): ?string
{
    if (!preg_match('~^(' . LEBENSLAUF_ZEITPUNKT . ')(?: ?[-–—] ?(' . LEBENSLAUF_ZEITPUNKT . '|heute))?$~ui', $wert, $m)) {
        return null;
    }
    return isset($m[2]) ? $m[1] . ' – ' . mb_strtolower($m[2]) : $m[1];
}

/** Zeitraum für die Seite: Monat/Jahr und Jahr als <time datetime>, alles andere escaped (wie periodParts in cv-data.js). */
function lebenslauf_zeitraum_html(string $zeitraum): string
{
    return implode(' – ', array_map(static function (string $teil): string {
        $teil = trim($teil);
        if (preg_match('~^(\d{2})/(\d{4})$~', $teil, $m)) {
            return '<time datetime="' . $m[2] . '-' . $m[1] . '">' . $teil . '</time>';
        }
        if (preg_match('~^\d{4}$~', $teil)) {
            return '<time datetime="' . $teil . '">' . $teil . '</time>';
        }
        return h($teil);
    }, explode('–', $zeitraum)));
}

/** „SQL, Python ,, R“ → ['SQL', 'Python', 'R'] */
function lebenslauf_begriffe(string $punkte): array
{
    return array_values(array_filter(array_map('trim', explode(',', $punkte)), static fn (string $b): bool => $b !== ''));
}

function lebenslauf_feldfehler(string $wert, int $max, bool $pflicht): ?string
{
    if ($pflicht && $wert === '') {
        return 'Bitte ausfüllen.';
    }
    if (mb_strlen($wert) > $max) {
        return 'Höchstens ' . $max . ' Zeichen.';
    }
    return null;
}

/**
 * Prüft einen Lebenslauf (aus dem Formular oder aus der Datenbank) und bringt ihn in feste Form (nur bekannte Felder,
 * Zeitraum „A – B“, Begriffe „a, b, c“). Gibt [Daten, Fehler] zurück; Fehler-Schlüssel: „name“, „beruf“ (ganze Liste)
 * oder „beruf.0.zeitraum“ (Nummer = Position in der Liste). Leere Fehlerliste = gültig.
 */
function lebenslauf_pruefen(array $roh): array
{
    $daten = ['version' => LEBENSLAUF_VERSION];
    $fehler = [];
    foreach (LEBENSLAUF_KOPF as $feld => $max) {
        $daten[$feld] = lebenslauf_bereinigen($roh[$feld] ?? '');
        if (($meldung = lebenslauf_feldfehler($daten[$feld], $max, true)) !== null) {
            $fehler[$feld] = $meldung;
        }
    }
    foreach (LEBENSLAUF_LISTEN as $liste => $def) {
        $eintraege = is_array($roh[$liste] ?? null) ? array_values($roh[$liste]) : [];
        if ($eintraege === []) {
            $fehler[$liste] = 'Mindestens ein Eintrag ist nötig.';
        } elseif (count($eintraege) > $def['hoechstens']) {
            $fehler[$liste] = 'Höchstens ' . $def['hoechstens'] . ' Einträge.';
        }
        $daten[$liste] = [];
        foreach ($eintraege as $nr => $eintrag) {
            $sauber = [];
            foreach ($def['felder'] as $feld => $max) {
                $wert = lebenslauf_bereinigen(is_array($eintrag) ? ($eintrag[$feld] ?? '') : '');
                $meldung = lebenslauf_feldfehler($wert, $max, in_array($feld, $def['pflicht'], true));
                if ($meldung === null && $feld === 'zeitraum') {
                    $form = lebenslauf_zeitraum($wert);
                    $meldung = $form === null ? 'Zeitraum bitte wie 01/2024 – heute, 02/2023 – 08/2023 oder 2014 – 2022.' : null;
                    $wert = $form ?? $wert;
                }
                if ($meldung === null && $feld === 'punkte') {
                    $begriffe = lebenslauf_begriffe($wert);
                    if ($begriffe === []) {
                        $meldung = 'Bitte ausfüllen.';
                    } elseif (count($begriffe) > LEBENSLAUF_BEGRIFFE) {
                        $meldung = 'Höchstens ' . LEBENSLAUF_BEGRIFFE . ' Begriffe.';
                    } elseif (max(array_map('mb_strlen', $begriffe)) > LEBENSLAUF_BEGRIFF_MAX) {
                        $meldung = 'Jeder Begriff höchstens ' . LEBENSLAUF_BEGRIFF_MAX . ' Zeichen.';
                    } else {
                        $wert = implode(', ', $begriffe);
                    }
                }
                if ($meldung !== null) {
                    $fehler["$liste.$nr.$feld"] = $meldung;
                }
                $sauber[$feld] = $wert;
            }
            $daten[$liste][] = $sauber;
        }
    }
    return [$daten, $fehler];
}

/** Gespeicherten Stand (oder null) übersetzen: [Daten, Stand]; Stand „vorgabe“, „eigen“ oder „ungueltig“ (dann Vorgabe). */
function lebenslauf_aus_stand(?array $roh): array
{
    if ($roh === null) {
        return [lebenslauf_vorgabe(), 'vorgabe'];
    }
    if (($roh['version'] ?? null) === LEBENSLAUF_VERSION) {
        [$daten, $fehler] = lebenslauf_pruefen($roh);
        if ($fehler === []) {
            return [$daten, 'eigen'];
        }
    }
    error_log('Lebenslauf: gespeicherter Stand ungültig oder unbekannte Version, Vorgabe angezeigt');   // ohne Inhalte
    return [lebenslauf_vorgabe(), 'ungueltig'];
}

/** Gespeicherter Stand als Array; null, wenn keiner da ist, die Datenbank nicht erreichbar ist oder das JSON kaputt ist. */
function lebenslauf_aus_db(): ?array
{
    try {
        $id = texte_seiten_id();
        if ($id === null) {
            return null;
        }
        $zeile = db_fetch_one('SELECT content_json FROM content_blocks WHERE page_id = :p AND block_key = :k LIMIT 1', ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL]);
    } catch (Throwable) {
        error_log('Lebenslauf: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
        return null;
    }
    if ($zeile === null) {
        return null;
    }
    $daten = json_decode((string) $zeile['content_json'], true);
    if (!is_array($daten)) {
        error_log('Lebenslauf: gespeicherter Stand ist kein gültiges JSON, Vorgabe angezeigt');
        return null;
    }
    return $daten;
}

function lebenslauf_laden(): array
{
    return lebenslauf_aus_stand(lebenslauf_aus_db())[0];
}

/** Speichert einen geprüften Lebenslauf. Gleicht er der Vorgabe, wird nichts gespeichert (spätere Vorgaben greifen dann). */
function lebenslauf_speichern(array $roh): void
{
    [$daten, $fehler] = lebenslauf_pruefen($roh);
    if ($fehler !== []) {
        throw new InvalidArgumentException('Lebenslauf ungültig');
    }
    if ($daten === lebenslauf_vorgabe()) {
        lebenslauf_zuruecksetzen();
        return;
    }
    $id = texte_seiten_id();
    if ($id === null) {
        throw new RuntimeException('Seite schlicht fehlt');
    }
    db_execute(
        'INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, "json", :j, 0)
         ON DUPLICATE KEY UPDATE type = "json", content_json = VALUES(content_json)',
        ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL, 'j' => json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)]
    );
}

function lebenslauf_zuruecksetzen(): void
{
    $id = texte_seiten_id();
    if ($id === null) {
        throw new RuntimeException('Seite schlicht fehlt');
    }
    db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => LEBENSLAUF_SCHLUESSEL]);
}

/** Knopf im Admin: „hoch:beruf:2“ → ['art' => 'hoch', 'liste' => 'beruf', 'nr' => 2]; „speichern“ und alles Unbekannte → null. */
function lebenslauf_aktion_lesen(mixed $wert): ?array
{
    if (!is_string($wert) || !preg_match('/^(hoch|runter|entfernen):([a-z]+):(\d{1,3})$/', $wert, $m) || !array_key_exists($m[2], LEBENSLAUF_LISTEN)) {
        return null;
    }
    return ['art' => $m[1], 'liste' => $m[2], 'nr' => (int) $m[3]];
}

function lebenslauf_eintrag_lesen(mixed $eintrag, array $felder): array
{
    $raus = [];
    foreach (array_keys($felder) as $feld) {
        $raus[$feld] = lebenslauf_bereinigen(is_array($eintrag) ? ($eintrag[$feld] ?? '') : '');
    }
    return $raus;
}

/**
 * Formular des Admin-Bereichs → Rohdaten für lebenslauf_pruefen(). Wendet den gedrückten Knopf an ($post['aktion']:
 * „hoch|runter|entfernen:<liste>:<nr>“, Nummer = Position im Formular; „speichern“ ändert nichts an der Reihenfolge),
 * lässt ganz leere Einträge weg und setzt einen ausgefüllten „Neuer Eintrag“ ($post['neu'][<liste>]) an den Anfang.
 */
function lebenslauf_aus_formular(array $post): array
{
    $roh = [];
    foreach (array_keys(LEBENSLAUF_KOPF) as $feld) {
        $roh[$feld] = lebenslauf_bereinigen($post[$feld] ?? '');
    }
    $aktion = lebenslauf_aktion_lesen($post['aktion'] ?? '');
    $neu = is_array($post['neu'] ?? null) ? $post['neu'] : [];
    foreach (LEBENSLAUF_LISTEN as $liste => $def) {
        $eintraege = [];
        foreach (is_array($post[$liste] ?? null) ? $post[$liste] : [] as $eintrag) {
            $eintraege[] = lebenslauf_eintrag_lesen($eintrag, $def['felder']);
        }
        if ($aktion !== null && $aktion['liste'] === $liste && isset($eintraege[$aktion['nr']])) {
            $nr = $aktion['nr'];
            $ziel = $aktion['art'] === 'hoch' ? $nr - 1 : $nr + 1;
            if ($aktion['art'] === 'entfernen') {
                array_splice($eintraege, $nr, 1);
            } elseif (isset($eintraege[$ziel])) {
                [$eintraege[$nr], $eintraege[$ziel]] = [$eintraege[$ziel], $eintraege[$nr]];
            }
        }
        array_unshift($eintraege, lebenslauf_eintrag_lesen($neu[$liste] ?? [], $def['felder']));
        $roh[$liste] = array_values(array_filter($eintraege, static fn (array $e): bool => implode('', $e) !== ''));
    }
    return $roh;
}
