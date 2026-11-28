<?php
// Router für den PHP-Entwicklungsserver, NUR LOKAL:
//   php -S 127.0.0.1:8090 -t site site/lokal/router.php
// Schöne Adressen (/start/, /projekte/ …) und /api/public/…, /admin/… werden durchgereicht;
// gesperrt ist, was auch die .htaccess sperrt (.env.php, storage, vendor, SQL …).
declare(strict_types=1);
require __DIR__ . '/route.php';

[$art, $ziel, $abfrage] = schlicht_route($_SERVER['REQUEST_URI'] ?? '/', dirname(__DIR__)) + [2 => ''];

if ($art === 'serve') {
    return false; // eingebauter Server liefert die Datei bzw. führt index.php aus
}
if ($art === 'rewrite') {
    parse_str($abfrage, $_GET);
    $_SERVER['SCRIPT_NAME'] = $ziel;
    chdir(dirname(__DIR__) . dirname($ziel));
    require dirname(__DIR__) . $ziel;
    return true;
}
if ($art === 'redirect') {
    header('Location: ' . $ziel, true, 301);
    return true;
}
require dirname(__DIR__) . '/404.php';   // wie ErrorDocument 404 /404.php in der .htaccess (setzt Status 404 selbst)
return true;
