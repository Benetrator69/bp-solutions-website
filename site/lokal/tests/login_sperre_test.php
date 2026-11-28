<?php
// php site/lokal/tests/login_sperre_test.php  ·  Anmeldesperre je E-Mail+Herkunft und je Herkunft, ohne Klartext-IP, mit Verzögerung nach Fehlversuch.
// Nutzt Test-IPs (203.0.113.x) und Zufalls-E-Mails; Zählerdateien dieses Laufs werden am Ende gelöscht.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
function von(string $ip): void { $_SERVER['REMOTE_ADDR'] = $ip; }
function fehlversuche(string $mail, int $n): void { for ($i = 0; $i < $n; $i++) { record_login_failure($mail); } }

$dir = rtrim((string) app_config()['login_attempt_dir'], '/');
$vorher = glob($dir . '/*') ?: [];
$suffix = random_int(1, 250);
$ipA = "203.0.113.$suffix";
$ipB = '198.51.100.' . random_int(1, 250);
$ipC = '192.0.2.' . random_int(1, 250);
$opfer = 'opfer+' . bin2hex(random_bytes(4)) . '@bp-solutions.at';

try {
    // Sperre je Kombination E-Mail + Herkunft
    von($ipA);
    fehlversuche($opfer, 7);
    pruefe('7 Fehlversuche: noch nicht gesperrt', !login_is_rate_limited($opfer));
    fehlversuche($opfer, 1);
    pruefe('8 Fehlversuche: Kombination gesperrt', login_is_rate_limited($opfer));
    pruefe('andere E-Mail von gleicher Herkunft: frei', !login_is_rate_limited('andere+' . bin2hex(random_bytes(4)) . '@bp-solutions.at'));
    von($ipB);
    pruefe('gleiche E-Mail von anderer Herkunft: frei', !login_is_rate_limited($opfer));

    // Erfolg setzt die Zähler der Kombination zurück
    von($ipA);
    clear_login_failures($opfer);
    pruefe('nach Erfolg: Kombination wieder frei', !login_is_rate_limited($opfer));

    // Sperre je Herkunft
    von($ipC);
    for ($i = 0; $i < 19; $i++) { record_login_failure("streu$i+" . bin2hex(random_bytes(3)) . '@bp-solutions.at'); }
    pruefe('19 Fehlversuche einer Herkunft: noch frei', !login_is_rate_limited('neu+x@bp-solutions.at'));
    record_login_failure('streu19@bp-solutions.at');
    pruefe('20 Fehlversuche einer Herkunft: Herkunft gesperrt', login_is_rate_limited('neu+y@bp-solutions.at'));
    von($ipB);
    pruefe('andere Herkunft bleibt frei', !login_is_rate_limited('neu+y@bp-solutions.at'));

    // Datenschutz: keine Klartext-IP in Namen und Inhalten
    $neu = array_diff(glob($dir . '/*') ?: [], $vorher);
    $text = implode("\n", array_map(static fn (string $f): string => basename($f) . "\n" . file_get_contents($f), $neu));
    pruefe('Zählerdateien angelegt', count($neu) >= 4);
    pruefe('keine Klartext-IP in Dateien', !str_contains($text, $ipA) && !str_contains($text, $ipB) && !str_contains($text, $ipC));

    // Aufräumen: Dateien älter als 1 Tag verschwinden beim nächsten Fehlversuch
    $alt = $dir . '/alt-' . bin2hex(random_bytes(4)) . '.json';
    file_put_contents($alt, '[]');
    touch($alt, time() - 90000);
    von($ipB);
    record_login_failure('aufraeum@bp-solutions.at');
    pruefe('alte Zählerdatei aufgeräumt', !is_file($alt));

    // Verzögerung nach Fehlversuch
    $start = microtime(true);
    $ok = login_user('gibtsnicht+' . bin2hex(random_bytes(4)) . '@bp-solutions.at', 'falsch-' . bin2hex(random_bytes(4)));
    $dauer = microtime(true) - $start;
    pruefe('Fehlversuch: Antwort erst nach etwa 1 s', $ok === false && $dauer >= 0.9, sprintf('%.2f s', $dauer));
} finally {
    foreach (array_diff(glob($dir . '/*') ?: [], $vorher) as $f) { unlink($f); }
}
echo $fehler === 0 ? "ALLE OK\n" : "$fehler FEHLER\n";
exit($fehler === 0 ? 0 : 1);
