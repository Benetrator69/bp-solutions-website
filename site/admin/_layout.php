<?php

declare(strict_types=1);

function admin_header(string $title): void
{
    send_security_headers();
    $user = current_user();
    ?>
<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= h($title) ?> | BP Solutions CMS</title>
  <link rel="stylesheet" href="<?= h(url_path('/admin/assets/admin.css')) ?>">
</head>
<body>
  <header class="admin-top">
    <a class="admin-brand" href="<?= h(url_path('/admin/')) ?>">BP Solutions CMS</a>
    <?php if ($user !== null): ?>
      <nav>
        <a href="<?= h(url_path('/admin/texte/')) ?>">Texte</a>
        <a href="<?= h(url_path('/admin/lebenslauf/')) ?>">Lebenslauf</a>
        <a href="<?= h(url_path('/admin/leseliste/')) ?>">Leseliste</a>
        <a href="<?= h(url_path('/admin/projects/')) ?>">Projekte</a>
        <a href="<?= h(url_path('/admin/blog/')) ?>">Blog</a>
        <a href="<?= h(url_path('/admin/media/')) ?>">Medien</a>
        <a href="<?= h(url_path('/admin/services/')) ?>">Leistungen</a>
        <a href="<?= h(url_path('/admin/settings/')) ?>">Settings</a>
        <a href="<?= h(url_path('/admin/statistik/')) ?>">Statistik</a>
        <a href="<?= h(url_path('/admin/export.php')) ?>">Export</a>
        <a href="<?= h(url_path('/admin/account.php')) ?>">Account</a>
      </nav>
      <form method="post" action="<?= h(url_path('/admin/logout.php')) ?>">
        <?= csrf_field() ?>
        <button type="submit">Logout</button>
      </form>
    <?php endif; ?>
  </header>
  <main class="admin-main">
    <h1><?= h($title) ?></h1>
<?php
}

function admin_footer(): void
{
    ?>
  </main>
</body>
</html>
<?php
}

function status_select(string $current): string
{
    $draft = $current === 'draft' ? ' selected' : '';
    $published = $current === 'published' ? ' selected' : '';
    return '<select name="status"><option value="draft"' . $draft . '>Entwurf</option><option value="published"' . $published . '>Veröffentlicht</option></select>';
}
