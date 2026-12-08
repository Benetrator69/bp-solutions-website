<?php

declare(strict_types=1);

// /leseliste/ – Bücher aus dem Admin „Leseliste“ (app/leseliste.php), Seitentitel und Überschriften aus „Texte“
// (app/texte/leseliste.php); ohne Datenbank oder ohne Einträge „Die Leseliste folgt.“.
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/leseliste.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/leseliste.php';

$t = texte_laden('leseliste');
$eintraege = leseliste_laden();
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/leseliste/') . leseliste_seite_html($t, $eintraege) . schlicht_seite_ende();
