<?php

declare(strict_types=1);

// „/“ (3D-Arbeitszimmer): liefert die index.html des Vite-Builds unverändert aus und zählt den Aufruf am Server (app/statistik.php).
// Aufruf über die RewriteRule „^$ raum.php“ in der .htaccess bzw. lokal/route.php; /index.html leitet die Upload-.htaccess auf / um.
// Keine eigenen Sicherheitskopfzeilen (wie bisher nur die aus der .htaccess); no-cache, weil die Datei auf gehashte Bündel verweist.
require_once __DIR__ . '/app/bootstrap.php';
require_once __DIR__ . '/app/statistik.php';

$datei = __DIR__ . '/index.html';
if (!is_file($datei)) {
    require __DIR__ . '/404.php';
    exit;
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('Content-Length: ' . (string) filesize($datei));   // Antwort ist damit vor dem Zählen vollständig, auch ohne PHP-FPM
statistik_beim_ende('aufruf', '/');
readfile($datei);
