<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

if (request_method() === 'POST') {
    verify_csrf();
    $action = post_string('action', 40);

    if ($action === 'delete') {
        db_execute('DELETE FROM projects WHERE id = :id', ['id' => post_int('id')]);
        redirect('/admin/projects/');
    }
}

$projects = db_fetch_all(
    'SELECT p.*, m.file_path AS cover_path
     FROM projects p
     LEFT JOIN media m ON m.id = p.cover_media_id
     ORDER BY p.sort_order, p.id'
);

admin_header('Projekte');
?>
<p class="actions"><a class="button" href="<?= h(url_path('/admin/projects/edit.php')) ?>">Neues Projekt</a></p>
<table>
  <thead><tr><th>Titel</th><th>Status</th><th>Sortierung</th><th>Bild</th><th></th></tr></thead>
  <tbody>
    <?php foreach ($projects as $project): ?>
      <tr>
        <td><?= h($project['title']) ?><br><small><?= h($project['slug']) ?></small></td>
        <td><?= h($project['status']) ?></td>
        <td><?= h((string) $project['sort_order']) ?></td>
        <td>
          <?php if ($project['cover_path']): ?>
            <img class="thumb" src="<?= h(url_path('/' . $project['cover_path'])) ?>" alt="">
          <?php else: ?>
            <span>Kein Bild</span>
          <?php endif; ?>
        </td>
        <td class="actions">
          <a class="button secondary" href="<?= h(url_path('/admin/projects/edit.php')) ?>?id=<?= h((string) $project['id']) ?>">Bearbeiten</a>
          <form method="post">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="id" value="<?= h((string) $project['id']) ?>">
            <button class="secondary" type="submit">Löschen</button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
  </tbody>
</table>
<?php admin_footer(); ?>
