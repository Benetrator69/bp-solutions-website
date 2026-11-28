<?php
// php site/lokal/tests/blog_kopf_test.php  ·  Kopf der Blog-Liste aus den CMS-Texten, über HTTP gegen den LOKALEN Server
// (Standard http://127.0.0.1:8090): gleich wie vorher, gespeicherte Texte escaped, Zurücksetzen.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';
require __DIR__ . '/../../app/texte.php';
require __DIR__ . '/struktur.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
$hole = static fn (): string => (string) file_get_contents($BASIS . '/blog/');

$id = texte_seiten_id();
$aufraeumen = static fn () => db_execute('DELETE FROM content_blocks WHERE page_id = :p AND block_key LIKE "schlicht.blog.%"', ['p' => $id]);
$aufraeumen();

$vorher = struktur((string) file_get_contents(__DIR__ . '/fixtures/blog-vorher.html'));
$nachher = struktur($hole());
foreach (STRUKTUR_TEILE as $teil) {
    pruefe("gleich wie vorher: $teil", $vorher[$teil] === $nachher[$teil], (string) json_encode([$vorher[$teil], $nachher[$teil]], JSON_UNESCAPED_UNICODE));
}

texte_speichern('blog', ['titel' => 'Notizen', 'einleitung' => '<script>alert(1)</script> Neu']);
$html = $hole();
pruefe('gespeicherte Texte erscheinen, escaped', str_contains($html, '<h1>Notizen</h1>') && str_contains($html, '&lt;script&gt;alert(1)&lt;/script&gt; Neu') && !str_contains($html, '<script>alert(1)'));
$aufraeumen();
pruefe('ohne Einträge wieder die Vorgabe', str_contains($hole(), '<h1>Blog</h1>'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
