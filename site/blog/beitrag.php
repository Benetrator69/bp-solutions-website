<?php

declare(strict_types=1);

// /blog/<kurzname>/ – ein Artikel. Aufruf über die Umschreibung in .htaccess bzw. lokal/route.php (?slug=…).
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/blog.php';
require_once __DIR__ . '/../app/seite.php';

$slug = slugify((string) ($_GET['slug'] ?? ''));
try {
    $p = $slug !== '' ? blog_oeffentlich_eins($slug) : null;
} catch (Throwable $e) {
    error_log('Blog: ' . $e->getMessage());
    $p = null;
}

send_security_headers();
header('Content-Type: text/html; charset=utf-8');

if ($p === null) {
    http_response_code(404);
    echo schlicht_seite_anfang('Beitrag nicht gefunden · Benedikt Pirker', 'Dieser Beitrag ist nicht vorhanden.', '/blog/x/', true);
    echo "<main id=\"inhalt\">\n  <div class=\"rahmen seitenkopf\">\n    <h1>Beitrag nicht gefunden</h1>\n"
        . "    <p class=\"lead\">Diesen Beitrag gibt es nicht oder nicht mehr.</p>\n"
        . "    <p><a class=\"mehr mehr-zurueck\" href=\"/blog/\">Zum Blog</a></p>\n  </div>\n</main>\n";
    echo schlicht_seite_ende();
    exit;
}

$o = blog_oeffentlich_form($p, true);
echo schlicht_seite_anfang($p['title'] . ' · Blog · Benedikt Pirker', $p['preview'] !== '' ? $p['preview'] : $p['title'], '/blog/' . $p['slug'] . '/');
?>
<main id="inhalt">
  <article class="rahmen artikel">
    <header class="seitenkopf">
      <nav class="pfad" aria-label="Pfad"><a href="/blog/">Blog</a></nav>
      <h1><?= h($p['title']) ?></h1>
      <p class="blog-meta"><time datetime="<?= h($p['published_on']) ?>"><?= h(schlicht_datum($p['published_on'])) ?></time></p>
<?php if ($p['preview'] !== ''): ?>
      <p class="lead"><?= h($p['preview']) ?></p>
<?php endif; ?>
    </header>
<?php if ($o['cover'] !== null): ?>
    <figure class="artikel-bild"><img src="<?= h($o['cover']['src']) ?>" alt="<?= h($o['cover']['alt']) ?>"></figure>
<?php endif; ?>
    <div class="artikel-text">
<?= $o['body_html'] /* gesäubert in blog_markdown(): alles maskiert, nur feste Tags */ ?>

    </div>
    <p class="linie-oben"><a class="mehr mehr-zurueck" href="/blog/">Alle Beiträge</a></p>
  </article>
</main>
<?= schlicht_seite_ende() ?>
