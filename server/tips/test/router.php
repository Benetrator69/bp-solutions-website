<?php
// Router für den eingebauten PHP-Server: /api/public/tips/ wie auf dem Hoster auf index.php abbilden, sonst 404.
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if ($path === '/api/public/tips/' || $path === '/api/public/tips' || $path === '/') {
    require __DIR__ . '/../index.php';
    return true;
}
http_response_code(404);
echo 'not found';
