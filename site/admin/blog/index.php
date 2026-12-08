<?php

declare(strict_types=1);

// Admin-Modul „Blog“: Liste, On-/Offline, Löschen (POST + CSRF). Anlegen/Bearbeiten in edit.php.
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/blog.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

if (request_method() === 'POST') {
    verify_csrf();
    if (post_string('action', 20) === 'delete') {
        blog_loeschen(post_int('id'));
    } elseif (post_string('action', 20) === 'status') {
        db_execute('UPDATE posts SET status = :status WHERE id = :id', ['status' => status_value(post_string('status', 20)), 'id' => post_int('id')]);
    }
    redirect('/admin/blog/');
}

$posts = blog_alle_admin();
admin_header('Blog');
?>
<p class="actions"><a class="button" href="<?= h(url_path('/admin/blog/edit.php')) ?>">Neuer Eintrag</a></p>
<p class="notice">Artikel werden hier geschrieben und erscheinen unter <code>/blog/&lt;kurzname&gt;/</code>. Verweise zeigen auf einen Beitrag, der woanders erschienen ist (z.&nbsp;B. LinkedIn), und öffnen dort.</p>
<table>
  <thead><tr><th>Datum</th><th>Titel</th><th>Art</th><th>Status</th><th></th></tr></thead>
  <tbody>
    <?php foreach ($posts as $p): ?>
      <tr>
        <td><?= h($p['published_on']) ?></td>
        <td><?= h($p['title']) ?><br><small><?= h($p['kind'] === 'link' ? (string) $p['link_url'] : '/blog/' . $p['slug'] . '/') ?></small></td>
        <td><?= $p['kind'] === 'link' ? 'Verweis' . ($p['source'] !== '' ? ' (' . h($p['source']) . ')' : '') : 'Artikel' ?></td>
        <td><?= $p['status'] === 'published' ? 'Veröffentlicht' : 'Entwurf' ?></td>
        <td class="actions">
          <a class="button secondary" href="<?= h(url_path('/admin/blog/edit.php')) ?>?id=<?= h((string) $p['id']) ?>">Bearbeiten</a>
          <form method="post">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="status">
            <input type="hidden" name="id" value="<?= h((string) $p['id']) ?>">
            <input type="hidden" name="status" value="<?= $p['status'] === 'published' ? 'draft' : 'published' ?>">
            <button type="submit"><?= $p['status'] === 'published' ? 'Offline nehmen' : 'Online stellen' ?></button>
          </form>
          <form method="post" onsubmit="return confirm('Eintrag endgültig löschen?');">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete">
            <input type="hidden" name="id" value="<?= h((string) $p['id']) ?>">
            <button class="secondary" type="submit">Löschen</button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
    <?php if ($posts === []): ?>
      <tr><td colspan="5">Noch keine Einträge.</td></tr>
    <?php endif; ?>
  </tbody>
</table>
<?php admin_footer(); ?>
