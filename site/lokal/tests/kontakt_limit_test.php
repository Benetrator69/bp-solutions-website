<?php

declare(strict_types=1);

// php site/lokal/tests/kontakt_limit_test.php  ·  Versandlimit des Kontaktformulars hält auch bei gleichzeitigen Anfragen (ohne Datenbank)
// Der Endpunkt läuft beim Laden sofort los; darum wird nur die Zählerfunktion aus seinem Quelltext geladen.
const CONTACT_LIMIT_PER_VISITOR = 3;
const CONTACT_LIMIT_PER_DAY = 40;
const CONTACT_WINDOW_SECONDS = 600;

$arbeiter = ($argv[1] ?? '') === 'arbeiter';
define('APP_ROOT', $arbeiter ? $argv[2] : sys_get_temp_dir() . '/kontakt-limit-test-' . bin2hex(random_bytes(4)));
$quelle = (string) file_get_contents(__DIR__ . '/../../api/public/contact/index.php');
eval(substr($quelle, (int) strpos($quelle, 'function contact_limit_reached')));

if ($arbeiter) {
    while (microtime(true) < (float) $argv[4]) {
        // alle starten im selben Augenblick
    }
    echo contact_limit_reached([], $argv[3]) ? '1' : '0';
    exit;
}

mkdir(APP_ROOT . '/storage', 0700, true);
contact_limit_reached([], '192.0.2.1');   // Ordner und Salz einmal anlegen

$meiste = 0;
for ($runde = 0; $runde < 15; $runde++) {
    $start = microtime(true) + 0.4;
    $laeufe = [];
    for ($i = 0; $i < 24; $i++) {
        $laeufe[] = proc_open([PHP_BINARY, __FILE__, 'arbeiter', APP_ROOT, "198.51.100.$runde", (string) $start], [1 => ['pipe', 'w']], $rohre);
        $ausgaben[$runde][] = $rohre[1];
    }
    $frei = 0;
    foreach ($ausgaben[$runde] as $i => $rohr) {
        $frei += stream_get_contents($rohr) === '0' ? 1 : 0;
        proc_close($laeufe[$i]);
    }
    $meiste = max($meiste, $frei);
    array_map('unlink', glob(APP_ROOT . '/storage/contact-rate/day-*') ?: []);   // jede Runde prüft nur das Besucherlimit
}
$ok = $meiste === CONTACT_LIMIT_PER_VISITOR;
echo ($ok ? 'ok   ' : 'FAIL ') . "höchstens 3 von 24 gleichzeitigen Anfragen einer Herkunft (beobachtet: $meiste)\n";

array_map('unlink', glob(APP_ROOT . '/storage/contact-rate/*') ?: []);
rmdir(APP_ROOT . '/storage/contact-rate');
rmdir(APP_ROOT . '/storage');
rmdir(APP_ROOT);
exit($ok ? 0 : 1);
