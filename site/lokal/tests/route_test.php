<?php
// Testskript ohne Framework: php site/lokal/tests/route_test.php  (Exit-Code 0 = alles grün)
declare(strict_types=1);
require __DIR__ . '/../route.php';

$root = sys_get_temp_dir() . '/schlicht-route-' . bin2hex(random_bytes(4));
foreach (['start', 'blog', 'projekte/marie', 'api/public/projects', 'admin', 'storage', 'vendor/x', 'database', 'lokal', 'app'] as $d) {
    mkdir("$root/$d", 0777, true);
}
foreach (['start/index.html', 'projekte/index.html', 'projekte/marie/index.html', 'api/public/projects/index.php',
          'admin/login.php', '.env.php', 'storage/a.txt', 'vendor/x/y.php', 'database/seed.sql', 'lokal/router.php',
          'assets.css', 'composer.json', 'package.json', 'blog/index.php', 'blog/beitrag.php', 'app/texte.php', 'index.html', 'lebenslauf.pdf'] as $f) {
    file_put_contents("$root/$f", 'x');
}

$failed = 0;
function expect(string $name, array $actual, array $expected): void {
    global $failed;
    if ($actual === $expected) { echo "ok   $name\n"; return; }
    $failed++;
    echo "FAIL $name\n  erwartet: " . json_encode($expected) . "\n  erhalten: " . json_encode($actual) . "\n";
}

expect('Startseite mit Schrägstrich', schlicht_route('/start/', $root), ['serve', '/start/index.html']);
expect('ohne Schrägstrich leitet um', schlicht_route('/start', $root), ['redirect', '/start/']);
expect('Umleitung behält Abfrage', schlicht_route('/projekte?x=1', $root), ['redirect', '/projekte/?x=1']);
expect('Unterseite', schlicht_route('/projekte/marie/', $root), ['serve', '/projekte/marie/index.html']);
expect('API-Ordner mit Abfrage', schlicht_route('/api/public/projects/?slug=marie', $root), ['serve', '/api/public/projects/index.php']);
expect('Admin-PHP direkt', schlicht_route('/admin/login.php', $root), ['serve', '/admin/login.php']);
expect('Datei', schlicht_route('/assets.css', $root), ['serve', '/assets.css']);
expect('.env.php gesperrt', schlicht_route('/.env.php', $root), ['notfound', '']);
expect('storage gesperrt', schlicht_route('/storage/a.txt', $root), ['notfound', '']);
expect('vendor gesperrt', schlicht_route('/vendor/x/y.php', $root), ['notfound', '']);
expect('SQL gesperrt', schlicht_route('/database/seed.sql', $root), ['notfound', '']);
expect('app gesperrt', schlicht_route('/app/texte.php', $root), ['notfound', '']);
expect('docs gesperrt (wie .htaccess)', schlicht_route('/docs/upload/aufbau.md', $root), ['notfound', '']);
expect('.rtf gesperrt (wie .htaccess)', schlicht_route('/notiz.rtf', $root), ['notfound', '']);
expect('.claude gesperrt (wie .htaccess)', schlicht_route('/.claude/launch.json', $root), ['notfound', '']);
expect('lokal gesperrt', schlicht_route('/lokal/router.php', $root), ['notfound', '']);
expect('composer gesperrt', schlicht_route('/composer.json', $root), ['notfound', '']);
expect('package.json gesperrt', schlicht_route('/package.json', $root), ['notfound', '']);
expect('Pfad mit ..', schlicht_route('/start/../.env.php', $root), ['notfound', '']);
expect('kodiertes ..', schlicht_route('/start/%2e%2e/.env.php', $root), ['notfound', '']);
expect('Blog-Liste', schlicht_route('/blog/', $root), ['serve', '/blog/index.php']);
expect('Blog-Artikel', schlicht_route('/blog/mein-text-2/', $root), ['rewrite', '/blog/beitrag.php', 'slug=mein-text-2']);
expect('Blog-Artikel ohne Schrägstrich', schlicht_route('/blog/mein-text', $root), ['redirect', '/blog/mein-text/']);
expect('Blog-Artikel ungültiger Kurzname', schlicht_route('/blog/Böse%20Sache/', $root), ['notfound', '']);
expect('Blog-Artikel mit Unterpfad', schlicht_route('/blog/a/b/', $root), ['notfound', '']);
expect('unbekannt', schlicht_route('/gibtsnicht/', $root), ['notfound', '']);
expect('Ordner ohne index', schlicht_route('/database/', $root), ['notfound', '']);

// Am Server gezählt: „/“ und /lebenslauf.pdf über PHP, sobald raum.php bzw. lebenslauf-pdf.php da sind (wie die .htaccess)
expect('Startseite ohne raum.php: index.html', schlicht_route('/', $root), ['serve', '/index.html']);
expect('PDF ohne lebenslauf-pdf.php: Datei', schlicht_route('/lebenslauf.pdf', $root), ['serve', '/lebenslauf.pdf']);
foreach (['raum.php', 'lebenslauf-pdf.php'] as $f) {
    file_put_contents("$root/$f", 'x');
}
expect('Startseite über raum.php', schlicht_route('/', $root), ['rewrite', '/raum.php', '']);
expect('Startseite mit Abfrage über raum.php', schlicht_route('/?kontakt=demo', $root), ['rewrite', '/raum.php', 'kontakt=demo']);
expect('PDF über lebenslauf-pdf.php', schlicht_route('/lebenslauf.pdf', $root), ['rewrite', '/lebenslauf-pdf.php', '']);
expect('/index.html bleibt direkt erreichbar', schlicht_route('/index.html', $root), ['serve', '/index.html']);
expect('Unterordner unverändert', schlicht_route('/start/', $root), ['serve', '/start/index.html']);

exec('rm -rf ' . escapeshellarg($root));
echo $failed === 0 ? "\nalle grün\n" : "\n$failed fehlgeschlagen\n";
exit($failed === 0 ? 0 : 1);
