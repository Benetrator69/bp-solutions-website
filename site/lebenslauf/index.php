<?php

declare(strict_types=1);

// /lebenslauf/ – Inhalt aus dem Admin „Lebenslauf“ (app/lebenslauf.php), Seitentitel und Überschriften aus „Texte“
// (app/texte/lebenslauf.php); ohne Datenbank die Vorgaben. Das PDF (/lebenslauf.pdf) ist eine eigene Datei.
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/lebenslauf.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/lebenslauf.php';

$t = texte_laden('lebenslauf');
$cv = lebenslauf_laden();
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/lebenslauf/') . lebenslauf_seite_html($t, $cv) . schlicht_seite_ende();
