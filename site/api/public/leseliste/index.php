<?php

declare(strict_types=1);

// Öffentliche Leseliste für den 3D-Raum (web/src/reading-client.js): {"ok":true,"eintraege":[{typ, titel, autor, grund, link}]} (link ist '' ohne Link).
// Nur veröffentlichte Felder (nicht der englische Satz), kein Cookie (keine Sitzung), 60 s im Browser-Cache. Ohne Baustein oder bei
// nicht erreichbarer Datenbank eine leere Liste (der Raum zeigt dann „Die Leseliste folgt.“); die Ursache steht nur im Protokoll
// (app/leseliste.php), nie Inhalte. Nur GET (und HEAD).
require_once __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/leseliste.php';

if (!in_array(request_method(), ['GET', 'HEAD'], true)) {
    header('Allow: GET, HEAD');
    header('Cache-Control: no-store');
    json_response(['ok' => false, 'error' => 'method_not_allowed'], 405);
}
header('Cache-Control: public, max-age=60');
json_response(['ok' => true, 'eintraege' => leseliste_oeffentlich(leseliste_laden())]);
