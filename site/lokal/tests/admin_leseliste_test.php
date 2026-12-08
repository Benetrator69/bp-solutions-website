<?php
// php site/lokal/tests/admin_leseliste_test.php  ·  Admin „Leseliste“ über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090):
// Anmeldung, Rolle, CSRF, Bedienung ohne JavaScript (Neuer Eintrag, Speichern, Nach oben/unten, Entfernen, Typ ändern),
// Prüfregeln (auch Links), Ausgabe escaped bis in Seite und Endpunkt, englischer Satz bleibt unveröffentlicht.
// Zwei Testkonten werden mit Zufallspasswörtern angelegt und am Ende gelöscht; der Baustein wird danach wiederhergestellt.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/leseliste.php';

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

/** Felder des Hauptformulars (Name → Wert), wie ein Browser sie unverändert absenden würde (ohne Knöpfe; Auswahl: gewählte Option). */
function formularwerte(string $html): array
{
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $x = new DOMXPath($d);
    $werte = [];
    foreach ($x->query('//form[@class="texte-form"]//input[@name] | //form[@class="texte-form"]//textarea[@name]') as $n) {
        $werte[$n->getAttribute('name')] = $n->nodeName === 'textarea' ? $n->textContent : $n->getAttribute('value');
    }
    foreach ($x->query('//form[@class="texte-form"]//select[@name]') as $s) {
        $gewaehlt = $x->query('.//option[@selected]', $s)->item(0) ?? $x->query('.//option', $s)->item(0);
        $werte[$s->getAttribute('name')] = $gewaehlt?->getAttribute('value') ?? '';
    }
    return $werte;
}

$seitenId = texte_seiten_id();
$gespeichert = static fn (): ?array => ($z = db_fetch_one('SELECT content_json FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $seitenId, 'k' => LESELISTE_SCHLUESSEL])) === null ? null : json_decode((string) $z['content_json'], true);
$titel = static fn (): array => array_column($gespeichert()['eintraege'] ?? [], 'titel');
$gesichert = db_fetch_all('SELECT page_id, block_key, type, content_json, sort_order FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $seitenId, 'k' => LESELISTE_SCHLUESSEL]);
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key = :k', ['p' => $seitenId, 'k' => LESELISTE_SCHLUESSEL]);
/** Einen neuen Eintrag über das Formular anlegen (Werte des Formulars + ausgefüllter „Neuer Eintrag“-Kasten; Artikel bekommen einen Link). */
$neu = static function (Browser $b, string $titel, string $typ, array $mehr = []): array {
    [, $html] = $b->hole('/admin/leseliste/');
    $w = formularwerte($html);
    $w = array_replace($w, ['neu[typ]' => $typ, 'neu[titel]' => $titel, 'neu[autor]' => 'A. Autor', 'neu[grund]' => 'Kurz und gut.', 'neu[grund_en]' => '',
        'neu[link]' => $typ === 'artikel' ? 'https://example.org/' . rawurlencode($titel) : ''], $mehr);
    return $b->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
};

db_execute('DELETE FROM users WHERE email IN ("leseliste-admin@bp-solutions.at", "leseliste-editor@bp-solutions.at")');
$adminPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("leseliste-admin@bp-solutions.at", :h, "admin")', ['h' => password_hash($adminPasswort, PASSWORD_DEFAULT)]);
$editorPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("leseliste-editor@bp-solutions.at", :h, "editor")', ['h' => password_hash($editorPasswort, PASSWORD_DEFAULT)]);
$aufraeumen();

try {
    // Anmeldung und Rechte
    $gast = new Browser($BASIS);
    [$s, , $ort] = $gast->hole('/admin/leseliste/');
    pruefe('ohne Anmeldung: Umleitung zur Anmeldung', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");
    [$s] = $gast->hole('/admin/leseliste/', ['neu' => ['typ' => 'buch', 'titel' => 'X', 'autor' => 'Y', 'grund' => 'Z'], 'aktion' => 'speichern']);
    pruefe('ohne Anmeldung: POST abgewiesen, nichts gespeichert', $s === 303 && $gespeichert() === null);
    $editor = new Browser($BASIS);
    $editor->anmelden('leseliste-editor@bp-solutions.at', $editorPasswort);
    [$s] = $editor->hole('/admin/leseliste/');
    pruefe('Rolle editor: kein Zugang', $s === 303);

    $admin = new Browser($BASIS);
    $admin->anmelden('leseliste-admin@bp-solutions.at', $adminPasswort);
    [$s, $html] = $admin->hole('/admin/leseliste/');
    pruefe('Admin: Seite erreichbar', $s === 200 && str_contains($html, '<h1>Leseliste</h1>'), (string) $s);
    pruefe('Menü: genau ein Eintrag „Leseliste“, er führt hierher', substr_count($html, '>Leseliste</a>') >= 1 && substr_count($html, 'href="/admin/leseliste/">Leseliste</a>') === 1);
    $w = formularwerte($html);
    pruefe('Formular ohne Einträge: nur der Kasten „Neuer Eintrag“ mit Titel, Autor bzw. Quelle, Satz, englischem Satz, Link und Typ „Buch“; kein Statusfeld', array_keys($w) === ['csrf_token', 'neu[titel]', 'neu[autor]', 'neu[grund]', 'neu[grund_en]', 'neu[link]', 'neu[typ]'] && $w['neu[typ]'] === 'buch' && !str_contains($html, 'neu[status]'), (string) json_encode(array_keys($w)));
    pruefe('Hinweise: Einträge 0 von 30, leer, Link zu Texte → Leseliste', str_contains($html, '<legend>Einträge (0 von 30)</legend>') && str_contains($html, 'Noch kein Eintrag') && str_contains($html, 'href="/admin/texte/?seite=leseliste"'));
    $dom = new DOMDocument();
    @$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $xp = new DOMXPath($dom);
    $erster = $xp->query('//form[@class="texte-form"]//button[not(@type) or @type="submit"]')->item(0);
    pruefe('Enter speichert nur: erster Knopf des Formulars ist „speichern“ (unsichtbar, nicht per Tab erreichbar)', $erster instanceof DOMElement && $erster->getAttribute('value') === 'speichern' && $erster->getAttribute('class') === 'enter-speichert' && $erster->getAttribute('tabindex') === '-1');
    pruefe('Zeichenzähler und Höchstlänge je Feld (auch Link 300)', (bool) preg_match('/<input type="text" id="neu-titel" name="neu\[titel\]" maxlength="80" data-zaehler/', $html) && (bool) preg_match('/<textarea id="neu-grund" name="neu\[grund\]" maxlength="160" data-zaehler/', $html)
        && (bool) preg_match('/<input type="text" id="neu-link" name="neu\[link\]" maxlength="300" data-zaehler/', $html));
    pruefe('Typ-Auswahl: Buch (gewählt) und Artikel', str_contains($html, '<select id="neu-typ" name="neu[typ]"><option value="buch" selected>Buch</option><option value="artikel">Artikel</option></select>'));

    // CSRF
    [$s] = $admin->hole('/admin/leseliste/', array_replace($w, ['csrf_token' => '', 'neu[titel]' => 'Ohne Token']));
    pruefe('CSRF fehlt: 403, nichts gespeichert', $s === 403 && $gespeichert() === null, (string) $s);
    [$s] = $admin->hole('/admin/leseliste/', array_replace($w, ['csrf_token' => 'falsch', 'neu[titel]' => 'Falscher Token']));
    pruefe('CSRF falsch: 403, nichts gespeichert', $s === 403 && $gespeichert() === null, (string) $s);

    // Leer speichern: nichts gespeichert
    [$s, , $ort] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
    pruefe('leer speichern: Umleitung, nichts gespeichert', $s === 303 && str_contains($ort, 'gespeichert=1') && $gespeichert() === null, "$s $ort");

    // Artikel ohne Link: Pflichtfehler, nichts gespeichert (Eingabe bleibt)
    [$s, $antwort] = $neu($admin, 'Artikel ohne Link', 'artikel', ['neu[link]' => '']);
    pruefe('Artikel ohne Link: abgelehnt, nichts gespeichert', $s === 200 && str_contains($antwort, 'Bitte ausfüllen.') && $gespeichert() === null, (string) $s);

    // Einträge anlegen (Typen gemischt) → nach Typ geordnet
    [$s, , $ort] = $neu($admin, 'Buch A', 'buch', ['neu[grund_en]' => 'Worth reading.', 'neu[link]' => 'https://example.org/buch-a']);
    $g = $gespeichert();
    pruefe('Neuer Eintrag: gespeichert als ein Baustein, Version 1, Umleitung', $s === 303 && str_ends_with($ort, '/admin/leseliste/?gespeichert=1') && ($g['version'] ?? null) === 1 && $titel() === ['Buch A']
        && db_fetch_one('SELECT type FROM content_blocks WHERE page_id = :p AND block_key = "schlicht.leseliste-inhalt"', ['p' => $seitenId])['type'] === 'json', "$s $ort");
    pruefe('Eintrag vollständig gespeichert (Typ, englischer Satz, Link)', ($g['eintraege'][0] ?? null) === ['typ' => 'buch', 'titel' => 'Buch A', 'autor' => 'A. Autor', 'grund' => 'Kurz und gut.', 'grund_en' => 'Worth reading.', 'link' => 'https://example.org/buch-a']);
    $neu($admin, 'Artikel B', 'artikel');
    $neu($admin, 'Buch C', 'buch');
    $neu($admin, 'Artikel D', 'artikel');
    $neu($admin, 'Buch E', 'buch');
    pruefe('nach Typ geordnet (Bücher, dann Artikel), neue Einträge am Ende ihres Typs', $titel() === ['Buch A', 'Buch C', 'Buch E', 'Artikel B', 'Artikel D'], implode(',', $titel()));
    [, $seite] = (new Browser($BASIS))->hole('/leseliste/');
    pruefe('öffentliche Seite: Gruppen und Reihenfolge', strpos($seite, '>Bücher</h2>') < strpos($seite, 'Buch A') && strpos($seite, 'Buch A') < strpos($seite, 'Buch C') && strpos($seite, 'Buch E') < strpos($seite, '>Artikel</h2>')
        && strpos($seite, '>Artikel</h2>') < strpos($seite, 'Artikel B') && strpos($seite, 'Artikel B') < strpos($seite, 'Artikel D') && !str_contains($seite, 'Worth reading') && !str_contains($seite, 'Die Leseliste folgt.'));
    pruefe('öffentliche Seite: Links als https, neuer Tab, noopener noreferrer; Buch ohne Link ohne Link', str_contains($seite, '<h3><a href="https://example.org/buch-a" target="_blank" rel="noopener noreferrer">Buch A</a></h3>')
        && str_contains($seite, '<a href="https://example.org/Artikel%20B" target="_blank" rel="noopener noreferrer">Artikel B</a>') && str_contains($seite, '<h3>Buch C</h3>'));
    [, $api] = (new Browser($BASIS))->hole('/api/public/leseliste/');
    $antwort = json_decode($api, true);
    pruefe('Endpunkt: fünf Einträge mit typ, titel, autor, grund, link; englischer Satz unveröffentlicht', count($antwort['eintraege'] ?? []) === 5 && array_keys($antwort['eintraege'][0]) === ['typ', 'titel', 'autor', 'grund', 'link']
        && $antwort['eintraege'][0]['link'] === 'https://example.org/buch-a' && $antwort['eintraege'][1]['link'] === '' && !str_contains($api, 'Worth reading') && !str_contains($api, 'grund_en'), $api);

    // Knöpfe
    [, $html] = $admin->hole('/admin/leseliste/?gespeichert=1');
    $dom = new DOMDocument();
    @$dom->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $xp = new DOMXPath($dom);
    $gesperrt = static fn (string $wert): bool => $xp->query('//button[@value="' . $wert . '"][@disabled]')->length === 1;
    $frei = static fn (string $wert): bool => $xp->query('//button[@value="' . $wert . '"]')->length === 1 && $xp->query('//button[@value="' . $wert . '"][@disabled]')->length === 0;
    pruefe('Nach oben/unten nur innerhalb des Typs: Typanfang ohne „Nach oben“, Typende ohne „Nach unten“ (Bücher 0 bis 2, Artikel 3 bis 4)',
        $gesperrt('hoch:0') && $gesperrt('runter:2') && $gesperrt('hoch:3') && $gesperrt('runter:4') && $frei('hoch:1') && $frei('hoch:2') && $frei('runter:0') && $frei('runter:1') && $frei('runter:3') && $frei('hoch:4'));
    $entfernen = $xp->query('//button[@value="entfernen:0"]')->item(0);
    pruefe('Entfernen mit Rückfrage', $entfernen instanceof DOMElement && str_starts_with($entfernen->getAttribute('onclick'), 'return confirm("„Eintrag 1: Buch A“ entfernen?'), $entfernen?->getAttribute('onclick') ?? '');
    $w = formularwerte($html);
    pruefe('Formular zeigt die Einträge mit Typ und Link', ($w['e[1][titel]'] ?? '') === 'Buch C' && ($w['e[1][typ]'] ?? '') === 'buch' && ($w['e[3][typ]'] ?? '') === 'artikel' && ($w['e[0][grund_en]'] ?? '') === 'Worth reading.'
        && ($w['e[0][link]'] ?? '') === 'https://example.org/buch-a' && ($w['e[3][link]'] ?? '') === 'https://example.org/Artikel%20B');
    [$s, , $ort] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'hoch:1']);
    pruefe('Nach oben: C vor A, Umleitung an die Liste', $s === 303 && str_ends_with($ort, '/admin/leseliste/?gespeichert=1#eintraege') && $titel() === ['Buch C', 'Buch A', 'Buch E', 'Artikel B', 'Artikel D'], "$s $ort " . implode(',', $titel()));
    [, $html] = $admin->hole('/admin/leseliste/');
    $admin->hole('/admin/leseliste/', formularwerte($html) + ['aktion' => 'runter:3']);
    pruefe('Nach unten: Artikel B hinter Artikel D', $titel() === ['Buch C', 'Buch A', 'Buch E', 'Artikel D', 'Artikel B'], implode(',', $titel()));
    [, $html] = $admin->hole('/admin/leseliste/');
    $admin->hole('/admin/leseliste/', formularwerte($html) + ['aktion' => 'runter:2']);
    pruefe('Nach unten über die Typgrenze (von Hand gesendet) ändert nichts', $titel() === ['Buch C', 'Buch A', 'Buch E', 'Artikel D', 'Artikel B'], implode(',', $titel()));

    // Typ ändern: wechselt die Gruppe (Artikel brauchen einen Link)
    [, $html] = $admin->hole('/admin/leseliste/');
    $w = formularwerte($html);
    $w['e[0][typ]'] = 'artikel';   // Buch C, ohne Link
    [$s, $antwort] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
    pruefe('Typ auf Artikel ohne Link: abgelehnt, nichts geändert', $s === 200 && str_contains($antwort, 'Bitte ausfüllen.') && $titel() === ['Buch C', 'Buch A', 'Buch E', 'Artikel D', 'Artikel B'], implode(',', $titel()));
    $w['e[0][link]'] = 'https://example.org/c';
    [$s] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
    pruefe('Typ auf Artikel mit Link: „Buch C“ steht jetzt am Anfang der Gruppe „Artikel“', $s === 303 && $titel() === ['Buch A', 'Buch E', 'Buch C', 'Artikel D', 'Artikel B'], implode(',', $titel()));
    [, $html] = $admin->hole('/admin/leseliste/');
    $w = formularwerte($html);
    $w['e[4][typ]'] = 'buch';   // Artikel B, behält seinen Link (bei Büchern erlaubt)
    [$s] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
    pruefe('Typ auf Buch: „Artikel B“ steht jetzt am Ende der Gruppe „Bücher“', $s === 303 && $titel() === ['Buch A', 'Buch E', 'Artikel B', 'Buch C', 'Artikel D'], implode(',', $titel()));

    // Entfernen
    [, $html] = $admin->hole('/admin/leseliste/');
    $admin->hole('/admin/leseliste/', formularwerte($html) + ['aktion' => 'entfernen:1']);
    pruefe('Entfernen: Buch E weg, Rest bleibt', $titel() === ['Buch A', 'Artikel B', 'Buch C', 'Artikel D'], implode(',', $titel()));

    // Prüfregeln: nichts gespeichert, Eingabe bleibt im Formular (Eintrag 0 und 1 sind Bücher, 2 und 3 Artikel)
    $vorher = $gespeichert();
    [, $html] = $admin->hole('/admin/leseliste/');
    $w = formularwerte($html);
    [$s, $antwort] = $admin->hole('/admin/leseliste/', array_replace($w, ['e[0][titel]' => '', 'e[1][autor]' => str_repeat('a', 61), 'e[2][grund]' => str_repeat('g', 161), 'e[2][typ]' => 'fertig', 'e[3][titel]' => 'Meine Eingabe XYZ', 'e[3][link]' => 'javascript:alert(1)']) + ['aktion' => 'speichern']);
    pruefe('Fehler: 200, Meldung, nichts gespeichert', $s === 200 && str_contains($antwort, 'Bitte die markierten Felder prüfen') && $gespeichert() === $vorher, (string) $s);
    pruefe('Fehler am Feld: Pflicht, Höchstlänge, Typ, Link', str_contains($antwort, 'Bitte ausfüllen.') && str_contains($antwort, 'Höchstens 60 Zeichen.') && str_contains($antwort, 'Höchstens 160 Zeichen.') && str_contains($antwort, 'Bitte Buch oder Artikel wählen.')
        && str_contains($antwort, h(LESELISTE_LINK_MELDUNG)) && str_contains($antwort, 'aria-invalid="true"'));
    pruefe('Eingabe bleibt im Formular (auch der abgelehnte Link, als Text escaped)', str_contains($antwort, 'value="Meine Eingabe XYZ"') && str_contains($antwort, 'value="javascript:alert(1)"'));
    foreach (['http://example.org/x', 'https://user:geheim@example.org/', 'https://example.org/a b', 'https://example.org/' . str_repeat('a', 281), 'https://example.org/ä'] as $link) {
        [$s, $antwort] = $admin->hole('/admin/leseliste/', array_replace($w, ['e[3][link]' => $link]) + ['aktion' => 'speichern']);
        pruefe('Link abgelehnt: ' . substr($link, 0, 40), $s === 200 && (str_contains($antwort, h(LESELISTE_LINK_MELDUNG)) || str_contains($antwort, 'Höchstens 300 Zeichen.')) && $gespeichert() === $vorher, (string) $s);
    }
    $viele = $w;
    for ($i = 0; $i < 27; $i++) { $viele["e[" . (4 + $i) . "][titel]"] = "Extra $i"; $viele["e[" . (4 + $i) . "][autor]"] = 'A'; $viele["e[" . (4 + $i) . "][grund]"] = 'G'; $viele["e[" . (4 + $i) . "][typ]"] = 'buch'; }
    [$s, $antwort] = $admin->hole('/admin/leseliste/', $viele + ['aktion' => 'speichern']);
    pruefe('31 Einträge: Fehler für die ganze Liste, nichts gespeichert', $s === 200 && str_contains($antwort, 'Höchstens 30 Einträge.') && $gespeichert() === $vorher, (string) $s);

    // Angriffstexte: gespeichert als Text, überall escaped
    $neu($admin, '<script>alert(1)</script>', 'artikel', ['neu[autor]' => '"><img src=x onerror=alert(1)>', 'neu[grund]' => "Zeile 1\nZeile 2 & <b>fett</b>", 'neu[link]' => 'https://example.org/x?a=1&b=2']);
    $g = $gespeichert();
    $angriff = array_values(array_filter($g['eintraege'] ?? [], static fn (array $e): bool => str_starts_with($e['titel'], '<script>')))[0] ?? [];
    pruefe('Angriffstext als Text gespeichert, Zeilenumbruch zu Leerzeichen', ($angriff['titel'] ?? '') === '<script>alert(1)</script>' && ($angriff['grund'] ?? '') === 'Zeile 1 Zeile 2 & <b>fett</b>', (string) json_encode($angriff));
    [, $html] = $admin->hole('/admin/leseliste/');
    pruefe('Admin: escaped', str_contains($html, 'value="&lt;script&gt;alert(1)&lt;/script&gt;"') && !str_contains($html, '<script>alert') && !str_contains($html, '<img src=x'));
    [, $seite] = (new Browser($BASIS))->hole('/leseliste/');
    pruefe('Seite: escaped, Link mit &amp; im Attribut, keine Skripte oder Bilder aus Eingaben', str_contains($seite, '<h3><a href="https://example.org/x?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">&lt;script&gt;alert(1)&lt;/script&gt;</a></h3>')
        && str_contains($seite, '<p>Zeile 1 Zeile 2 &amp; &lt;b&gt;fett&lt;/b&gt;</p>') && !str_contains($seite, '<script>alert') && !str_contains($seite, '<img src=x') && !str_contains($seite, '<b>fett'));

    // Alle entfernen → Baustein weg, „Die Leseliste folgt.“
    for ($i = 0; $i < 10 && $gespeichert() !== null; $i++) {
        [, $html] = $admin->hole('/admin/leseliste/');
        $admin->hole('/admin/leseliste/', formularwerte($html) + ['aktion' => 'entfernen:0']);
    }
    [, $seite] = (new Browser($BASIS))->hole('/leseliste/');
    pruefe('Letzter Eintrag entfernt: Baustein gelöscht, Seite zeigt „Die Leseliste folgt.“', $gespeichert() === null && str_contains($seite, 'Die Leseliste folgt.'));

    // Beschädigter Stand: Hinweis im Admin, Speichern ersetzt ihn
    db_execute('INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, "json", :j, 0)', ['p' => $seitenId, 'k' => LESELISTE_SCHLUESSEL, 'j' => '{"version":9,"eintraege":[]}']);
    [, $html] = $admin->hole('/admin/leseliste/');
    pruefe('beschädigter Stand: Hinweis im Admin', str_contains($html, 'Die gespeicherte Leseliste ist beschädigt'));
    $neu($admin, 'Neustart', 'buch');
    pruefe('Speichern ersetzt den beschädigten Stand', $titel() === ['Neustart'] && ($gespeichert()['version'] ?? null) === 1);
    $aufraeumen();

    // Trägerseite fehlt
    [, $html] = $admin->hole('/admin/leseliste/');
    $w = array_replace(formularwerte($html), ['neu[titel]' => 'Meine Eingabe XYZ', 'neu[autor]' => 'A', 'neu[grund]' => 'G']);
    db_execute('UPDATE pages SET slug = "schlicht-weg" WHERE slug = "schlicht"');
    try {
        [$s, $html] = $admin->hole('/admin/leseliste/', $w + ['aktion' => 'speichern']);
    } finally {
        db_execute('UPDATE pages SET slug = "schlicht" WHERE slug = "schlicht-weg"');
    }
    pruefe('ohne Trägerseite: 200 mit Fehlermeldung, Eingabe bleibt im Formular', $s === 200 && str_contains($html, 'Speichern nicht möglich') && str_contains($html, 'value="Meine Eingabe XYZ"'), (string) $s);
} catch (RuntimeException $abbruch) {
    pruefe('Abbruch: ' . $abbruch->getMessage(), false);
} finally {
    $aufraeumen();
    foreach ($gesichert as $z) {
        db_execute('INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order) VALUES (:p, :k, :t, :j, :s)',
            ['p' => $z['page_id'], 'k' => $z['block_key'], 't' => $z['type'], 'j' => $z['content_json'], 's' => $z['sort_order']]);
    }
    db_execute('DELETE FROM users WHERE email IN ("leseliste-admin@bp-solutions.at", "leseliste-editor@bp-solutions.at")');
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
