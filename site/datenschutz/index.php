<?php

declare(strict_types=1);

// /datenschutz/ – Texte aus dem CMS (app/texte/datenschutz.php); Abschnitte und Sprungmarken (#ki-assistent u. a.) fest in
// app/recht.php, Rahmen und Inhaltsverzeichnis in app/seiten/recht.php.
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/recht.php';

$t = texte_laden('datenschutz');
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/datenschutz/') . datenschutz_seite_html($t) . schlicht_seite_ende();
