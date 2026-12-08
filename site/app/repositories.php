<?php

declare(strict_types=1);

function get_settings(): array
{
    $rows = db_fetch_all('SELECT setting_key, setting_value_json FROM settings ORDER BY setting_key');
    $settings = [];

    foreach ($rows as $row) {
        $settings[$row['setting_key']] = decode_json_array($row['setting_value_json']);
    }

    return $settings;
}

// R4 (Übergabe 01.12.2026): Nur diese Gruppen sind öffentlich (/api/public/site/). Neue Settings, z. B. Schlüssel,
// werden so nie automatisch ausgeliefert. Das Frontend liest davon nur site.email (cms.js, assets/schlicht.js).
const OEFFENTLICHE_SETTINGS = ['site', 'seo', 'legal'];

function oeffentliche_settings(array $settings): array
{
    return array_intersect_key($settings, array_flip(OEFFENTLICHE_SETTINGS));
}

function get_page_by_slug(string $slug, bool $publishedOnly = true): ?array
{
    $sql = 'SELECT * FROM pages WHERE slug = :slug';
    if ($publishedOnly) {
        $sql .= ' AND status = "published"';
    }
    $sql .= ' LIMIT 1';

    $page = db_fetch_one($sql, ['slug' => $slug]);
    if ($page === null) {
        return null;
    }

    $blocks = db_fetch_all(
        'SELECT block_key, type, content_json, sort_order FROM content_blocks WHERE page_id = :page_id ORDER BY sort_order, id',
        ['page_id' => (int) $page['id']]
    );

    $page['blocks'] = [];
    foreach ($blocks as $block) {
        $page['blocks'][$block['block_key']] = [
            'type' => $block['type'],
            'content' => decode_json_array($block['content_json']),
            'sort_order' => (int) $block['sort_order'],
        ];
    }

    return $page;
}

function public_services(): array
{
    return db_fetch_all(
        'SELECT id, title, label, description, sort_order FROM services WHERE status = "published" ORDER BY sort_order, id'
    );
}

function public_projects(?string $slug = null): array
{
    $where = 'WHERE p.status = "published"';
    $params = [];
    if ($slug !== null) {
        $where .= ' AND p.slug = :slug';
        $params['slug'] = $slug;
    }

    $projects = db_fetch_all(
        'SELECT p.*, m.file_path AS cover_file_path, m.alt_text AS cover_alt_text, m.caption AS cover_caption
         FROM projects p
         LEFT JOIN media m ON m.id = p.cover_media_id
         ' . $where . '
         ORDER BY p.sort_order, p.id',
        $params
    );

    foreach ($projects as &$project) {
        $project['gallery'] = db_fetch_all(
            'SELECT m.id, m.file_path, m.alt_text, m.caption, pm.sort_order
             FROM project_media pm
             INNER JOIN media m ON m.id = pm.media_id
             WHERE pm.project_id = :project_id
             ORDER BY pm.sort_order, m.id',
            ['project_id' => (int) $project['id']]
        );
    }

    return $projects;
}

function admin_counts(): array
{
    $count = static function (string $sql): int {
        try {
            $row = db_fetch_one($sql);
            return (int) ($row['count'] ?? 0);
        } catch (Throwable $error) {
            error_log($error->getMessage());
            return 0;
        }
    };

    return [
        'published_projects' => $count('SELECT COUNT(*) AS count FROM projects WHERE status = "published"'),
        'draft_projects' => $count('SELECT COUNT(*) AS count FROM projects WHERE status = "draft"'),
        'media_missing_alt' => $count('SELECT COUNT(*) AS count FROM media WHERE alt_text = "" OR alt_text IS NULL'),
        'services' => $count('SELECT COUNT(*) AS count FROM services'),
    ];
}
