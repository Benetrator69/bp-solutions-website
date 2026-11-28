<?php

declare(strict_types=1);

// /start/ – Startseite der schlichten Version. Texte aus dem CMS (Admin „Texte“), sonst Vorgaben (app/texte/start.php);
// Projektkarten aus app/projekte.php (Tabelle projects, Status aus den Projektseiten).
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/projekte.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/start.php';

$t = texte_laden('start');
$karten = projekt_karten_laden();
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/start/') . start_seite_html($t, $karten) . schlicht_seite_ende();
