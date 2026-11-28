<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT) ?: null;
$project = $id ? db_fetch_one('SELECT * FROM projects WHERE id = :id', ['id' => $id]) : null;
$media = db_fetch_all('SELECT id, original_name, alt_text FROM media ORDER BY created_at DESC, id DESC LIMIT 200');
$error = '';

if (request_method() === 'POST') {
    verify_csrf();

    $title = post_string('title', 190);
    $slug = slugify(post_string('slug', 140) ?: $title);
    $params = [
        'title' => $title,
        'slug' => $slug,
        'summary' => post_string('summary', 5000),
        'body' => post_string('body', 50000),
        'category' => post_string('category', 120),
        'year' => post_int('year') ?: null,
        'cover_media_id' => post_int('cover_media_id') ?: null,
        'template' => project_template_value(post_string('template', 40)),
        'status' => status_value(post_string('status', 20)),
        'sort_order' => post_int('sort_order'),
    ];

    try {
        if ($id) {
            $params['id'] = $id;
            db_execute(
                'UPDATE projects
                 SET title = :title, slug = :slug, summary = :summary, body = :body, category = :category,
                     year = :year, cover_media_id = :cover_media_id, template = :template, status = :status, sort_order = :sort_order
                 WHERE id = :id',
                $params
            );
        } else {
            db_execute(
                'INSERT INTO projects (title, slug, summary, body, category, year, cover_media_id, template, status, sort_order)
                 VALUES (:title, :slug, :summary, :body, :category, :year, :cover_media_id, :template, :status, :sort_order)',
                $params
            );
        }

        redirect('/admin/projects/');
    } catch (PDOException $exception) {
        if ($exception->getCode() === '23000') {
            $error = 'Slug ist bereits vergeben.';
        } else {
            throw $exception;
        }
    }
}

$project = $project ?: [
    'title' => '',
    'slug' => '',
    'summary' => '',
    'body' => '',
    'category' => '',
    'year' => '',
    'cover_media_id' => '',
    'template' => 'standard',
    'status' => 'draft',
    'sort_order' => 0,
];

admin_header($id ? 'Projekt bearbeiten' : 'Projekt erstellen');
if ($error !== '') {
    echo '<p class="notice error">' . h($error) . '</p>';
}
?>
<form class="panel stack" method="post">
  <?= csrf_field() ?>
  <label>Titel <input name="title" value="<?= h($project['title']) ?>" required></label>
  <label>Slug <input name="slug" value="<?= h($project['slug']) ?>"></label>
  <label>Kurzbeschreibung <textarea name="summary" required><?= h($project['summary']) ?></textarea></label>
  <label>Langtext <textarea name="body"><?= h($project['body']) ?></textarea></label>
  <label>Kategorie <input name="category" value="<?= h($project['category']) ?>"></label>
  <label>Jahr <input name="year" type="number" min="1900" max="2200" value="<?= h((string) $project['year']) ?>"></label>
  <label>Projektseiten-Vorlage
    <select name="template">
      <?php foreach (project_templates() as $value => $label): ?>
        <option value="<?= h($value) ?>" <?= project_template_value((string) ($project['template'] ?? 'standard')) === $value ? 'selected' : '' ?>>
          <?= h($label) ?>
        </option>
      <?php endforeach; ?>
    </select>
    <small>Standard: Text und Bild ausgewogen. Bildfokus: großes Titelbild. Dokumentation: Details und Text zuerst.</small>
  </label>
  <label>Titelbild
    <select name="cover_media_id">
      <option value="">Kein Bild</option>
      <?php foreach ($media as $item): ?>
        <option value="<?= h((string) $item['id']) ?>" <?= (int) $project['cover_media_id'] === (int) $item['id'] ? 'selected' : '' ?>>
          <?= h($item['original_name']) ?> — <?= h($item['alt_text']) ?>
        </option>
      <?php endforeach; ?>
    </select>
  </label>
  <label>Status <?= status_select($project['status']) ?></label>
  <label>Sortierung <input name="sort_order" type="number" value="<?= h((string) $project['sort_order']) ?>"></label>
  <div class="actions">
    <button type="submit">Speichern</button>
    <a class="button secondary" href="<?= h(url_path('/admin/projects/')) ?>">Abbrechen</a>
  </div>
</form>
<?php admin_footer(); ?>
