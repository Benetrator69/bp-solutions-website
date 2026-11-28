<?php
// php site/lokal/tests/seite_test.php  ·  Seitenrahmen der PHP-Seiten (Blog)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/seite.php';

$fehler = 0;
function pruefe(string $name, bool $ok): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . "$name\n"; $fehler += $ok ? 0 : 1; }

$liste = schlicht_seite_anfang('Blog', 'Beschreibung', '/blog/');
pruefe('Blog markiert als aktuelle Seite', str_contains($liste, '<a href="/blog/" aria-current="page">Blog</a>'));
pruefe('Kopfbereich und Titel', str_contains($liste, '<link rel="stylesheet" href="/assets/schlicht.css">') && str_contains($liste, '<title>Blog</title>'));
$artikel = schlicht_seite_anfang('A <b>"x"</b>', 'D "y"', '/blog/mein-text/');
pruefe('Artikel markiert den Bereich', str_contains($artikel, '<a href="/blog/" aria-current="true">Blog</a>'));
pruefe('Titel und Beschreibung maskiert', str_contains($artikel, '<title>A &lt;b&gt;&quot;x&quot;&lt;/b&gt;</title>') && str_contains($artikel, 'content="D &quot;y&quot;"'));
pruefe('Fuß mit Impressum', str_contains(schlicht_seite_ende(), 'href="/impressum/"'));
pruefe('Link zum Raum („/“) nie als aktuell markiert', !str_contains($liste, '<a href="/" aria-current') && !str_contains($artikel, '<a href="/" aria-current'));
pruefe('noindex auf Wunsch', str_contains(schlicht_seite_anfang('X', 'Y', '/blog/', true), '<meta name="robots" content="noindex">'));
echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
