<?php

declare(strict_types=1);

// /kontakt/ – Texte aus dem CMS (app/texte/kontakt.php); das Formular selbst steuert assets/kontakt.js.
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/seite.php';
require_once __DIR__ . '/../app/seiten/kontakt.php';

$t = texte_laden('kontakt');
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/kontakt/', false, KONTAKT_KOPF) . kontakt_seite_html($t) . schlicht_seite_ende();
