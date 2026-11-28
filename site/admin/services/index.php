<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

if (request_method() === 'POST') {
    verify_csrf();
    $id = post_int('id');
    $params = [
        'title' => post_string('title', 190),
        'label' => post_string('label', 190),
        'description' => post_string('description', 5000),
        'status' => status_value(post_string('status', 20)),
        'sort_order' => post_int('sort_order'),
    ];

    if (post_string('action', 40) === 'delete') {
        db_execute('DELETE FROM services WHERE id = :id', ['id' => $id]);
    } elseif ($id > 0) {
        $params['id'] = $id;
        db_execute(
            'UPDATE services SET title = :title, label = :label, description = :description, status = :status, sort_order = :sort_order WHERE id = :id',
            $params
        );
    } else {
        db_execute(
            'INSERT INTO services (title, label, description, status, sort_order) VALUES (:title, :label, :description, :status, :sort_order)',
            $params
        );
    }
    redirect('/admin/services/');
}

$services = db_fetch_all('SELECT * FROM services ORDER BY sort_order, id');
admin_header('Leistungen');
?>
<section class="panel">
  <h2>Neue Leistung</h2>
  <form class="stack" method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="id" value="0">
    <label>Titel <input name="title" required></label>
    <label>Label <input name="label"></label>
    <label>Beschreibung <textarea name="description" required></textarea></label>
    <label>Status <?= status_select('draft') ?></label>
    <label>Sortierung <input name="sort_order" type="number" value="0"></label>
    <button type="submit">Anlegen</button>
  </form>
</section>
<section class="panel">
  <h2>Bestehende Leistungen</h2>
  <?php foreach ($services as $service): ?>
    <form class="stack" method="post">
      <?= csrf_field() ?>
      <input type="hidden" name="id" value="<?= h((string) $service['id']) ?>">
      <label>Titel <input name="title" value="<?= h($service['title']) ?>" required></label>
      <label>Label <input name="label" value="<?= h($service['label']) ?>"></label>
      <label>Beschreibung <textarea name="description"><?= h($service['description']) ?></textarea></label>
      <label>Status <?= status_select($service['status']) ?></label>
      <label>Sortierung <input name="sort_order" type="number" value="<?= h((string) $service['sort_order']) ?>"></label>
      <div class="actions">
        <button type="submit">Speichern</button>
        <button class="secondary" name="action" value="delete" type="submit">Löschen</button>
      </div>
    </form>
    <hr>
  <?php endforeach; ?>
</section>
<?php admin_footer(); ?>
