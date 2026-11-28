<?php

declare(strict_types=1);

// Öffentliche Blog-Einträge (nur veröffentlicht). ?slug=<kurzname> liefert einen Artikel mit gesäubertem HTML.
require_once __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/blog.php';

if (isset($_GET['slug'])) {
    $post = blog_oeffentlich_eins(slugify((string) $_GET['slug']));
    if ($post === null) {
        json_response(['ok' => false, 'error' => 'Post not found'], 404);
    }
    json_response(['ok' => true, 'post' => blog_oeffentlich_form($post, true)]);
}

json_response(['ok' => true, 'posts' => array_map(static fn (array $p): array => blog_oeffentlich_form($p, false), blog_oeffentlich())]);
