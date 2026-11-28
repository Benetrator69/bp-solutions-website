<?php

declare(strict_types=1);

// /lebenslauf.pdf: liefert site/lebenslauf.pdf aus und zählt den Abruf am Server (app/statistik.php, Ereignis „pdf“; HEAD-Prüfungen
// des Raums zählen nicht). Aufruf über die RewriteRule „^lebenslauf\.pdf$ lebenslauf-pdf.php“ in der .htaccess bzw. lokal/route.php.
require_once __DIR__ . '/app/bootstrap.php';
require_once __DIR__ . '/app/lebenslauf_pdf.php';
require_once __DIR__ . '/app/statistik.php';

$datei = __DIR__ . '/lebenslauf.pdf';
if (!lebenslauf_pdf_vorhanden($datei)) {
    require __DIR__ . '/404.php';
    exit;
}
header('Content-Type: application/pdf');
header('Content-Length: ' . (string) filesize($datei));
header('Cache-Control: no-cache');
statistik_beim_ende('pdf');
readfile($datei);
