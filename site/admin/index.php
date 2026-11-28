<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/_layout.php';

require_admin();
$counts = admin_counts();

admin_header('Dashboard');
?>
<section class="grid">
  <article class="card metric">Veröffentlichte Projekte <strong><?= h((string) $counts['published_projects']) ?></strong></article>
  <article class="card metric">Entwürfe <strong><?= h((string) $counts['draft_projects']) ?></strong></article>
  <article class="card metric">Medien ohne Alt-Text <strong><?= h((string) $counts['media_missing_alt']) ?></strong></article>
  <article class="card metric">Leistungen <strong><?= h((string) $counts['services']) ?></strong></article>
</section>
<?php admin_footer(); ?>
