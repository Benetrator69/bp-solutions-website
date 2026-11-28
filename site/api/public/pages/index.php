<?php

declare(strict_types=1);

require_once __DIR__ . '/../../../app/bootstrap.php';

$slug = slugify((string) ($_GET['slug'] ?? 'home'));
$page = get_page_by_slug($slug, true);

if ($page === null) {
    json_response(['ok' => false, 'error' => 'Page not found'], 404);
}

json_response([
    'ok' => true,
    'page' => $page,
]);
