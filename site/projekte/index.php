<?php

declare(strict_types=1);

// /projekte/ – Projektübersicht der schlichten Version. Texte aus dem CMS (app/texte/projekte.php), Karten aus app/projekte.php.
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/projekte.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/projekte.php';

$t = texte_laden('projekte');
$karten = projekt_karten_laden();
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/projekte/') . projekte_seite_html($t, $karten) . schlicht_seite_ende();
