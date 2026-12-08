<?php

declare(strict_types=1);

/*
 * Leseliste (/leseliste/, Raum bei der Leselampe) im CMS
 * Getestet in lokal/tests/leseliste_test.php (ohne DB), leseliste_http_test.php, admin_leseliste_test.php.
 *
 * Eine Empfehlungsliste für Besucher (kein Lesestatus): Bücher UND Artikel. Gespeichert als EIN Baustein in content_blocks:
 * Seite „schlicht“, Schlüssel LESELISTE_SCHLUESSEL, content_json =
 * {"version":1,"eintraege":[{"typ":"buch|artikel","titel":…,"autor":…,"grund":…,"grund_en":…,"link":…}, …]}.
 * Die Reihenfolge im Baustein ist immer nach Typ gruppiert (Reihenfolge von LESELISTE_TYPEN: erst Bücher, dann Artikel),
 * innerhalb des Typs die vom Admin gesetzte. Fehlt der Baustein, ist die Datenbank nicht erreichbar oder der Baustein
 * ungültig: keine Einträge (Seite und Raum zeigen „Die Leseliste folgt.“). Protokolliert wird nur, DASS etwas fehlte – nie Inhalte.
 * „autor“ ist bei Artikeln die Quelle. „link“: nur https, bei Artikeln Pflicht, bei Büchern optional (leseliste_link_fehler()).
 * grund_en (englischer Satz) wird gespeichert, aber noch nirgends ausgegeben (englische Version später).
 * Nicht hier: Überschriften, Seitentitel und der Leertext der Seite (normale Texte, app/texte/leseliste.php).
 */

require_once __DIR__ . '/lebenslauf.php';   // lebenslauf_bereinigen(), lebenslauf_feldfehler(); lädt auch texte.php (texte_seiten_id)

const LESELISTE_SCHLUESSEL = 'schlicht.leseliste-inhalt';
const LESELISTE_VERSION = 1;
const LESELISTE_HOECHSTENS = 30;
/** Textfeld → Höchstlänge in Zeichen (Feldfolge im Baustein: typ, dann diese Felder). */
const LESELISTE_FELDER = ['titel' => 80, 'autor' => 60, 'grund' => 160, 'grund_en' => 160, 'link' => 300];
/** Felder, die nicht leer sein dürfen (grund_en darf leer bleiben; der Link ist nur bei Artikeln Pflicht). */
const LESELISTE_PFLICHT = ['titel', 'autor', 'grund'];
/** Typ → Bezeichnung; die Reihenfolge ist die Reihenfolge der Gruppen auf Seite und im Raum (web/src/reading-list.js, Test prüft Gleichheit). */
const LESELISTE_TYPEN = ['buch' => 'Buch', 'artikel' => 'Artikel'];
const LESELISTE_LINK_MELDUNG = 'Bitte einen gültigen Link mit https:// eingeben (ohne Leerzeichen und Sonderzeichen).';

/** Eintrag aus Formular oder Datenbank in feste Form (nur bekannte Felder; Textfelder bereinigt, Link nur getrimmt, Typ als Text). */
function leseliste_eintrag_lesen(mixed $eintrag): array
{
    $feld = static fn (string $name): mixed => is_array($eintrag) ? ($eintrag[$name] ?? '') : '';
    $raus = ['typ' => is_string($feld('typ')) ? $feld('typ') : ''];
    foreach (array_keys(LESELISTE_FELDER) as $name) {
        // Der Link wird nicht „bereinigt“: Leer-, Steuer- und Richtungszeichen darin machen ihn ungültig, statt unbemerkt zu verschwinden.
        $raus[$name] = $name === 'link' ? (is_string($feld($name)) && mb_check_encoding($feld($name), 'UTF-8') ? trim($feld($name)) : '') : lebenslauf_bereinigen($feld($name));
    }
    return $raus;
}

/**
 * Link prüfen: leer ist nur erlaubt, wenn er nicht Pflicht ist. Sonst nur druckbares ASCII ohne Anführungszeichen, spitze und
 * geschweifte Klammern, Backslash, Akzent, nur „https://“, gültige URL (filter_var + parse_url), Host aus Namensteilen mit Punkt,
 * keine Benutzer- oder Passwortangabe, höchstens 300 Zeichen. Sonderzeichen im Pfad müssen mit % kodiert sein.
 */
function leseliste_link_fehler(string $link, bool $pflicht): ?string
{
    if ($link === '') {
        return $pflicht ? 'Bitte ausfüllen.' : null;
    }
    if (mb_strlen($link) > LESELISTE_FELDER['link']) {
        return 'Höchstens ' . LESELISTE_FELDER['link'] . ' Zeichen.';
    }
    if (preg_match('/[^\x21-\x7E]|["\'<>\\\\`^{|}]/', $link) === 1 || !str_starts_with($link, 'https://') || filter_var($link, FILTER_VALIDATE_URL) === false) {
        return LESELISTE_LINK_MELDUNG;
    }
    $teile = parse_url($link);
    $host = is_array($teile) ? ($teile['host'] ?? '') : '';
    if (!is_array($teile) || ($teile['scheme'] ?? '') !== 'https' || isset($teile['user']) || isset($teile['pass'])
        || preg_match('/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i', $host) !== 1
        || preg_match('/\.(\d+|0x[0-9a-f]+)$/i', $host) === 1                       // IP-Adressen und Zahl-Hosts: kein öffentlicher Name
        || (isset($teile['port']) && ($teile['port'] < 1 || $teile['port'] > 65535))) {
        return LESELISTE_LINK_MELDUNG;
    }
    return null;
}

/**
 * Prüft eine Leseliste (aus dem Formular oder aus der Datenbank) und bringt sie in feste Form: bereinigt, nach Typ
 * gruppiert (stabil). Gibt [Daten, Fehler] zurück; Fehler-Schlüssel: „eintraege“ (ganze Liste) oder „eintraege.0.titel“
 * (Nummer = Position in $roh['eintraege']). Leere Fehlerliste = gültig. Eine leere Liste ist gültig.
 */
function leseliste_pruefen(array $roh): array
{
    $eintraege = is_array($roh['eintraege'] ?? null) ? array_values($roh['eintraege']) : [];
    $fehler = [];
    if (count($eintraege) > LESELISTE_HOECHSTENS) {
        $fehler['eintraege'] = 'Höchstens ' . LESELISTE_HOECHSTENS . ' Einträge.';
    }
    $sauber = [];
    foreach ($eintraege as $nr => $eintrag) {
        $zeile = leseliste_eintrag_lesen($eintrag);
        foreach (LESELISTE_FELDER as $feld => $max) {
            $meldung = $feld === 'link'
                ? leseliste_link_fehler($zeile['link'], $zeile['typ'] === 'artikel')
                : lebenslauf_feldfehler($zeile[$feld], $max, in_array($feld, LESELISTE_PFLICHT, true));
            if ($meldung !== null) {
                $fehler["eintraege.$nr.$feld"] = $meldung;
            }
        }
        if (!array_key_exists($zeile['typ'], LESELISTE_TYPEN)) {
            $fehler["eintraege.$nr.typ"] = 'Bitte Buch oder Artikel wählen.';
        }
        $sauber[] = $zeile;
    }
    $rang = array_flip(array_keys(LESELISTE_TYPEN));
    usort($sauber, static fn (array $a, array $b): int => ($rang[$a['typ']] ?? 99) <=> ($rang[$b['typ']] ?? 99));   // stabil seit PHP 8.0
    return [['version' => LESELISTE_VERSION, 'eintraege' => $sauber], $fehler];
}

/** Gespeicherten Stand (oder null) übersetzen: [Einträge, Stand]; Stand „leer“, „eigen“ oder „ungueltig“ (dann keine Einträge). */
function leseliste_aus_stand(?array $roh): array
{
    if ($roh === null) {
        return [[], 'leer'];
    }
    if (($roh['version'] ?? null) === LESELISTE_VERSION) {
        [$daten, $fehler] = leseliste_pruefen($roh);
        if ($fehler === []) {
            return [$daten['eintraege'], $daten['eintraege'] === [] ? 'leer' : 'eigen'];
        }
    }
    error_log('Leseliste: gespeicherter Stand ungültig oder unbekannte Version, keine Einträge angezeigt');   // ohne Inhalte
    return [[], 'ungueltig'];
}

/** Gespeicherter Stand als Array; null, wenn keiner da ist, die Datenbank nicht erreichbar ist oder das JSON kaputt ist. */
function leseliste_aus_db(): ?array
{
    try {
        $id = texte_seiten_id();
        if ($id === null) {
            return null;
        }
        $zeile = db_fetch_one('SELECT content_json FROM content_blocks WHERE page_id = :p AND block_key = :k LIMIT 1', ['p' => $id, 'k' => LESELISTE_SCHLUESSEL]);
    } catch (Throwable) {
        error_log('Leseliste: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
        return null;
    }
    if ($zeile === null) {
        return null;
    }
    $daten = json_decode((string) $zeile['content_json'], true);
    if (!is_array($daten)) {
        error_log('Leseliste: gespeicherter Stand ist kein gültiges JSON, keine Einträge angezeigt');
        return null;
    }
    return $daten;
}

/** Die geprüften Einträge für Seite und Endpunkt; [] ohne Baustein, ohne Datenbank oder bei ungültigem Stand. */
function leseliste_laden(): array
{
    return leseliste_aus_stand(leseliste_aus_db())[0];
}

/** Nur die veröffentlichten Felder (der englische Satz bleibt vorerst unveröffentlicht); link ist bei Einträgen ohne Link ''. */
function leseliste_oeffentlich(array $eintraege): array
{
    return array_map(static fn (array $e): array => ['typ' => $e['typ'], 'titel' => $e['titel'], 'autor' => $e['autor'], 'grund' => $e['grund'], 'link' => $e['link']], $eintraege);
}

/** Speichert eine geprüfte Leseliste. Eine leere Liste löscht den Baustein. */
function leseliste_speichern(array $roh): void
{
    [$daten, $fehler] = leseliste_pruefen($roh);
    if ($fehler !== []) {
        throw new InvalidArgumentException('Leseliste ungültig');
    }
    $id = texte_seiten_id();
    if ($id === null) {
        throw new RuntimeException('Seite schlicht fehlt');
    }
    if ($daten['eintraege'] === []) {
        db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $id, 'k' => LESELISTE_SCHLUESSEL]);
        return;
    }
    db_execute(
        'INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, "json", :j, 0)
         ON DUPLICATE KEY UPDATE type = "json", content_json = VALUES(content_json)',
        ['p' => $id, 'k' => LESELISTE_SCHLUESSEL, 'j' => json_encode($daten, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)]
    );
}

/** Knopf im Admin: „hoch:2“ → ['art' => 'hoch', 'nr' => 2]; „speichern“ und alles Unbekannte → null. */
function leseliste_aktion_lesen(mixed $wert): ?array
{
    if (!is_string($wert) || !preg_match('/^(hoch|runter|entfernen):(\d{1,2})$/', $wert, $m)) {
        return null;
    }
    return ['art' => $m[1], 'nr' => (int) $m[2]];
}

/**
 * Formular des Admin-Bereichs → Rohdaten für leseliste_pruefen(). Wendet den gedrückten Knopf an ($post['aktion']:
 * „hoch|runter|entfernen:<nr>“, Nummer = Position im Formular; „speichern“ ändert nichts an der Reihenfolge), hängt einen
 * ausgefüllten „Neuer Eintrag“ ($post['neu']) hinten an (nach der Gruppierung steht er am Ende seines Typs) und lässt
 * Einträge weg, deren Textfelder (auch der Link) alle leer sind; der Typ allein zählt nicht.
 */
function leseliste_aus_formular(array $post): array
{
    $eintraege = [];
    foreach (is_array($post['e'] ?? null) ? $post['e'] : [] as $eintrag) {
        $eintraege[] = leseliste_eintrag_lesen($eintrag);
    }
    $aktion = leseliste_aktion_lesen($post['aktion'] ?? '');
    if ($aktion !== null && isset($eintraege[$aktion['nr']])) {
        $nr = $aktion['nr'];
        $ziel = $aktion['art'] === 'hoch' ? $nr - 1 : $nr + 1;
        if ($aktion['art'] === 'entfernen') {
            array_splice($eintraege, $nr, 1);
        } elseif (isset($eintraege[$ziel])) {
            [$eintraege[$nr], $eintraege[$ziel]] = [$eintraege[$ziel], $eintraege[$nr]];
        }
    }
    $eintraege[] = leseliste_eintrag_lesen($post['neu'] ?? []);
    return ['eintraege' => array_values(array_filter($eintraege, static fn (array $e): bool => implode('', array_intersect_key($e, LESELISTE_FELDER)) !== ''))];
}
