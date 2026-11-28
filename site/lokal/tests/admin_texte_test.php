<?php
// php site/lokal/tests/admin_texte_test.php  ·  Admin-Bereich Texte über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090).
// Prüft Anmeldung, falsche Rechte, CSRF, Prüfregeln und Angriffstexte bis in die öffentliche Ausgabe.
// Zwei Testkonten (Rolle "admin" und "editor") werden mit Zufallspasswörtern angelegt und am Ende gelöscht.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

final class Browser
{
    private string $kekse;
    public function __construct(private string $basis) { $this->kekse = tempnam(sys_get_temp_dir(), 'kekse'); }
    public function __destruct() { @unlink($this->kekse); }
    /** @return array{0:int,1:string,2:string} Status, Körper, Location */
    public function hole(string $pfad, ?array $post = null): array
    {
        $c = curl_init($this->basis . $pfad);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIEJAR => $this->kekse, CURLOPT_COOKIEFILE => $this->kekse]);
        if ($post !== null) { curl_setopt($c, CURLOPT_POSTFIELDS, http_build_query($post)); }
        $antwort = (string) curl_exec($c);
        $status = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        $kopfLaenge = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
        $kopf = substr($antwort, 0, $kopfLaenge);
        preg_match('/^Location: (.+)$/mi', $kopf, $m);
        return [$status, substr($antwort, $kopfLaenge), trim($m[1] ?? '')];
    }
    public function csrf(string $pfad): string
    {
        [, $html] = $this->hole($pfad);
        preg_match('/name="csrf_token" value="([a-f0-9]+)"/', $html, $m);
        return $m[1] ?? '';
    }
    public function anmelden(string $mail, string $passwort): void
    {
        $this->hole('/admin/login.php', ['csrf_token' => $this->csrf('/admin/login.php'), 'email' => $mail, 'password' => $passwort]);
    }
}

require_once __DIR__ . '/../../app/texte.php';
require_once __DIR__ . '/../../app/recht_hilfe.php';

db_execute('DELETE FROM users WHERE email IN ("editor-test@bp-solutions.at", "admin-test@bp-solutions.at")');
$adminPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("admin-test@bp-solutions.at", :h, "admin")', ['h' => password_hash($adminPasswort, PASSWORD_DEFAULT)]);
$editorPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("editor-test@bp-solutions.at", :h, "editor")', ['h' => password_hash($editorPasswort, PASSWORD_DEFAULT)]);
$seitenId = texte_seiten_id();
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.start.%"', ['p' => $seitenId]);
$aufraeumen();

$gast = new Browser($BASIS);
[$s, , $ort] = $gast->hole('/admin/texte/?seite=start');
pruefe('ohne Anmeldung: Umleitung', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");
[$s] = $gast->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => 'x']]);
pruefe('ohne Anmeldung: POST abgewiesen', $s === 303);

$editor = new Browser($BASIS);
$editor->anmelden('editor-test@bp-solutions.at', $editorPasswort);
[$s] = $editor->hole('/admin/texte/?seite=start');
pruefe('Rolle editor: kein Zugang', $s === 303);

$admin = new Browser($BASIS);
$admin->anmelden('admin-test@bp-solutions.at', $adminPasswort);
[$s, $html] = $admin->hole('/admin/texte/?seite=start');
pruefe('Admin: Formular mit Feld Einleitung und Zeichenzähler', $s === 200 && str_contains($html, 'name="felder[einleitung]"') && str_contains($html, 'maxlength="300"'), (string) $s);
pruefe('Admin: Seitenauswahl und Link zur Seite', str_contains($html, '/start/') && str_contains($html, 'Startseite'));
pruefe('Admin-Menü ohne alten Bereich „Seiten“ (alte Startseite gelöscht 27.11.2026)', !str_contains($html, '/admin/pages/'));
pruefe('kurzes Feld name1 ist input mit maxlength 8', (bool) preg_match('/<input[^>]*name="felder\[name1\]"[^>]*maxlength="8"|<input[^>]*maxlength="8"[^>]*name="felder\[name1\]"/', $html));
pruefe('langes Feld einleitung ist textarea', (bool) preg_match('/<textarea[^>]*name="felder\[einleitung\]"/', $html));
pruefe('Bereich Einstieg als legend', str_contains($html, '<legend>Einstieg</legend>'));
pruefe('Vorgabe steht als Wert im Feld, kein Platzhalter', str_contains($html, 'value="Benedikt"') && !str_contains($html, 'placeholder=') && !str_contains($html, 'Eigener Text'));
[$s] = $admin->hole('/admin/texte/?seite=../etc');
pruefe('unbekannte Seite: 404', $s === 404, (string) $s);

[$s] = $admin->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => 'Test-Einleitung']]);
pruefe('CSRF fehlt: 403', $s === 403, (string) $s);
[$s] = $admin->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => 'Test-Einleitung'], 'csrf_token' => 'falsch']);
pruefe('CSRF falsch: 403', $s === 403, (string) $s);

$token = $admin->csrf('/admin/texte/?seite=start');
[$s, $html] = $admin->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => str_repeat('x', 301)], 'csrf_token' => $token]);
pruefe('zu lang: kein Speichern, Fehlermeldung', $s === 200 && str_contains($html, 'Höchstens 300 Zeichen.') && texte_laden('start')['einleitung'] !== str_repeat('x', 301));

$token = $admin->csrf('/admin/texte/?seite=start');
[$s, , $ort] = $admin->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => '<script>alert(1)</script> Test'], 'csrf_token' => $token]);
pruefe('Speichern: Umleitung mit Bestätigung', $s === 303 && str_contains($ort, 'gespeichert=1'), "$s $ort");
[, $seite] = (new Browser($BASIS))->hole('/start/');
pruefe('öffentliche Seite zeigt den Text escaped', str_contains($seite, '&lt;script&gt;alert(1)&lt;/script&gt; Test') && !str_contains($seite, '<script>alert(1)'));

[, $html] = $admin->hole('/admin/texte/?seite=start&gespeichert=1');
$dom = new DOMDocument();
@$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
$xp = new DOMXPath($dom);
$hauptformular = $xp->query('//form[.//*[starts-with(@name, "felder[")]]')->item(0);
pruefe('Hauptformular gefunden', $hauptformular instanceof DOMElement);
pruefe('Enter im Hauptformular löst kein Zurücksetzen aus: darin kein Feld/Knopf „zuruecksetzen“', $hauptformular instanceof DOMElement && (new DOMXPath($dom))->query('.//*[@name="zuruecksetzen"]', $hauptformular)->length === 0);
$resetFeld = $xp->query('//input[@type="hidden"][@name="zuruecksetzen"][@value="einleitung"]')->item(0);
$resetForm = $resetFeld?->parentNode;
pruefe('Zurücksetzen hat ein eigenes Formular (POST, mit CSRF-Token), außerhalb des Hauptformulars',
    $resetForm instanceof DOMElement && $resetForm->nodeName === 'form' && strtolower($resetForm->getAttribute('method')) === 'post'
    && $xp->query('.//input[@name="csrf_token"]', $resetForm)->length === 1 && $hauptformular instanceof DOMElement && !$hauptformular->contains($resetForm));
pruefe('nach Speichern: Eigener Text und Zurücksetzen-Knopf', str_contains($html, 'Eigener Text') && str_contains($html, 'name="zuruecksetzen" value="einleitung"'));

$token = $admin->csrf('/admin/texte/?seite=start');
[$s] = $admin->hole('/admin/texte/?seite=start', ['zuruecksetzen' => 'einleitung', 'csrf_token' => $token]);
pruefe('Zurücksetzen auf Vorgabe', $s === 303 && texte_laden('start')['einleitung'] === texte_liste('start')['felder']['einleitung']['vorgabe']);

// Speichern ohne erreichbare Trägerseite (Migration fehlt): Fehlermeldung statt weißer Seite, Eingabe bleibt im Formular
$token = $admin->csrf('/admin/texte/?seite=start');
db_execute('UPDATE pages SET slug = "schlicht-weg" WHERE slug = "schlicht"');
try {
    [$s, $html] = $admin->hole('/admin/texte/?seite=start', ['felder' => ['einleitung' => 'Meine Eingabe XYZ'], 'csrf_token' => $token]);
} finally {
    db_execute('UPDATE pages SET slug = "schlicht" WHERE slug = "schlicht-weg"');
}
pruefe('Speichern ohne Trägerseite: Status 200 mit Fehlermeldung (role=alert)', $s === 200 && str_contains($html, 'Speichern nicht möglich: Die Datenbank ist nicht erreichbar oder die Migration 2026-11-25-schlicht-texte.sql fehlt.') && str_contains($html, 'role="alert"'), (string) $s);
pruefe('eingegebener Wert bleibt im Formular', str_contains($html, 'Meine Eingabe XYZ'));
pruefe('Trägerseite wieder vorhanden', texte_seiten_id() === $seitenId);

// Teil 2: alle Seiten erreichbar, Seitenauswahl in Gruppen, Projektseite speichern wirkt auf Seite und Karten
$aufraeumenMarie = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.projekt-marie.%"', ['p' => $seitenId]);
$aufraeumenMarie();
try {
    foreach (TEXTE_SEITEN as $name) {
        [$s, $html] = $admin->hole('/admin/texte/?seite=' . $name);
        pruefe("Admin-Formular $name erreichbar", $s === 200 && str_contains($html, 'name="felder['), (string) $s);
    }
    [, $html] = $admin->hole('/admin/texte/?seite=projekt-marie');
    pruefe('Seitenauswahl in zwei Gruppen', str_contains($html, '<span class="texte-gruppe-name">Seiten:</span>') && str_contains($html, '<span class="texte-gruppe-name">Projektseiten:</span>'));
    pruefe('Projektseite Marie: Felder für Status, Punkte und Alt-Texte', str_contains($html, 'name="felder[status]"') && str_contains($html, 'name="felder[kann4]"') && str_contains($html, 'name="felder[bild2_alt]"'));
    pruefe('Projektseite Marie: Seitenhinweis und Bereiche als legend', str_contains($html, 'stehen im Bereich „Projekte“') && str_contains($html, '<legend>Was die App kann</legend>') && str_contains($html, '<legend>Bilder</legend>'));
    $token = $admin->csrf('/admin/texte/?seite=projekt-marie');
    [$s] = $admin->hole('/admin/texte/?seite=projekt-marie', ['felder' => ['status' => 'Status <Test>'], 'csrf_token' => $token]);
    pruefe('Projektseite speichern', $s === 303, (string) $s);
    [, $seite] = (new Browser($BASIS))->hole('/projekte/marie/');
    pruefe('Projektseite zeigt den Status escaped', str_contains($seite, '<dd>Status &lt;Test&gt;</dd>'));
    [, $seite] = (new Browser($BASIS))->hole('/projekte/');
    pruefe('Karte auf /projekte/ zeigt denselben Status', str_contains($seite, '<p class="status">Status &lt;Test&gt;</p>'));
    [, $seite] = (new Browser($BASIS))->hole('/start/');
    pruefe('Karte auf /start/ zeigt denselben Status', str_contains($seite, '<p class="status">Status &lt;Test&gt;</p>'));
    [, $html] = $admin->hole('/admin/texte/?seite=projekt-marie&gespeichert=1');
    $pNav = strpos($html, '</nav>'); $pMeldung = strpos($html, 'class="notice"'); $pHinweis = strpos($html, 'class="hint texte-hinweis"'); $pForm = strpos($html, '<form class="texte-form"');
    pruefe('Reihenfolge: Seitenauswahl, Meldung, ein Hinweisblock, Formular', $pNav !== false && $pNav < $pMeldung && $pMeldung < $pHinweis && $pHinweis < $pForm, "$pNav $pMeldung $pHinweis $pForm");
    pruefe('genau ein Hinweisblock vor dem Formular (Seitenhinweis und Link darin)', substr_count(substr($html, 0, (int) $pForm), 'class="hint texte-hinweis"') === 1 && str_contains(substr($html, (int) $pHinweis, (int) $pForm - (int) $pHinweis), 'stehen im Bereich „Projekte“') && str_contains(substr($html, (int) $pHinweis, (int) $pForm - (int) $pHinweis), 'target="_blank"'));
    pruefe('aktuelle Seite hat aria-current="page"', (bool) preg_match('#<a href="[^"]*seite=projekt-marie"\s+aria-current="page"#', $html) && substr_count($html, 'aria-current="page"') === 1);
} finally {
    $aufraeumenMarie();
}

// Teil 3: Rechtstexte – Gruppe, Formatierungshilfe, großes Textfeld, keine Sprungmarken-Felder, Rundreise, Prüfung, Ausgabe
$aufraeumenRecht = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND (block_key LIKE "schlicht.impressum.%" OR block_key LIKE "schlicht.datenschutz.%")', ['p' => $seitenId]);
$aufraeumenRecht();
try {
    [$s, $html] = $admin->hole('/admin/texte/?seite=datenschutz');
    pruefe('Rechtstexte: eigene Gruppe in der Seitenauswahl', $s === 200 && str_contains($html, '<span class="texte-gruppe-name">Rechtliches:</span>'), (string) $s);
    $pHilfe = strpos($html, '<summary>So formatieren Sie die Abschnittstexte</summary>');
    pruefe('Rechtstexte: Formatierungshilfe vor dem Formular', $pHilfe !== false && $pHilfe > (int) strpos($html, 'class="hint texte-hinweis"') && $pHilfe < (int) strpos($html, '<form class="texte-form"'));
    pruefe('Abschnittstext ist großes Textfeld (12 Zeilen)', (bool) preg_match('/<textarea[^>]*name="felder\[ki_assistent_text\]"[^>]*rows="12"/', $html));
    pruefe('Überschrift und Verzeichnis-Eintrag sind einzeilige Felder', (bool) preg_match('/<input[^>]*name="felder\[ki_assistent_titel\]"/', $html) && (bool) preg_match('/<input[^>]*name="felder\[ki_assistent_verzeichnis\]"/', $html));
    pruefe('Bereich zeigt die feste Sprungmarke', str_contains($html, '<legend>Abschnitt 6: KI-Assistent im Terminal (Sprungmarke #ki-assistent)</legend>'));
    preg_match_all('/name="felder\[([a-z0-9_]+)\]"/', $html, $m);
    pruefe('Formular hat genau die Felder der Textliste, keines für Sprungmarken',
        $m[1] === array_keys(texte_liste('datenschutz')['felder'])
        && array_filter($m[1], static fn (string $f): bool => preg_match('/^(seitentitel|beschreibung|titel|einleitung|inhalt_titel)$|_(titel|verzeichnis|text)$/', $f) !== 1) === []);
    pruefe('Formatierungshilfe nennt Links, Kasten, Begriffsliste und Grenzen', str_contains($html, 'https://') && str_contains($html, 'mailto:') && str_contains($html, 'tel:') && str_contains($html, 'Begriffsliste') && str_contains($html, 'Grauer Kasten') && str_contains($html, 'Doppelpunkt steht hinter den Sternchen') && str_contains($html, 'keine runden Klammern') && str_contains($html, 'spitze Klammern'));
    $fehlt = array_filter(array_column(recht_hilfe_beispiele(), 'eingabe'), static fn (string $e): bool => !str_contains($html, str_replace("\n", '<br>', h($e))));
    pruefe('Formatierungshilfe zeigt alle Beispiele aus dem Datensatz', $fehlt === [], json_encode($fehlt, JSON_UNESCAPED_UNICODE));
    pruefe('Formatierungshilfe ohne Fehler ist zugeklappt', (bool) preg_match('/<details class="panel texte-hilfe">/', $html));
    [, $html] = $admin->hole('/admin/texte/?seite=start');
    pruefe('Formatierungshilfe nur bei Rechtstexten', !str_contains($html, 'So formatieren Sie die Abschnittstexte'));

    // Rundreise: Formular unverändert absenden speichert nichts (Text im Feld = Vorgabe im Code, auch das geschützte Leerzeichen)
    foreach (['impressum', 'datenschutz'] as $name) {
        [, $html] = $admin->hole('/admin/texte/?seite=' . $name);
        $dom = new DOMDocument();
        @$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
        $werte = [];
        foreach ((new DOMXPath($dom))->query('//form[@class="texte-form"]//*[starts-with(@name, "felder[")]') as $n) {
            $werte[substr($n->getAttribute('name'), 7, -1)] = $n->nodeName === 'textarea' ? $n->textContent : $n->getAttribute('value');
        }
        $token = $admin->csrf('/admin/texte/?seite=' . $name);
        [$s] = $admin->hole('/admin/texte/?seite=' . $name, ['felder' => $werte, 'csrf_token' => $token]);
        $gespeichert = db_fetch_all('SELECT block_key FROM content_blocks WHERE page_id = :p AND block_key LIKE :k', ['p' => $seitenId, 'k' => "schlicht.$name.%"]);
        pruefe("$name: unverändert absenden speichert nichts", $s === 303 && $gespeichert === [] && count($werte) === count(texte_liste($name)['felder']),
            $s . ' ' . json_encode(array_column($gespeichert, 'block_key')));
    }

    $token = $admin->csrf('/admin/texte/?seite=datenschutz');
    [$s, $html] = $admin->hole('/admin/texte/?seite=datenschutz', ['felder' => ['ki_assistent_text' => 'Text <script>alert(1)</script>'], 'csrf_token' => $token]);
    pruefe('HTML im Abschnittstext: Fehlermeldung, nichts gespeichert', $s === 200 && str_contains($html, 'Bitte kein HTML eingeben') && texte_aus_db('datenschutz') === []);
    pruefe('Formatierungsfehler: Hilfe ist aufgeklappt', str_contains($html, '<details class="panel texte-hilfe" open>'));
    $token = $admin->csrf('/admin/texte/?seite=datenschutz');
    [$s, $html] = $admin->hole('/admin/texte/?seite=datenschutz', ['felder' => ['ki_assistent_text' => '[klick](javascript:alert(1))'], 'csrf_token' => $token]);
    pruefe('javascript:-Link: Fehlermeldung, nichts gespeichert', $s === 200 && str_contains($html, 'Ein Link wurde nicht erkannt') && texte_aus_db('datenschutz') === []);
    $token = $admin->csrf('/admin/texte/?seite=datenschutz');
    [$s, $html] = $admin->hole('/admin/texte/?seite=datenschutz', ['felder' => ['ki_assistent_text' => str_repeat('x', 3001)], 'csrf_token' => $token]);
    pruefe('Abschnittstext über 3000 Zeichen: Fehlermeldung, nichts gespeichert', $s === 200 && str_contains($html, 'Höchstens 3000 Zeichen.') && texte_aus_db('datenschutz') === []);
    pruefe('Längenfehler allein: Hilfe bleibt zugeklappt', str_contains($html, '<details class="panel texte-hilfe">'));

    $token = $admin->csrf('/admin/texte/?seite=datenschutz');
    [$s] = $admin->hole('/admin/texte/?seite=datenschutz', ['felder' => [
        'ki_assistent_titel' => 'KI <Test>',
        'ki_assistent_text' => "**Neu** [Mail](mailto:test@example.at)\n\n- **A**: b",
    ], 'csrf_token' => $token]);
    pruefe('Abschnitt speichern', $s === 303, (string) $s);
    [, $seite] = (new Browser($BASIS))->hole('/datenschutz/');
    pruefe('öffentlich: Überschrift escaped, Sprungmarke fest', str_contains($seite, "<div class=\"recht-abschnitt\" id=\"ki-assistent\">\n      <h2>6. KI &lt;Test&gt;</h2>"));
    pruefe('öffentlich: Text formatiert, mailto-Link, Begriffsliste', str_contains($seite, '<strong>Neu</strong>') && str_contains($seite, '<a href="mailto:test@example.at">Mail</a>') && str_contains($seite, '<div class="recht-punkt">'));
    pruefe('öffentlich: Inhaltsverzeichnis verweist weiter auf #ki-assistent', str_contains($seite, '<li><a href="#ki-assistent">KI-Assistent</a></li>'));
    [, $html] = $admin->hole('/admin/texte/?seite=datenschutz&gespeichert=1');
    pruefe('nach Speichern: Eigener Text und Zurücksetzen je Feld', str_contains($html, 'Eigener Text') && str_contains($html, 'name="zuruecksetzen" value="ki_assistent_text"'));
    $vorg = texte_liste('datenschutz')['felder']['ki_assistent_text']['vorgabe'];
    $erwartet = mb_substr(trim((string) preg_replace('/\s+/u', ' ', $vorg)), 0, 80) . '…';
    pruefe('Vorgabe bei formatiertem Feld: gekürzter Ausschnitt in einer Zeile', str_contains($html, 'Eigener Text. Vorgabe: ' . h($erwartet)) && !preg_match('/Eigener Text\. Vorgabe: [^<]*\n/', $html), $erwartet);
    $token = $admin->csrf('/admin/texte/?seite=datenschutz');
    [$s] = $admin->hole('/admin/texte/?seite=datenschutz', ['zuruecksetzen' => 'ki_assistent_text', 'csrf_token' => $token]);
    pruefe('Abschnittstext auf Vorgabe zurücksetzen', $s === 303 && texte_laden('datenschutz')['ki_assistent_text'] === texte_liste('datenschutz')['felder']['ki_assistent_text']['vorgabe']);
} finally {
    $aufraeumenRecht();
}

$aufraeumen();
db_execute('DELETE FROM users WHERE email IN ("editor-test@bp-solutions.at", "admin-test@bp-solutions.at")');
echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
