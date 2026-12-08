<?php
// php site/lokal/tests/login_konto_test.php  ·  Anmeldesperre je Konto über alle Herkünfte (R3, Übergabe 01.12.2026), ohne Datenbank.
// Nutzt Test-IPs (203.0.113.x / 198.51.100.x) und Zufalls-E-Mails; Zählerdateien dieses Laufs werden am Ende gelöscht.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
function von(string $ip): void { $_SERVER['REMOTE_ADDR'] = $ip; }

$dir = rtrim((string) app_config()['login_attempt_dir'], '/');
$vorher = glob($dir . '/*') ?: [];
$konto = 'konto+' . bin2hex(random_bytes(4)) . '@bp-solutions.at';

try {
    // Botnetz: jede Herkunft nur ein Fehlversuch, die Sperren je Herkunft greifen nie
    for ($i = 1; $i <= 29; $i++) { von("203.0.113.$i"); record_login_failure($konto); }
    von('198.51.100.7');
    pruefe('29 Fehlversuche über 29 Herkünfte: noch frei', !login_is_rate_limited($konto));
    von('203.0.113.30'); record_login_failure($konto);
    von('198.51.100.8');
    pruefe('30 Fehlversuche über wechselnde Herkünfte: Konto gesperrt, auch von neuer Herkunft', login_is_rate_limited($konto));
    pruefe('anderes Konto bleibt frei', !login_is_rate_limited('anders+' . bin2hex(random_bytes(4)) . '@bp-solutions.at'));
    pruefe('Groß-/Kleinschreibung und Leerzeichen zählen zum selben Konto', login_is_rate_limited('  ' . strtoupper($konto) . ' '));

    // Datenschutz: E-Mail nur als HMAC im Dateinamen
    $neu = array_diff(glob($dir . '/*') ?: [], $vorher);
    $namen = implode("\n", array_map('basename', $neu));
    pruefe('Kontodatei angelegt', count(glob($dir . '/konto-*.json') ?: []) >= 1);
    pruefe('keine Klartext-E-Mail in Dateinamen', !str_contains($namen, 'konto+') && !str_contains($namen, '@'));

    // Erfolgreiche Anmeldung setzt auch den Kontozähler zurück (sonst sperrt ein Angriff den Admin nach der Anmeldung weiter)
    clear_login_failures($konto);
    pruefe('nach Erfolg: Konto wieder frei', !login_is_rate_limited($konto));

    // Fenster: Versuche älter als 15 Minuten zählen nicht
    $datei = login_konto_file($konto);
    write_login_attempts($datei, array_fill(0, 30, time() - LOGIN_FENSTER - 5));
    pruefe('30 Versuche außerhalb des Fensters: frei', !login_is_rate_limited($konto));
} finally {
    foreach (array_diff(glob($dir . '/*') ?: [], $vorher) as $f) { unlink($f); }
}
echo $fehler === 0 ? "ALLE OK\n" : "$fehler FEHLER\n";
exit($fehler === 0 ? 0 : 1);
