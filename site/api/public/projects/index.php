<?php

declare(strict_types=1);

require_once __DIR__ . '/../../../app/bootstrap.php';

$slug = isset($_GET['slug']) ? slugify((string) $_GET['slug']) : null;
$projects = public_projects($slug);

if ($slug !== null && count($projects) === 0) {
    json_response(['ok' => false, 'error' => 'Project not found'], 404);
}

json_response([
    'ok' => true,
    'projects' => $projects,
]);
