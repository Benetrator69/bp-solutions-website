<?php
// php site/lokal/tests/admin_statistik_test.php  ·  Admin-Seite „Statistik“ über HTTP gegen den LOKALEN Server (Standard
// http://127.0.0.1:8090): Anmeldung, Rolle, alle vier Tabellen, Escaping, keine fremden Adressen, keine Herkunft/Geräte mehr.
// Zwei Testkonten mit Zufallspasswort (am Ende gelöscht); sichert die heutigen Zeilen von statistik_tage und stellt sie am Ende
// wieder her (nur lokale Testdatenbank, db_schutz.php).
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/statistik.php';
require __DIR__ . '/statistik_zustand.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

$heute = statistik_heute();
$vorher = zustand_sichern($heute);
$aufraeumen = static fn () => zustand_herstellen($heute, $vorher);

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
        preg_match('/^Location: (.+)$/mi', substr($antwort, 0, $kopfLaenge), $m);
        return [$status, substr($antwort, $kopfLaenge), trim($m[1] ?? '')];
    }
    public function anmelden(string $mail, string $passwort): void
    {
        [, $html] = $this->hole('/admin/login.php');
        preg_match('/name="csrf_token" value="([a-f0-9]+)"/', $html, $m);
        $this->hole('/admin/login.php', ['csrf_token' => $m[1] ?? '', 'email' => $mail, 'password' => $passwort]);
    }
}
db_execute('DELETE FROM users WHERE email IN ("statistik-admin@bp-solutions.at", "statistik-editor@bp-solutions.at")');
$pw = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("statistik-admin@bp-solutions.at", :h, "admin"), ("statistik-editor@bp-solutions.at", :h2, "editor")',
    ['h' => password_hash($pw, PASSWORD_DEFAULT), 'h2' => password_hash($pw, PASSWORD_DEFAULT)]);
try {
    db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$heute]);
    db_execute('INSERT INTO statistik_tage (tag, pfad, ereignis, anzahl) VALUES (?, "/start/", "aufruf", 3), (?, "-", "pdf", 1), (?, "<script>alert(1)</script>", "aufruf", 1)',
        [$heute, $heute, $heute]);

    [$s, , $ort] = (new Browser($BASIS))->hole('/admin/statistik/');
    pruefe('ohne Anmeldung: Umleitung zur Anmeldung', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");
    $editor = new Browser($BASIS);
    $editor->anmelden('statistik-editor@bp-solutions.at', $pw);
    [$s] = $editor->hole('/admin/statistik/');
    pruefe('Rolle editor: kein Zugang', $s === 303, (string) $s);
    $admin = new Browser($BASIS);
    $admin->anmelden('statistik-admin@bp-solutions.at', $pw);
    [$s, $html] = $admin->hole('/admin/statistik/');
    pruefe('Admin: Seite mit allen vier Tabellen', $s === 200 && substr_count($html, '<section class="panel statistik-block">') === 4, (string) $s);
    pruefe('Admin: Menüpunkt Statistik', str_contains($html, 'href="/admin/statistik/">Statistik</a>'));
    pruefe('Admin: Seite und Aktion erscheinen', str_contains($html, 'Start (/start/)') && preg_match('#<th scope="row">Lebenslauf-PDF abgerufen</th><td class="zahl"><span class="statistik-balken" style="width: \d+%"></span>[1-9]\d*</td>#', $html) === 1);   // Summe über 30 Tage: andere lokale Tage dürfen mitzählen
    pruefe('Admin: Seitenaufrufe der 30 Tage als Kennzahl', preg_match('#Seitenaufrufe \(30 Tage\) <strong>(\d+)</strong>#', $html, $m) === 1 && (int) $m[1] >= 4, $m[1] ?? '');
    pruefe('Admin: keine Besuche, Herkunft oder Geräte mehr', !str_contains($html, 'Besuche (30 Tage)') && !str_contains($html, 'Herkunft') && !str_contains($html, 'Handy'));
    pruefe('Admin: Werte aus der Datenbank escaped', !str_contains($html, '<script>alert(1)</script>') && str_contains($html, '&lt;script&gt;alert(1)&lt;/script&gt;'));
    pruefe('Admin: keine fremden Dienste (keine Adressen mit http/https in src/href)', preg_match('/(src|href)="https?:/', $html) === 0);
} finally {
    db_execute('DELETE FROM users WHERE email IN ("statistik-admin@bp-solutions.at", "statistik-editor@bp-solutions.at")');
    $aufraeumen();
}

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
