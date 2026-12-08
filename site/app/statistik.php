<?php

declare(strict_types=1);

// Besucherstatistik, Variante A: gezählt wird nur am Server, nur was ohnehin als Anfrage ankommt – kein Skript im Browser,
// keine Cookies.
// Gespeichert werden nur Tagessummen (Tag, Seite, Ereignis → Anzahl) in statistik_tage; keine IP, kein User-Agent, kein Referer,
// keine Inhalte. Zählstellen: app/seite.php (Seiten), raum.php („/“), lebenslauf-pdf.php, api/public/chat/, api/public/contact/.

/** Feste Erlaubnisliste der Seiten (Pfad → Name im Admin). '/blog/*' sammelt alle Blog-Artikel. */
const STATISTIK_SEITEN = [
    '/' => '3D-Arbeitszimmer',
    '/start/' => 'Start',
    '/projekte/' => 'Projekte',
    '/projekte/marie/' => 'Projekt Marie',
    '/projekte/fitwake/' => 'Projekt FitWake',
    '/projekte/stundenaufzeichnung/' => 'Projekt Stundenaufzeichnung',
    '/projekte/lernapp/' => 'Projekt LernApp',
    '/arbeitsweise/' => 'Arbeitsweise',
    '/lebenslauf/' => 'Lebenslauf',
    '/leseliste/' => 'Leseliste',
    '/blog/' => 'Blog',
    '/blog/*' => 'Blog-Artikel',
    '/kontakt/' => 'Kontakt',
    '/impressum/' => 'Impressum',
    '/datenschutz/' => 'Datenschutz',
];
/** Ereignis → Name im Admin. Aktionen (alles außer 'aufruf') werden ohne Seite gespeichert (pfad '-'). */
const STATISTIK_EREIGNISSE = [
    'aufruf' => 'Seitenaufrufe',
    'chat' => 'Chat-Fragen beantwortet',
    'pdf' => 'Lebenslauf-PDF abgerufen',
    'kontakt' => 'Kontaktnachrichten gesendet',
];
const STATISTIK_MAX_TAG = 20000;         // Ereignisse je Tag insgesamt; darüber wird nicht mehr gezählt (Flutbremse)
const STATISTIK_MONATE = 24;             // danach werden Tagessummen gelöscht
/** Bekannte Bots und Werkzeuge. Die Browserkennung wird nur hiergegen geprüft, nie gespeichert oder protokolliert. */
const STATISTIK_BOTS = '/(?<!cu)bot\b|bot\/|uptime|pingdom|statuscake|libwww|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pagespeed|curl\/|wget|python|java\/|go-http|okhttp|node-fetch|axios|httpclient|scrapy|phantomjs|selenium|puppeteer|playwright|guzzle|postman|httpie|insomnia|reqwest|deno\/|dart:|ruby|check_http|site24x7|datadog|newrelic|zgrab|censys|nmap|healthcheck|inspectiontool|whatsapp/i';

function statistik_heute(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone('Europe/Vienna')))->format('Y-m-d');
}

/** Pfad aus der Erlaubnisliste oder null. Blog-Artikel (/blog/<kurzname>/) werden zu '/blog/*'. */
function statistik_seite(string $pfad): ?string
{
    if ($pfad !== '/blog/*' && isset(STATISTIK_SEITEN[$pfad])) {
        return $pfad;
    }
    return preg_match('#^/blog/[a-z0-9-]{1,140}/$#D', $pfad) === 1 ? '/blog/*' : null;
}

/** Bekannter Bot oder Werkzeug (leere Kennung zählt dazu). */
function statistik_bot(string $userAgent): bool
{
    return trim($userAgent) === '' || preg_match(STATISTIK_BOTS, $userAgent) === 1;
}

/**
 * Was gezählt würde: Seite und Ereignis, oder null (unbekanntes Ereignis, Seite nicht in der Erlaubnisliste).
 * @return array{pfad: string, ereignis: string}|null
 */
function statistik_eintrag(string $ereignis, string $pfad = '-'): ?array
{
    if (!isset(STATISTIK_EREIGNISSE[$ereignis])) {
        return null;
    }
    if ($ereignis !== 'aufruf') {
        return ['pfad' => '-', 'ereignis' => $ereignis];
    }
    $seite = statistik_seite($pfad);
    return $seite === null ? null : ['pfad' => $seite, 'ereignis' => 'aufruf'];
}

/**
 * Darf diese Anfrage gezählt werden? Nur mit der erwarteten Methode (Seiten und PDF: GET – HEAD zählt nie; Chat und Kontakt: POST),
 * nur bei Status 200, nicht bei Widerspruch (Sec-GPC: 1 oder DNT: 1) und nicht bei bekannten Bots. $server wie $_SERVER.
 */
function statistik_zaehlbar(string $ereignis, array $server, int $status): bool
{
    $methode = in_array($ereignis, ['chat', 'kontakt'], true) ? 'POST' : 'GET';
    return $status === 200
        && strtoupper((string) ($server['REQUEST_METHOD'] ?? '')) === $methode
        && (string) ($server['HTTP_SEC_GPC'] ?? '') !== '1'
        && (string) ($server['HTTP_DNT'] ?? '') !== '1'
        && !statistik_bot((string) ($server['HTTP_USER_AGENT'] ?? ''));
}

/**
 * Zählt die laufende Anfrage an ihrem Ende, nach dem Senden der Antwort (soweit der Server das kann). Ob gezählt wird, entscheidet
 * statistik_zaehlbar() erst dann, mit dem endgültigen Status. Fehler bleiben folgenlos: nur eine Protokollzeile ohne Inhalte.
 * Im CLI (Tests, die Seiten direkt bauen) wird nichts registriert.
 */
function statistik_beim_ende(string $ereignis, string $pfad = '-'): void
{
    if (PHP_SAPI === 'cli') {
        return;
    }
    register_shutdown_function(static function () use ($ereignis, $pfad): void {
        try {
            $eintrag = statistik_eintrag($ereignis, $pfad);
            if ($eintrag === null || !statistik_zaehlbar($ereignis, $_SERVER, (int) http_response_code())) {
                return;
            }
            statistik_antwort_abschliessen();
            statistik_zaehlen($eintrag, statistik_heute());
        } catch (Throwable $fehler) {
            error_log('Statistik: Zählen fehlgeschlagen (' . get_class($fehler) . ')');
        }
    });
}

/**
 * Schickt die Antwort vor dem Zählen vollständig ab (PHP-FPM bzw. LiteSpeed beenden die Verbindung, sonst werden die Puffer geleert)
 * und gibt danach eine offene Session frei, damit parallele Anfragen derselben Sitzung nicht auf das Zählen warten.
 */
function statistik_antwort_abschliessen(): void
{
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } elseif (function_exists('litespeed_finish_request')) {
        litespeed_finish_request();
    } else {
        while (ob_get_level() > 0) {
            ob_end_flush();
        }
        flush();
    }
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
}

/** Erster Tag, der nach STATISTIK_MONATE noch aufbewahrt wird. */
function statistik_grenze(string $tag): string
{
    return (new DateTimeImmutable($tag))->modify('-' . STATISTIK_MONATE . ' months')->format('Y-m-d');
}

/** Zählt einen Eintrag (Upsert der Tagessumme, Flutbremse) und löscht Tage vor der Aufbewahrungsgrenze. */
function statistik_zaehlen(array $eintrag, string $tag): void
{
    $summe = (int) (db_fetch_one('SELECT COALESCE(SUM(anzahl), 0) AS summe FROM statistik_tage WHERE tag = :t', ['t' => $tag])['summe'] ?? 0);
    if ($summe >= STATISTIK_MAX_TAG) {
        return;
    }
    db_execute(
        'INSERT INTO statistik_tage (tag, pfad, ereignis, anzahl) VALUES (:t, :p, :e, 1) ON DUPLICATE KEY UPDATE anzahl = anzahl + 1',
        ['t' => $tag, 'p' => $eintrag['pfad'], 'e' => $eintrag['ereignis']]
    );
    db_execute('DELETE FROM statistik_tage WHERE tag < :grenze', ['grenze' => statistik_grenze($tag)]);
}

/** Montag der Woche von $tag. */
function statistik_wochenbeginn(string $tag): string
{
    $d = new DateTimeImmutable($tag);
    return $d->modify('-' . ((int) $d->format('N') - 1) . ' days')->format('Y-m-d');
}

/** Erster Tag der Auswertung: Montag der Woche vor 11 Wochen (12 Wochen inklusive der laufenden). */
function statistik_ab(string $heute): string
{
    return (new DateTimeImmutable(statistik_wochenbeginn($heute)))->modify('-11 weeks')->format('Y-m-d');
}

/** Liest die Summen für die Auswertung (zwei gruppierte Abfragen, unabhängig von der Zahl der Zeilen klein). */
function statistik_auswertung(string $heute): array
{
    $ab30 = (new DateTimeImmutable($heute))->modify('-29 days')->format('Y-m-d');
    $verlauf = db_fetch_all(
        'SELECT tag, ereignis, SUM(anzahl) AS anzahl FROM statistik_tage WHERE tag >= :ab GROUP BY tag, ereignis',
        ['ab' => statistik_ab($heute)]
    );
    $seiten = db_fetch_all(
        "SELECT pfad, SUM(anzahl) AS anzahl FROM statistik_tage WHERE tag >= :ab AND ereignis = 'aufruf' GROUP BY pfad",
        ['ab' => $ab30]
    );
    return statistik_auswerten($verlauf, $seiten, $heute);
}

/**
 * Bereitet die Summen für die Anzeige auf (ohne Datenbank, getestet).
 * @return array{tage: array<string, int>, wochen: array<string, int>, seiten: array<string, int>, aktionen: array<string, int>}
 */
function statistik_auswerten(array $verlauf, array $seiten, string $heute): array
{
    $tage = [];
    for ($i = 0; $i < 30; $i++) {
        $tage[(new DateTimeImmutable($heute))->modify("-$i days")->format('Y-m-d')] = 0;
    }
    $wochen = [];
    for ($i = 0; $i < 12; $i++) {
        $wochen[(new DateTimeImmutable(statistik_wochenbeginn($heute)))->modify("-$i weeks")->format('Y-m-d')] = 0;
    }
    $aktionen = array_fill_keys(array_keys(array_diff_key(STATISTIK_EREIGNISSE, ['aufruf' => 1])), 0);
    foreach ($verlauf as $z) {
        $n = (int) $z['anzahl'];
        $tag = (string) $z['tag'];
        if ($z['ereignis'] !== 'aufruf') {
            if (isset($tage[$tag], $aktionen[$z['ereignis']])) {
                $aktionen[$z['ereignis']] += $n;
            }
            continue;
        }
        if (isset($tage[$tag])) {
            $tage[$tag] += $n;
        }
        $woche = statistik_wochenbeginn($tag);
        if (isset($wochen[$woche])) {
            $wochen[$woche] += $n;
        }
    }
    $seitenSumme = [];
    foreach ($seiten as $z) {
        $seitenSumme[(string) $z['pfad']] = (int) $z['anzahl'];
    }
    arsort($seitenSumme);
    return ['tage' => $tage, 'wochen' => $wochen, 'seiten' => $seitenSumme, 'aktionen' => $aktionen];
}

/**
 * Tabelle mit CSS-Balken (Breite relativ zum größten Wert).
 * @param array{0: string, 1: string} $spalten Kopfzeile: Bezeichnung, Zahl
 * @param list<array{0: string, 1: int}> $zeilen Bezeichnung (Text, wird escaped), Wert mit Balken
 */
function statistik_tabelle(string $titel, array $spalten, array $zeilen): string
{
    $max = max(1, ...array_map(static fn (array $z): int => $z[1], $zeilen ?: [['', 0]]));
    $html = "<section class=\"panel statistik-block\">\n  <h2>" . h($titel) . "</h2>\n";
    if ($zeilen === []) {
        return $html . "  <p class=\"statistik-leer\">Noch keine Daten.</p>\n</section>\n";
    }
    $html .= "  <table class=\"statistik-tabelle\">\n    <thead><tr>";
    foreach ($spalten as $i => $s) {
        $html .= '<th scope="col"' . ($i > 0 ? ' class="zahl"' : '') . '>' . h($s) . '</th>';
    }
    $html .= "</tr></thead>\n    <tbody>\n";
    foreach ($zeilen as $z) {
        $breite = (int) round($z[1] / $max * 100);
        $html .= '      <tr><th scope="row">' . h($z[0]) . '</th><td class="zahl"><span class="statistik-balken" style="width: ' . $breite . '%"></span>'
            . number_format($z[1], 0, ',', '.') . "</td></tr>\n";
    }
    return $html . "    </tbody>\n  </table>\n</section>\n";
}

/** „2026-11-25“ → „25.11.“ */
function statistik_datum(string $tag): string
{
    return substr($tag, 8, 2) . '.' . substr($tag, 5, 2) . '.';
}
