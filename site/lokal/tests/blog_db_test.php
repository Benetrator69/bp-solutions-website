<?php
// php site/lokal/tests/blog_db_test.php  ·  Datenbankfunktionen des Blogs gegen die LOKALE Datenbank (.env.php mit Testwerten)
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/blog.php';

$fehler = 0;
function pruefe(string $name, bool $ok): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . "$name\n"; $fehler += $ok ? 0 : 1; }

db_execute('DELETE FROM posts WHERE slug LIKE "dbtest-%"');
$basis = ['kind' => 'artikel', 'body' => 'Text', 'preview' => 'Vorschau'];
[$a] = blog_pruefen($basis + ['title' => 'Alt', 'slug' => 'dbtest-alt', 'published_on' => '2026-01-01', 'status' => 'published']);
[$b] = blog_pruefen($basis + ['title' => 'Neu', 'slug' => 'dbtest-neu', 'published_on' => '2026-11-01', 'status' => 'published']);
[$c] = blog_pruefen($basis + ['title' => 'Entwurf', 'slug' => 'dbtest-entwurf', 'published_on' => '2026-12-01', 'status' => 'draft']);
[$l] = blog_pruefen(['kind' => 'link', 'title' => 'Verweis', 'slug' => 'dbtest-link', 'published_on' => '2026-06-01', 'status' => 'published', 'link_url' => 'https://www.linkedin.com/posts/beispiel', 'source' => 'LinkedIn']);
$ids = array_map('blog_speichern', [$a, $b, $c, $l]);

$liste = array_values(array_filter(blog_oeffentlich(), static fn (array $p): bool => str_starts_with($p['slug'], 'dbtest-')));
pruefe('öffentlich: nur veröffentlicht, neueste zuerst', array_column($liste, 'slug') === ['dbtest-neu', 'dbtest-link', 'dbtest-alt']);
pruefe('Entwurf nicht einzeln abrufbar', blog_oeffentlich_eins('dbtest-entwurf') === null);
pruefe('Verweis hat keine eigene Artikelseite', blog_oeffentlich_eins('dbtest-link') === null);
pruefe('Artikel einzeln abrufbar', (blog_oeffentlich_eins('dbtest-neu')['title'] ?? '') === 'Neu');
pruefe('Kurzname belegt', !blog_kurzname_frei('dbtest-neu', null) && blog_kurzname_frei('dbtest-neu', $ids[1]));
$form = blog_oeffentlich_form(blog_holen($ids[3]), true);
pruefe('Verweis zeigt nach außen, ohne Text', $form['url'] === 'https://www.linkedin.com/posts/beispiel' && !isset($form['body_html']));
$b['title'] = 'Neu geändert';
blog_speichern($b, $ids[1]);
pruefe('Bearbeiten', blog_holen($ids[1])['title'] === 'Neu geändert');
foreach ($ids as $id) { blog_loeschen($id); }
pruefe('Löschen', db_fetch_one('SELECT COUNT(*) AS n FROM posts WHERE slug LIKE "dbtest-%"')['n'] == 0);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
