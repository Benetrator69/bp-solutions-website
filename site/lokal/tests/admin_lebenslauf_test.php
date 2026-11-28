<?php
// php site/lokal/tests/admin_lebenslauf_test.php  ·  Admin „Lebenslauf“ über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090):
// Anmeldung, Rolle, CSRF, Bedienung ohne JavaScript (Speichern, Nach oben/unten, Entfernen, Neuer Eintrag, Zurücksetzen),
// Prüfregeln, Ausgabe escaped bis in die öffentliche Seite, alter Baustein der Seite „lebenslauf“ unberührt.
// Zwei Testkonten werden mit Zufallspasswörtern angelegt und am Ende gelöscht.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/lebenslauf.php';
require __DIR__ . '/struktur.php';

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

/** Felder des Hauptformulars (Name → Wert), wie ein Browser sie unverändert absenden würde (ohne Knöpfe). */
function formularwerte(string $html): array
{
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $werte = [];
    foreach ((new DOMXPath($d))->query('//form[@class="texte-form"]//input[@name] | //form[@class="texte-form"]//textarea[@name]') as $n) {
        $werte[$n->getAttribute('name')] = $n->nodeName === 'textarea' ? $n->textContent : $n->getAttribute('value');
    }
    return $werte;
}

$seitenId = texte_seiten_id();
$gespeichert = static fn (): ?array => ($z = db_fetch_one('SELECT content_json FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $seitenId, 'k' => LEBENSLAUF_SCHLUESSEL])) === null ? null : json_decode((string) $z['content_json'], true);
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND (block_key = :k OR block_key LIKE "schlicht.lebenslauf.%")', ['p' => $seitenId, 'k' => LEBENSLAUF_SCHLUESSEL]);
$alterBaustein = static fn (): array => db_fetch_all('SELECT cb.block_key, cb.content_json, cb.sort_order FROM content_blocks cb JOIN pages p ON p.id = cb.page_id WHERE p.slug = "lebenslauf" ORDER BY cb.block_key');
$altVorher = $alterBaustein();
$vorgabe = lebenslauf_vorgabe();
$fixture = main_roh((string) file_get_contents(__DIR__ . '/fixtures/lebenslauf-vorher.html'));

db_execute('DELETE FROM users WHERE email IN ("lebenslauf-admin@bp-solutions.at", "lebenslauf-editor@bp-solutions.at")');
$adminPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("lebenslauf-admin@bp-solutions.at", :h, "admin")', ['h' => password_hash($adminPasswort, PASSWORD_DEFAULT)]);
$editorPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("lebenslauf-editor@bp-solutions.at", :h, "editor")', ['h' => password_hash($editorPasswort, PASSWORD_DEFAULT)]);
$aufraeumen();

try {
    // Anmeldung und Rechte
    $gast = new Browser($BASIS);
    [$s, , $ort] = $gast->hole('/admin/lebenslauf/');
    pruefe('ohne Anmeldung: Umleitung zur Anmeldung', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");
    [$s] = $gast->hole('/admin/lebenslauf/', ['name' => 'X', 'aktion' => 'speichern']);
    pruefe('ohne Anmeldung: POST abgewiesen, nichts gespeichert', $s === 303 && $gespeichert() === null);
    $editor = new Browser($BASIS);
    $editor->anmelden('lebenslauf-editor@bp-solutions.at', $editorPasswort);
    [$s] = $editor->hole('/admin/lebenslauf/');
    pruefe('Rolle editor: kein Zugang', $s === 303);

    $admin = new Browser($BASIS);
    $admin->anmelden('lebenslauf-admin@bp-solutions.at', $adminPasswort);
    [$s, $html] = $admin->hole('/admin/lebenslauf/');
    pruefe('Admin: Seite erreichbar', $s === 200 && str_contains($html, '<h1>Lebenslauf</h1>'), (string) $s);
    pruefe('Menü: genau ein Eintrag „Lebenslauf“, er führt hierher', substr_count($html, '>Lebenslauf</a>') === 1 && str_contains($html, 'href="/admin/lebenslauf/">Lebenslauf</a>'));
    pruefe('alter Bereich ersetzt: keine Felder der früheren Website (Meta, Status, „Jahr | Rolle“)', !str_contains($html, 'name="meta_title"') && !str_contains($html, 'name="status"') && !str_contains($html, 'Jahr | Rolle'));
    pruefe('Hinweise: Stand Vorgabe, Link zu Texte → Lebenslauf, PDF und Raum bleiben', str_contains($html, 'steht gerade die Vorgabe') && str_contains($html, 'href="/admin/texte/?seite=lebenslauf"') && str_contains($html, 'Das PDF (/lebenslauf.pdf) und der Lebenslauf im 3D-Raum ändern sich dadurch nicht'));
    $w = formularwerte($html);
    pruefe('Formular: Profil, Einträge mit Zeitraum/Titel/Organisation/Text, Kenntnisse, Sprachen, neue Einträge', ($w['name'] ?? '') === $vorgabe['name'] && ($w['beruf[0][zeitraum]'] ?? '') === '01/2024 – heute'
        && ($w['beruf[3][organisation]'] ?? '') === 'u. a. Porsche Holding, Palfinger, Strabag, Post AG' && ($w['ausbildung[2][text]'] ?? '') === 'Humanistischer Zweig.'
        && ($w['kenntnisse[0][punkte]'] ?? '') === 'SQL, Python, R, Power BI' && ($w['sprachen[1][niveau]'] ?? '') === 'fließend' && array_key_exists('neu[beruf][titel]', $w) && array_key_exists('neu[sprachen][sprache]', $w));
    pruefe('Bereiche und Einträge als fieldset mit legend', str_contains($html, '<legend>Berufserfahrung</legend>') && str_contains($html, '<legend>Eintrag 1: Demo &amp; Stock Specialist</legend>') && str_contains($html, '<legend>Neue Sprache (erscheint ganz oben; leer lassen, wenn nichts dazukommt)</legend>'));
    pruefe('Zeichenzähler und Höchstlänge je Feld', (bool) preg_match('/<textarea id="feld-profil" name="profil" maxlength="600" data-zaehler/', $html) && (bool) preg_match('/<input type="text" id="beruf-0-zeitraum" name="beruf\[0\]\[zeitraum\]" maxlength="20" data-zaehler/', $html));
    $dom = new DOMDocument();
    @$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $xp = new DOMXPath($dom);
    $erster = $xp->query('//form[@class="texte-form"]//button[not(@type) or @type="submit"]')->item(0);
    pruefe('Enter speichert nur: erster Knopf des Formulars ist „speichern“ (unsichtbar, nicht per Tab erreichbar)', $erster instanceof DOMElement && $erster->getAttribute('value') === 'speichern' && $erster->getAttribute('class') === 'enter-speichert' && $erster->getAttribute('tabindex') === '-1');
    pruefe('Knöpfe je Eintrag: erster nicht nach oben, letzter nicht nach unten', $xp->query('//button[@value="hoch:beruf:0"][@disabled]')->length === 1 && $xp->query('//button[@value="runter:beruf:3"][@disabled]')->length === 1 && $xp->query('//button[@value="runter:beruf:0"][@disabled]')->length === 0);
    $entfernen = $xp->query('//button[@value="entfernen:beruf:0"]')->item(0);
    pruefe('Entfernen mit Rückfrage', $entfernen instanceof DOMElement && str_starts_with($entfernen->getAttribute('onclick'), 'return confirm("„Eintrag 1: Demo \u0026 Stock Specialist“ entfernen?'), $entfernen?->getAttribute('onclick') ?? '');
    pruefe('ohne eigenen Stand kein Zurücksetzen', !str_contains($html, 'name="zuruecksetzen"'));
    if (!str_contains($html, 'class="enter-speichert"')) {
        // Der alte Bereich würde beim Speichern die Bausteine der Seite „lebenslauf“ überschreiben – vorher abbrechen.
        throw new RuntimeException('/admin/lebenslauf/ ist noch der alte Bereich, kein POST mit Formulardaten gesendet');
    }

    // CSRF
    [$s] = $admin->hole('/admin/lebenslauf/', array_replace($w, ['csrf_token' => '', 'name' => 'Ohne Token']));
    pruefe('CSRF fehlt: 403, nichts gespeichert', $s === 403 && $gespeichert() === null, (string) $s);
    [$s] = $admin->hole('/admin/lebenslauf/', array_replace($w, ['csrf_token' => 'falsch', 'name' => 'Falscher Token']));
    pruefe('CSRF falsch: 403, nichts gespeichert', $s === 403 && $gespeichert() === null, (string) $s);

    // Unverändert speichern: nichts gespeichert (Vorgabe bleibt wirksam)
    [$s, , $ort] = $admin->hole('/admin/lebenslauf/', $w + ['aktion' => 'speichern']);
    pruefe('unverändert speichern: Umleitung, nichts gespeichert', $s === 303 && str_contains($ort, 'gespeichert=1') && $gespeichert() === null, "$s $ort");

    // Nach unten (speichert sofort, zurück an die Liste)
    [, $html] = $admin->hole('/admin/lebenslauf/');
    [$s, , $ort] = $admin->hole('/admin/lebenslauf/', formularwerte($html) + ['aktion' => 'runter:beruf:0']);
    $g = $gespeichert();
    pruefe('Nach unten: gespeichert, Umleitung an die Liste', $s === 303 && str_ends_with($ort, '/admin/lebenslauf/?gespeichert=1#liste-beruf') && array_column($g['beruf'] ?? [], 'titel') === ['Praktikum Marketing', 'Demo & Stock Specialist', 'Kaufmännischer Angestellter (Teilzeit)', 'Ferialpraktika'], "$s $ort");
    pruefe('gespeichert als ein Baustein mit Version 1 unter schlicht.lebenslauf-inhalt', ($g['version'] ?? null) === 1 && db_fetch_one('SELECT type FROM content_blocks WHERE page_id = :p AND block_key = "schlicht.lebenslauf-inhalt"', ['p' => $seitenId])['type'] === 'json');
    [, $seite] = (new Browser($BASIS))->hole('/lebenslauf/');
    pruefe('öffentliche Seite in neuer Reihenfolge', strpos($seite, '<h3>Praktikum Marketing</h3>') < strpos($seite, '<h3>Demo &amp; Stock Specialist</h3>'));
    [, $html] = $admin->hole('/admin/lebenslauf/?gespeichert=1');
    pruefe('nach Speichern: Meldung, eigener Stand, Zurücksetzen in eigenem Formular', str_contains($html, 'Gespeichert.') && str_contains($html, 'steht gerade Ihr gespeicherter Lebenslauf') && str_contains($html, '<input type="hidden" name="zuruecksetzen" value="1">'));
    $dom = new DOMDocument();
    @$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $xp = new DOMXPath($dom);
    $reset = $xp->query('//input[@name="zuruecksetzen"]')->item(0)?->parentNode;
    pruefe('Zurücksetzen außerhalb des Hauptformulars, mit CSRF und Rückfrage', $reset instanceof DOMElement && $reset->nodeName === 'form' && $xp->query('.//input[@name="csrf_token"]', $reset)->length === 1
        && $xp->query('//form[@class="texte-form"]//*[@name="zuruecksetzen"]')->length === 0 && str_contains($xp->query('.//button', $reset)->item(0)?->getAttribute('onclick') ?? '', 'confirm('));

    // Nach oben
    [$s] = $admin->hole('/admin/lebenslauf/', formularwerte($html) + ['aktion' => 'hoch:beruf:1']);
    pruefe('Nach oben: Reihenfolge wieder wie Vorgabe, nichts mehr gespeichert', $s === 303 && $gespeichert() === null);

    // Neuer Eintrag mit HTML und unsauberem Zeitraum
    [, $html] = $admin->hole('/admin/lebenslauf/');
    $w = formularwerte($html);
    $w['neu[beruf][zeitraum]'] = '2025-heute';
    $w['neu[beruf][titel]'] = '<b>Neu</b>';
    $w['neu[beruf][organisation]'] = '"><script>alert(1)</script>';
    $w['neu[beruf][text]'] = "Zeile 1\nZeile 2";
    $w['neu[kenntnisse][gruppe]'] = 'Test-Gruppe';
    $w['neu[kenntnisse][punkte]'] = 'a ,b,, <i>c</i>';
    [$s] = $admin->hole('/admin/lebenslauf/', $w + ['aktion' => 'speichern']);
    $g = $gespeichert();
    pruefe('neuer Eintrag: ganz oben, Zeitraum in fester Form, Zeilenumbruch zu Leerzeichen', $s === 303 && ($g['beruf'][0] ?? null) === ['zeitraum' => '2025 – heute', 'titel' => '<b>Neu</b>', 'organisation' => '"><script>alert(1)</script>', 'text' => 'Zeile 1 Zeile 2'] && count($g['beruf']) === 5);
    pruefe('neue Kenntnis-Gruppe: Begriffe in fester Form', ($g['kenntnisse'][0] ?? null) === ['gruppe' => 'Test-Gruppe', 'punkte' => 'a, b, <i>c</i>']);
    [, $seite] = (new Browser($BASIS))->hole('/lebenslauf/');
    pruefe('öffentlich: escaped, Zeitraum als time', str_contains($seite, '<h3>&lt;b&gt;Neu&lt;/b&gt;</h3>') && str_contains($seite, '<p class="cv-org">&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;</p>')
        && str_contains($seite, '<p class="cv-zeit"><time datetime="2025">2025</time> – heute</p>') && !str_contains($seite, '<script>alert') && str_contains($seite, '<ul class="merkmale" role="list"><li>a</li><li>b</li><li>&lt;i&gt;c&lt;/i&gt;</li></ul>'));

    // Ungültige Eingaben: nichts gespeichert, Eingabe bleibt, Fehler am Feld
    $vorher = $gespeichert();
    [, $html] = $admin->hole('/admin/lebenslauf/');
    $w = formularwerte($html);
    $w['beruf[1][zeitraum]'] = 'bald';
    $w['beruf[2][titel]'] = '';
    $w['profil'] = str_repeat('x', 601);
    [$s, $html] = $admin->hole('/admin/lebenslauf/', $w + ['aktion' => 'runter:sprachen:0']);
    pruefe('ungültig: Status 200, Meldung, nichts gespeichert (auch nicht die Verschiebung)', $s === 200 && str_contains($html, 'Es wurde nichts gespeichert.') && $gespeichert() === $vorher, (string) $s);
    pruefe('ungültig: Fehler am Feld, aria-invalid, Eingabe bleibt stehen', str_contains($html, '<p class="notice error" id="beruf-1-zeitraum-fehler">Zeitraum bitte wie 01/2024 – heute, 02/2023 – 08/2023 oder 2014 – 2022.</p>')
        && (bool) preg_match('/id="beruf-1-zeitraum"[^>]*aria-invalid="true"[^>]*value="bald"/', $html) && str_contains($html, 'id="beruf-2-titel-fehler">Bitte ausfüllen.') && str_contains($html, 'id="feld-profil-fehler">Höchstens 600 Zeichen.'));

    // Entfernen; letzter Eintrag einer Liste lässt sich nicht entfernen
    [, $html] = $admin->hole('/admin/lebenslauf/');
    [$s] = $admin->hole('/admin/lebenslauf/', formularwerte($html) + ['aktion' => 'entfernen:beruf:0']);
    $g = $gespeichert();
    pruefe('Entfernen: Eintrag weg, übrige bleiben', $s === 303 && count($g['beruf']) === 4 && $g['beruf'][0]['titel'] === 'Demo & Stock Specialist');
    [, $html] = $admin->hole('/admin/lebenslauf/');
    $w = formularwerte($html);
    unset($w['sprachen[1][sprache]'], $w['sprachen[1][niveau]']);
    [$s] = $admin->hole('/admin/lebenslauf/', $w + ['aktion' => 'speichern']);
    pruefe('Sprache entfernt durch Weglassen beider Felder', $s === 303 && count($gespeichert()['sprachen']) === 1);
    [, $html] = $admin->hole('/admin/lebenslauf/');
    pruefe('nur noch ein Eintrag: kein Knopf „Entfernen“', !str_contains($html, 'value="entfernen:sprachen:0"'));
    [$s, $html] = $admin->hole('/admin/lebenslauf/', formularwerte($html) + ['aktion' => 'entfernen:sprachen:0']);
    pruefe('letzten Eintrag trotzdem entfernen: abgelehnt', $s === 200 && str_contains($html, 'Mindestens ein Eintrag ist nötig.') && count($gespeichert()['sprachen']) === 1);

    // Überschriften über „Texte“
    [$s, $html] = $admin->hole('/admin/texte/?seite=lebenslauf');
    pruefe('Texte → Lebenslauf: Felder für Überschriften, Hinweis auf den Bereich „Lebenslauf“', $s === 200 && str_contains($html, 'name="felder[beruf_titel]"') && str_contains($html, 'bearbeiten Sie im Bereich „Lebenslauf“'));
    $token = $admin->csrf('/admin/texte/?seite=lebenslauf');
    [$s] = $admin->hole('/admin/texte/?seite=lebenslauf', ['felder' => ['beruf_titel' => 'Beruf <x>', 'kontakt_ort' => 'Salzburg'], 'csrf_token' => $token]);
    [, $seite] = (new Browser($BASIS))->hole('/lebenslauf/');
    pruefe('Überschrift und Ort aus „Texte“, escaped', $s === 303 && str_contains($seite, '<h2 id="cv-beruf">Beruf &lt;x&gt;</h2>') && str_contains($seite, '<li>Salzburg</li>'));

    // Ganzen Lebenslauf zurücksetzen
    $token = $admin->csrf('/admin/lebenslauf/');
    [$s, , $ort] = $admin->hole('/admin/lebenslauf/', ['zuruecksetzen' => '1', 'csrf_token' => $token]);
    pruefe('Zurücksetzen: Umleitung, Baustein gelöscht', $s === 303 && str_contains($ort, 'zurueckgesetzt=1') && $gespeichert() === null, "$s $ort");
    db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.lebenslauf.%"', ['p' => $seitenId]);
    [, $seite] = (new Browser($BASIS))->hole('/lebenslauf/');
    pruefe('danach wieder genau die Seite von vorher', main_roh($seite) === $fixture);

    // Speichern ohne Trägerseite: Fehlermeldung, Eingabe bleibt
    [, $html] = $admin->hole('/admin/lebenslauf/');
    $w = formularwerte($html);
    $w['name'] = 'Meine Eingabe XYZ';
    db_execute('UPDATE pages SET slug = "schlicht-weg" WHERE slug = "schlicht"');
    try {
        [$s, $html] = $admin->hole('/admin/lebenslauf/', $w + ['aktion' => 'speichern']);
    } finally {
        db_execute('UPDATE pages SET slug = "schlicht" WHERE slug = "schlicht-weg"');
    }
    pruefe('ohne Trägerseite: 200 mit Fehlermeldung, Eingabe bleibt im Formular', $s === 200 && str_contains($html, 'Speichern nicht möglich') && str_contains($html, 'value="Meine Eingabe XYZ"'), (string) $s);

    pruefe('alter Baustein der Seite „lebenslauf“ unverändert', $alterBaustein() === $altVorher);
} catch (RuntimeException $abbruch) {
    pruefe('Abbruch: ' . $abbruch->getMessage(), false);
    pruefe('alter Baustein der Seite „lebenslauf“ unverändert', $alterBaustein() === $altVorher);
} finally {
    $aufraeumen();
    db_execute('DELETE FROM users WHERE email IN ("lebenslauf-admin@bp-solutions.at", "lebenslauf-editor@bp-solutions.at")');
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
