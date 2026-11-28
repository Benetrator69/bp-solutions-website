<?php

declare(strict_types=1);

// /arbeitsweise/ – Texte aus dem CMS (app/texte/arbeitsweise.php), Grundsätze aus der Tabelle services (app/leistungen.php).
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/leistungen.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/arbeitsweise.php';

$t = texte_laden('arbeitsweise');
$grundsaetze = leistungen_laden();
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/arbeitsweise/') . arbeitsweise_seite_html($t, $grundsaetze) . schlicht_seite_ende();
