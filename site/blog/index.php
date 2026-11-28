<?php

declare(strict_types=1);

// /blog/ – Liste der veröffentlichten Einträge, serverseitig erzeugt (ohne JavaScript lesbar). Kopf aus dem CMS (app/texte/blog.php).
require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/blog.php';
require_once __DIR__ . '/../app/texte.php';
require_once __DIR__ . '/../app/seite.php';

try {
    $eintraege = blog_oeffentlich();
    $fehler = false;
} catch (Throwable) {
    error_log('Blog: Datenbank nicht erreichbar');   // ohne Meldungstext: er könnte Zugangsdaten enthalten
    $eintraege = [];
    $fehler = true;
}

$t = texte_laden('blog');
send_security_headers();
header('Content-Type: text/html; charset=utf-8');
echo schlicht_seite_anfang($t['seitentitel'], $t['beschreibung'], '/blog/');
?>
<main id="inhalt">
  <div class="rahmen seitenkopf">
    <h1><?= h($t['titel']) ?></h1>
    <p class="lead"><?= h($t['einleitung']) ?></p>
  </div>
  <section class="abschnitt abschnitt-erst" aria-label="Einträge">
    <div class="rahmen">
<?php if ($fehler): ?>
      <p class="notiz">Die Einträge können gerade nicht geladen werden. Bitte später noch einmal versuchen.</p>
<?php elseif ($eintraege === []): ?>
      <p class="notiz">Noch keine Einträge.</p>
<?php else: ?>
      <ul class="blog-liste" role="list">
<?php foreach ($eintraege as $p): $extern = $p['kind'] === 'link'; ?>
        <li>
          <article class="blog-eintrag<?= $extern ? ' blog-verweis' : '' ?>">
            <p class="blog-meta">
              <time datetime="<?= h($p['published_on']) ?>"><?= h(schlicht_datum($p['published_on'])) ?></time>
<?php if ($extern): ?>
              <span class="blog-art">Verweis<?= $p['source'] !== '' ? ' · ' . h($p['source']) : '' ?></span>
<?php endif; ?>
            </p>
            <h2>
<?php if ($extern): ?>
              <a href="<?= h($p['link_url']) ?>" rel="noopener noreferrer"><?= h($p['title']) ?><span class="nach-aussen" aria-hidden="true"> ↗</span><span class="nur-bildleser"> (externer Beitrag<?= $p['source'] !== '' ? ' auf ' . h($p['source']) : '' ?>)</span></a>
<?php else: ?>
              <a href="/blog/<?= h($p['slug']) ?>/"><?= h($p['title']) ?></a>
<?php endif; ?>
            </h2>
<?php if ($p['preview'] !== ''): ?>
            <p><?= h($p['preview']) ?></p>
<?php endif; ?>
          </article>
        </li>
<?php endforeach; ?>
      </ul>
<?php endif; ?>
    </div>
  </section>
</main>
<?= schlicht_seite_ende() ?>
