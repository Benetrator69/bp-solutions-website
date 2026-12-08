<?php
// php site/lokal/tests/seiten_ohne_db_test.php  ·  Datenbank nicht erreichbar: jede PHP-Seite der schlichten Version zeigt die
// Vorgaben bzw. Rückfallwerte, ohne Fehlermeldung. Läuft in einer Kopie von app/ und den Seitenordnern mit eigener .env.php
// (nur Testwerte, nicht erreichbarer Datenbankserver); die echte .env.php wird weder gelesen noch kopiert.
declare(strict_types=1);

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$site = realpath(__DIR__ . '/../..');
$tmp = sys_get_temp_dir() . '/seiten-ohne-db-' . bin2hex(random_bytes(4));
mkdir($tmp, 0777, true);
foreach (['app', 'start', 'projekte', 'arbeitsweise', 'lebenslauf', 'kontakt', 'blog', 'impressum', 'datenschutz', 'leseliste', 'api'] as $ordner) {
    exec('cp -R ' . escapeshellarg("$site/$ordner") . ' ' . escapeshellarg("$tmp/$ordner"));
}
copy("$site/404.php", "$tmp/404.php");
@unlink("$tmp/app/.env.php");
@unlink("$tmp/.env.php");
file_put_contents("$tmp/.env.php", "<?php\nreturn ['db_host' => 'db-nicht-erreichbar.invalid', 'db_name' => 'test', 'db_user' => 'test', 'db_pass' => 'test'];\n");

$seiten = [
    'start/index.php' => 'Ich möchte KI sinnvoll einsetzen.',
    'projekte/index.php' => '<p class="status">Erhältlich</p>',
    'projekte/marie/index.php' => 'Marie ist erhältlich.',
    'projekte/fitwake/index.php' => '<h1>FitWake</h1>',
    'projekte/stundenaufzeichnung/index.php' => '<h1>Stundenaufzeichnung</h1>',
    'projekte/lernapp/index.php' => '<h1>LernApp</h1>',
    'arbeitsweise/index.php' => '<li><h3>Erst verstehen, dann bauen</h3>',
    'lebenslauf/index.php' => '<h3>Demo &amp; Stock Specialist</h3>',
    'leseliste/index.php' => '<p class="lead">Die Leseliste folgt.</p>',
    'kontakt/index.php' => '<h1>Schreiben Sie mir.</h1>',
    'blog/index.php' => 'Eigene Artikel und Hinweise auf Beiträge, die anderswo erschienen sind.',
    'impressum/index.php' => '<p>GISA-Zahl: 40092027</p>',
    'datenschutz/index.php' => '<div class="recht-abschnitt" id="ki-assistent">',
    '404.php' => '<h1>Seite nicht gefunden</h1>',
];
foreach ($seiten as $datei => $vorgabe) {
    $p = proc_open([PHP_BINARY, "$tmp/$datei"], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $rohre, $tmp, ['PATH' => (string) getenv('PATH')]);
    $aus = (string) stream_get_contents($rohre[1]);
    $err = (string) stream_get_contents($rohre[2]);
    $code = proc_close($p);
    pruefe("$datei: <main> mit Vorgabe", str_contains($aus, '<main id="inhalt">') && str_contains($aus, $vorgabe), substr($aus, 0, 200));
    pruefe("$datei: keine PHP-Warnung, kein Fehlertext", !preg_match('/Warning|Fatal|Notice|Deprecated|Stack trace|SQLSTATE/i', $aus . $err), $aus . $err);
    pruefe("$datei: Datenbankzugriff gescheitert und ohne Inhalte protokolliert", str_contains($aus . $err, 'Datenbank nicht erreichbar'));
    pruefe("$datei: Exit-Code 0", $code === 0, (string) $code);
}

// Öffentlicher Endpunkt der Leseliste ohne Datenbank: leere Liste, kein Fehlertext, Ursache nur als fester Satz im Protokoll
$p = proc_open([PHP_BINARY, "$tmp/api/public/leseliste/index.php"], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $rohre, $tmp, ['PATH' => (string) getenv('PATH')]);
$aus = (string) stream_get_contents($rohre[1]);
$err = (string) stream_get_contents($rohre[2]);
$code = proc_close($p);
pruefe('api/public/leseliste: leere Liste ohne Datenbank', str_contains($aus, '{"ok":true,"eintraege":[]}') && !preg_match('/Warning|Fatal|Notice|Deprecated|Stack trace|SQLSTATE/i', $aus . $err)
    && str_contains($aus . $err, 'Leseliste: Datenbank nicht erreichbar') && $code === 0, $aus . $err);

// Datenbankserver antwortet nicht (Verbindung hängt statt sofort zu scheitern): Seite darf nicht bis zum Timeout je Abfrage warten.
// 10.255.255.1 ist nicht routbar; der Aufbau hängt dort (alter Stand: ~30 s je Versuch, auf /start/ bis zu 6 Versuche).
file_put_contents("$tmp/.env.php", "<?php\nreturn ['db_host' => '10.255.255.1', 'db_name' => 'test', 'db_user' => 'test', 'db_pass' => 'test'];\n");
foreach (['start/index.php' => 'Ich möchte KI sinnvoll einsetzen.', 'projekte/index.php' => '<p class="status">Erhältlich</p>', 'lebenslauf/index.php' => '<h3>Demo &amp; Stock Specialist</h3>'] as $datei => $vorgabe) {
    $start = microtime(true);
    $p = proc_open([PHP_BINARY, "$tmp/$datei"], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $rohre, $tmp, ['PATH' => (string) getenv('PATH')]);
    stream_set_blocking($rohre[1], false);
    stream_set_blocking($rohre[2], false);
    $aus = '';
    $abgebrochen = false;
    while (true) {
        $aus .= (string) stream_get_contents($rohre[1]);
        stream_get_contents($rohre[2]);
        if (!proc_get_status($p)['running']) { break; }
        if (microtime(true) - $start > 45) { proc_terminate($p, 9); $abgebrochen = true; break; }
        usleep(50000);
    }
    $aus .= (string) stream_get_contents($rohre[1]);
    proc_close($p);
    $dauer = microtime(true) - $start;
    printf("     %s: %.1f s\n", $datei, $dauer);
    pruefe("$datei (Host antwortet nicht): höchstens 8 s", !$abgebrochen && $dauer <= 8.0, sprintf('%.1f s%s', $dauer, $abgebrochen ? ' (abgebrochen)' : ''));
    pruefe("$datei (Host antwortet nicht): <main> mit Vorgabe", str_contains($aus, '<main id="inhalt">') && str_contains($aus, $vorgabe), substr($aus, 0, 200));
}

exec('rm -rf ' . escapeshellarg($tmp));
echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
