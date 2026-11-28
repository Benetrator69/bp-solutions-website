<?php

declare(strict_types=1);

// Fehlerseite der schlichten Version: ErrorDocument 404 in der .htaccess, lokal über lokal/router.php.
// Setzt den Status selbst; bei PHP über FastCGI käme sonst je nach Server 200 an.
require_once __DIR__ . '/app/bootstrap.php';
require_once __DIR__ . '/app/texte.php';
require_once __DIR__ . '/app/seite.php';
require_once __DIR__ . '/app/seiten/nicht_gefunden.php';

http_response_code(404);
$t = texte_laden('nicht-gefunden');
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/404/', true) . nicht_gefunden_html($t) . schlicht_seite_ende();
