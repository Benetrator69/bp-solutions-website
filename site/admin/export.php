<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';

require_admin();

$payload = [
    'exported_at' => gmdate('c'),
    'settings' => get_settings(),
    'pages' => db_fetch_all('SELECT * FROM pages ORDER BY id'),
    'content_blocks' => db_fetch_all('SELECT * FROM content_blocks ORDER BY page_id, sort_order, id'),
    'services' => db_fetch_all('SELECT * FROM services ORDER BY sort_order, id'),
    'projects' => db_fetch_all('SELECT * FROM projects ORDER BY sort_order, id'),
    'media' => db_fetch_all('SELECT * FROM media ORDER BY id'),
    'project_media' => db_fetch_all('SELECT * FROM project_media ORDER BY project_id, sort_order'),
];

header('Content-Type: application/json; charset=utf-8');
header('Content-Disposition: attachment; filename="mini-cms-export-' . gmdate('Ymd-His') . '.json"');
header('X-Content-Type-Options: nosniff');
echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
