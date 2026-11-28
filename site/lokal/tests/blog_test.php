<?php
// php site/lokal/tests/blog_test.php  ·  Markdown-Teilmenge, Säuberung, Eingabeprüfung (ohne Datenbank)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/blog.php';

$fehler = 0;
function gleich(string $name, $ist, $soll): void {
    global $fehler;
    if ($ist === $soll) { echo "ok   $name\n"; return; }
    $fehler++;
    echo "FAIL $name\n  soll: " . var_export($soll, true) . "\n  ist:  " . var_export($ist, true) . "\n";
}
function enthaeltNicht(string $name, string $html, array $verboten): void {
    global $fehler;
    foreach ($verboten as $v) {
        if (stripos($html, $v) !== false) { $fehler++; echo "FAIL $name: enthält „$v“\n  $html\n"; return; }
    }
    echo "ok   $name\n";
}
$md = 'blog_markdown';

// Grundformen
gleich('Absatz', $md("Hallo Welt."), '<p>Hallo Welt.</p>');
gleich('Zeilenumbruch im Absatz', $md("a\nb"), "<p>a<br>\nb</p>");
gleich('Überschriften h2/h3', $md("## Zwei\n\n### Drei"), "<h2>Zwei</h2>\n<h3>Drei</h3>");
gleich('h1 und h4 werden h2/h3 nicht', $md("# Eins"), '<p># Eins</p>');
gleich('Liste', $md("- a\n- b"), "<ul>\n<li>a</li>\n<li>b</li>\n</ul>");
gleich('nummerierte Liste', $md("1. a\n2. b"), "<ol>\n<li>a</li>\n<li>b</li>\n</ol>");
gleich('Fett und kursiv', $md("**fett** und *kursiv*"), '<p><strong>fett</strong> und <em>kursiv</em></p>');
gleich('Zitat', $md("> gesagt\n> weiter"), "<blockquote><p>gesagt<br>\nweiter</p></blockquote>");
gleich('Link https', $md('[Seite](https://example.org/a?b=1&c=2)'),
    '<p><a href="https://example.org/a?b=1&amp;c=2" rel="noopener noreferrer">Seite</a></p>');
gleich('Bild aus der Medienbibliothek', $md('![Ein Berg](/uploads/berg-1.webp)'),
    '<figure><img src="/uploads/berg-1.webp" alt="Ein Berg" loading="lazy"></figure>');
gleich('Windows-Zeilenenden', $md("a\r\n\r\nb"), "<p>a</p>\n<p>b</p>");
gleich('leer', $md("  \n "), '');

// Angriffe
gleich('Skript wird Text', $md('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
enthaeltNicht('javascript:-Link', $md('[klick](javascript:alert(1))'), ['<a', 'href']);
enthaeltNicht('JaVaScRiPt mit Großschreibung', $md('[klick](JaVaScRiPt:alert(1))'), ['<a']);
enthaeltNicht('data:-Link', $md('[x](data:text/html;base64,PHNjcmlwdD4=)'), ['<a']);
enthaeltNicht('protokollrelativ', $md('[x](//evil.example)'), ['<a']);
enthaeltNicht('Attribut-Einschleusung im Link', $md('[x](https://a.example/" onmouseover="alert(1))'), ['onmouseover="', '" on']);
enthaeltNicht('Attribut-Einschleusung im Linktext', $md('[" onclick="x](https://a.example)'), ['onclick="']);
enthaeltNicht('img onerror als HTML', $md('<img src=x onerror=alert(1)>'), ['<img']);
enthaeltNicht('verschachteltes HTML in Fett', $md('**<b onclick="x">a</b>**'), ['<b ', 'onclick="']);
enthaeltNicht('Bild von fremdem Host', $md('![x](https://evil.example/a.png)'), ['<img']);
enthaeltNicht('Bild mit ../', $md('![x](/uploads/../.env.php)'), ['<img']);
enthaeltNicht('Bild javascript', $md('![x](javascript:alert(1))'), ['<img']);
enthaeltNicht('Bild-Alt mit Anführungszeichen', $md('![a" onerror="x](/uploads/a.png)'), ['onerror="']);
enthaeltNicht('HTML-Kommentar', $md('<!-- x --><iframe src="https://e">'), ['<!--', '<iframe']);
enthaeltNicht('Steuerzeichen-Trick', $md("[x](java\tscript:alert(1))"), ['<a']);

// Eingabeprüfung
[$ok, $f] = blog_pruefen(['title' => 'Titel', 'slug' => '', 'kind' => 'artikel', 'published_on' => '2026-11-22', 'body' => 'Text', 'status' => 'published']);
gleich('Artikel gültig, Kurzname aus Titel', [$f, $ok['slug']], [[], 'titel']);
[$ok, $f] = blog_pruefen(['title' => 'Verweis', 'kind' => 'link', 'link_url' => 'http://example.org', 'published_on' => '2026-11-22', 'source' => 'LinkedIn']);
gleich('Verweis nur mit https', array_keys($f), ['link_url']);
[$ok, $f] = blog_pruefen(['title' => 'Verweis', 'kind' => 'link', 'link_url' => 'https://www.linkedin.com/posts/x', 'published_on' => '2026-11-22', 'source' => 'LinkedIn', 'preview' => 'Kurz']);
gleich('Verweis gültig', [$f, $ok['kind'], $ok['body']], [[], 'link', '']);
[$ok, $f] = blog_pruefen(['title' => '', 'kind' => 'quatsch', 'published_on' => '22.11.2026']);
gleich('Fehler: Titel, Datum; unbekannte Art wird Artikel', [array_keys($f), $ok['kind']], [['title', 'published_on', 'body'], 'artikel']);
[$ok, $f] = blog_pruefen(['title' => 'X', 'slug' => '../../etc', 'kind' => 'artikel', 'published_on' => '2026-02-30', 'body' => 'b']);
gleich('ungültiges Datum, Kurzname bereinigt', [array_keys($f), $ok['slug']], [['published_on'], 'etc']);
gleich('Verweis-Adresse mit Leerzeichen', array_keys(blog_pruefen(['title' => 'X', 'kind' => 'link', 'link_url' => 'https://a.example/ x', 'published_on' => '2026-01-01'])[1]), ['link_url']);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
