<?php
// php site/lokal/tests/recht_test.php  ·  Übersetzer der Rechtstexte (Feldart „formatiert“): Formen, Säuberung, feste Sprungmarken (ohne DB)
declare(strict_types=1);
require __DIR__ . '/../../app/helpers.php';
require __DIR__ . '/../../app/recht.php';
require __DIR__ . '/../../app/blog.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }
$md = 'recht_markdown';

/** Nur erlaubte Elemente und Attribute; jedes href beginnt mit https://, mailto: oder tel:. Gibt die Verstöße zurück. */
function verstoesse(string $html): array
{
    $erlaubt = ['p' => [], 'br' => [], 'strong' => [], 'code' => [], 'ul' => [], 'li' => [], 'span' => [], 'a' => ['href', 'rel'], 'div' => ['class']];
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?><body>' . $html . '</body>');
    $raus = [];
    foreach ((new DOMXPath($d))->query('//body//*') as $n) {
        if (!array_key_exists($n->nodeName, $erlaubt)) { $raus[] = 'Element ' . $n->nodeName; continue; }
        foreach (iterator_to_array($n->attributes) as $a) {
            if (!in_array($a->name, $erlaubt[$n->nodeName], true)) { $raus[] = "Attribut {$a->name} an {$n->nodeName}"; }
        }
        if ($n->nodeName === 'a' && !preg_match('#^(https://|mailto:|tel:)#', $n->getAttribute('href'))) { $raus[] = 'href ' . $n->getAttribute('href'); }
        if ($n->nodeName === 'div' && !in_array($n->getAttribute('class'), ['recht-kasten', 'rechte', 'recht-punkt'], true)) { $raus[] = 'class ' . $n->getAttribute('class'); }
    }
    return $raus;
}

// Formen
pruefe('Absatz', $md('Hallo Welt.') === '<p>Hallo Welt.</p>');
pruefe('Zeilenumbruch im Absatz', $md("a\nb") === "<p>a<br>\nb</p>");
pruefe('Leerzeile trennt Absätze, Windows-Zeilenenden', $md("a\r\n\r\nb") === "<p>a</p>\n<p>b</p>");
pruefe('Liste', $md("- a\n- b") === "<ul>\n<li>a</li>\n<li>b</li>\n</ul>");
pruefe('Begriffsliste wie „Ihre Rechte“', $md("- **Auskunft**: Art. 15.\n- **Löschung**: Art. 17.") === "<div class=\"rechte\">\n<div class=\"recht-punkt\">\n<strong>Auskunft</strong>\n<span>Art. 15.</span>\n</div>\n<div class=\"recht-punkt\">\n<strong>Löschung</strong>\n<span>Art. 17.</span>\n</div>\n</div>");
pruefe('gemischte Liste bleibt normale Liste', str_starts_with($md("- **A**: b\n- c"), '<ul>'));
pruefe('Kasten', $md("> **Name**, Firma\n> Straße 1") === "<div class=\"recht-kasten\">\n<p><strong>Name</strong>, Firma<br>\nStraße 1</p>\n</div>");
pruefe('Fett und Code', $md('**Zweck:** Text (`/admin`)') === '<p><strong>Zweck:</strong> Text (<code>/admin</code>)</p>');
pruefe('https-Link mit rel', $md('[www.ris.bka.gv.at](https://www.ris.bka.gv.at)') === '<p><a href="https://www.ris.bka.gv.at" rel="noopener noreferrer">www.ris.bka.gv.at</a></p>');
pruefe('mailto-Link ohne rel', $md('E-Mail: [office@bp-solutions.at](mailto:office@bp-solutions.at)') === '<p>E-Mail: <a href="mailto:office@bp-solutions.at">office@bp-solutions.at</a></p>');
pruefe('tel-Link', $md('[+43 1 2345678](tel:+4312345678)') === '<p><a href="tel:+4312345678">+43 1 2345678</a></p>');
pruefe('& in der Adresse wird maskiert', $md('[x](https://a.example/?a=1&b=2)') === '<p><a href="https://a.example/?a=1&amp;b=2" rel="noopener noreferrer">x</a></p>');
pruefe('geschütztes Leerzeichen bleibt erhalten', $md("z.\u{00A0}B.") === "<p>z.\u{00A0}B.</p>");
pruefe('leer', $md("  \n ") === '');

// Angriffe: nichts davon darf Markup, fremde Attribute oder andere Link-Arten erzeugen
$angriffe = [
    'Skript' => '<script>alert(1)</script>',
    'img onerror' => '<img src=x onerror=alert(1)>',
    'iframe im Kasten' => '> <iframe src="https://e.example"></iframe>',
    'HTML-Kommentar' => '<!-- x -->',
    'javascript:-Link' => '[klick](javascript:alert(1))',
    'JaVaScRiPt' => '[klick](JaVaScRiPt:alert(1))',
    'Steuerzeichen-Trick' => "[x](java\tscript:alert(1))",
    'data:-Link' => '[x](data:text/html;base64,PHNjcmlwdD4=)',
    'protokollrelativ' => '[x](//evil.example)',
    'http ohne s' => '[x](http://example.org)',
    'vbscript' => '[x](vbscript:msgbox(1))',
    'Attribut im https-Link' => '[x](https://a.example/" onmouseover="alert(1))',
    'Attribut ohne Leerzeichen' => '[x](https://a.example/"onmouseover="alert(1)")',
    'Attribut im Linktext' => '[" onclick="x](https://a.example)',
    'mailto mit Zusatz' => '[x](mailto:a@b.at?subject=x&body=y)',
    'mailto mit Anführungszeichen' => '[x](mailto:a@b.at" onclick="x)',
    'tel mit Buchstaben' => '[x](tel:javascript:1)',
    'HTML in Fett' => '**<b onclick="x">a</b>**',
    'HTML in Code' => '`<script>alert(1)</script>`',
    'HTML in Begriffsliste' => '- **<i>a</i>**: <u onclick="x">b</u>',
    'Platzhalter-Trick' => "\x010\x01 [x](https://a.example) \x010\x01",
];
foreach ($angriffe as $name => $eingabe) {
    $html = $md($eingabe);
    $v = verstoesse($html);
    pruefe("Angriff „{$name}“: nur erlaubtes Markup", $v === [] && !preg_match('/<(script|img|iframe|b|i|u)\b|<[^>]*\son\w+\s*=/i', $html), implode(', ', $v) . ' ' . $html);
}
pruefe('nicht erlaubter Link bleibt sichtbarer Text', $md('[klick](javascript:alert(1))') === '<p>[klick](javascript:alert(1))</p>');

// mailto/tel nur in Rechtstexten: der Blog-Übersetzer verlinkt sie weiterhin nicht
pruefe('Blog verlinkt mailto: nicht', !str_contains(blog_markdown('[x](mailto:a@b.at)'), '<a'));
pruefe('Blog verlinkt tel: nicht', !str_contains(blog_markdown('[x](tel:+431234)'), '<a'));
pruefe('Blog-Zitat bleibt blockquote (kein Rechts-Kasten)', str_starts_with(blog_markdown('> x'), '<blockquote>'));

// Prüfung beim Speichern
pruefe('recht_fehler: gültiger Text', recht_fehler("**a** [b](https://x.example) [c](mailto:a@b.at) [d](tel:+431234)\n\n- **e**: f") === null);
pruefe('recht_fehler: HTML', str_starts_with((string) recht_fehler('Text <a href="x">y</a>'), 'Bitte kein HTML'));
pruefe('recht_fehler: Kleiner-Zeichen im Text ist kein HTML', recht_fehler('Beträge < 100 Euro') === null);
pruefe('recht_fehler: nicht erkannter Link', str_starts_with((string) recht_fehler('[x](http://a.example)'), 'Ein Link wurde nicht erkannt'));
pruefe('recht_fehler: javascript:-Link', recht_fehler('[x](javascript:alert(1))') !== null);

// Abschnitte und Sprungmarken
pruefe('Feldnamen aus Sprungmarken', recht_feld('ki-assistent') === 'ki_assistent' && recht_feld('rechte') === 'rechte');
pruefe('Datenschutz: Sprungmarken wie bisher, in dieser Reihenfolge', RECHT_ABSCHNITTE['datenschutz'] === ['verantwortlicher', 'erhobene-daten', 'kontaktformular', 'hosting', 'schriften', 'ki-assistent', 'cookies', 'reichweitenmessung', 'rechte', 'beschwerderecht']);
pruefe('Sprungmarken nur a-z und -', array_filter(array_merge(...array_values(RECHT_ABSCHNITTE)), static fn (string $id): bool => preg_match('/^[a-z]+(-[a-z]+)*$/', $id) !== 1) === []);
$verweise = [];
$impressumVerweise = [];
$raumDateien = glob(__DIR__ . '/../../../web/src/*.js') ?: [];
foreach ($raumDateien as $datei) {
    $inhalt = (string) file_get_contents($datei);
    preg_match_all('~(?:DATENSCHUTZ_URL\}|/datenschutz/)#([a-z0-9-]+)~', $inhalt, $m);
    $verweise = array_merge($verweise, $m[1]);
    preg_match_all('~(?:IMPRESSUM_URL\}|/impressum/)#([a-z0-9-]+)~', $inhalt, $m);
    $impressumVerweise = array_merge($impressumVerweise, $m[1]);
}
pruefe('Raum-Quellen gefunden (web/src)', count($raumDateien) > 10, (string) count($raumDateien));
pruefe('Raum verlinkt keine Sprungmarke im Impressum (dort gibt es keine)', $impressumVerweise === [], implode(', ', $impressumVerweise));
pruefe('Raum verlinkt #ki-assistent', in_array('ki-assistent', $verweise, true));
pruefe('jede Sprungmarke, auf die der Raum verlinkt, gibt es', array_diff($verweise, RECHT_ABSCHNITTE['datenschutz']) === [], implode(', ', $verweise));
$html = recht_abschnitt_html('6. KI <Test>', '**x**', 'ki-assistent');
pruefe('Abschnitt: Sprungmarke, Überschrift escaped, Text formatiert', str_contains($html, '<div class="recht-abschnitt" id="ki-assistent">') && str_contains($html, '<h2>6. KI &lt;Test&gt;</h2>') && str_contains($html, '<p><strong>x</strong></p>'));
pruefe('Abschnitt ohne Sprungmarke', str_contains(recht_abschnitt_html('T', 'x'), '<div class="recht-abschnitt">'));

// Ergänzungen (Task 2): weitere Angriffe und Erhalt von U+00A0
$mehr = [
    'Entity im Link-Schema' => '[x](java&#115;cript:alert(1))',
    'Entity-Doppelpunkt' => '[x](javascript&colon;alert(1))',
    'Entity-Tab' => '[x](java&#9;script:alert(1))',
    'Zeilenumbruch im Schema' => "[x](java\nscript:alert(1))",
    'Leerzeichen vor Schema' => '[x]( javascript:alert(1))',
    'Leerzeichen im Schema' => '[x](java script:alert(1))',
    'Null-Byte im Schema' => "[x](java\x00script:alert(1))",
    'Nullbyte-Tag' => "<scr\x00ipt>alert(1)</script>",
    'HTTPS in Großbuchstaben' => '[x](HTTPS://a.example)',
    'MAILTO groß mit Javascript' => '[x](MAILTO:javascript:alert(1))',
    'file:-Link' => '[x](file:///etc/passwd)',
    'ftp:-Link' => '[x](ftp://a.example)',
    'Anker-Link' => '[x](#abc)',
    'relativer Link' => '[x](/admin/)',
    'Link in Link' => '[[a](https://a.example)](https://b.example)',
    'Klammer in URL' => '[x](https://a.example/(javascript:alert(1)))',
    'Link-Titel-Attribut' => '[x](https://a.example "title\" onclick=\"x")',
    'spitze Klammer in URL' => '[x](https://a.example/<script>)',
    'Backtick-Platzhalter' => '`a` \x010\x01 `b`',
    'Platzhalter ohne Link' => "\x010\x01",
    'Steuerzeichen-Platzhalter 99' => "\x0199\x01",
    'HTML in Kasten-Zeile' => "> <img src=x onerror=alert(1)>",
    'HTML-Entity-Skript' => '&lt;script&gt;alert(1)&lt;/script&gt;',
    'Bidi/Unicode-Link' => "[x](https://a.example\u{202E}javascript:1)",
    'Unicode-Doppelpunkt' => "[x](javascript\u{FF1A}alert(1))",
    'Link-Text mit Entity-Quote' => '[&quot; onclick=&quot;x](https://a.example)',
    'URL mit einfachem Anführungszeichen' => "[x](https://a.example/' onclick='x)",
];
foreach ($mehr as $name => $eingabe) {
    $html = $md($eingabe);
    $v = verstoesse($html);
    pruefe("Angriff „{$name}“: nur erlaubtes Markup", $v === [] && !preg_match('/<(script|img|iframe|b|i|u)\b|<[^>]*\son\w+\s*=/i', $html), implode(', ', $v) . ' ' . $html);
}
pruefe('Entity im Schema: kein Link', !str_contains($md('[x](java&#115;cript:alert(1))'), '<a'));
pruefe('Anker/relativ/file/ftp/HTTPS-groß: kein Link', !str_contains($md('[x](#abc) [y](/admin/) [z](file:///x) [w](ftp://a.example) [v](HTTPS://a.example)'), '<a'));
pruefe('Link in Link: höchstens ein a', substr_count($md('[[a](https://a.example)](https://b.example)'), '<a ') <= 1);
pruefe('Platzhalter im Text bleibt wirkungslos', !str_contains($md("\x010\x01 [x](https://a.example)"), "\x01"));
pruefe('Kein Steuerzeichen in der Ausgabe', !preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $md("a\x00b\x01c\x7Fd")));
pruefe('mehrere geschützte Leerzeichen, auch in Fett/Link/Liste/Kasten/Begriff', $md("**z.\u{00A0}B.** [a\u{00A0}b](https://x.example)\n\n- a\u{00A0}b\n- c\n\n> k\u{00A0}l\n\n- **A\u{00A0}B**: c\u{00A0}d") === "<p><strong>z.\u{00A0}B.</strong> <a href=\"https://x.example\" rel=\"noopener noreferrer\">a\u{00A0}b</a></p>\n<ul>\n<li>a\u{00A0}b</li>\n<li>c</li>\n</ul>\n<div class=\"recht-kasten\">\n<p>k\u{00A0}l</p>\n</div>\n<div class=\"rechte\">\n<div class=\"recht-punkt\">\n<strong>A\u{00A0}B</strong>\n<span>c\u{00A0}d</span>\n</div>\n</div>");
pruefe('Nbsp am Rand wird nicht entfernt', $md("\u{00A0}x\u{00A0}") === "<p>\u{00A0}x\u{00A0}</p>");
pruefe('recht_fehler: HTML mit Großbuchstaben', recht_fehler('<SCRIPT>x</SCRIPT>') !== null);
pruefe('recht_fehler: Anker-Link nicht erkannt', recht_fehler('[x](#a)') !== null);
pruefe('recht_fehler: Entity-Schema nicht erkannt', recht_fehler('[x](java&#115;cript:1)') !== null);
pruefe('recht_fehler: HTML-Kommentar', recht_fehler('<!-- x -->') !== null);
pruefe('recht_fehler: leer', recht_fehler('') === null);

// Nachbesserung Sicherheitsprüfung
// 1. Code-Spans: Inhalt wörtlich (maskiert), auch wenn er wie ein Link aussieht
pruefe('Link im Code-Span bleibt wörtlicher Text', $md('`a [x](https://a.example) b`') === '<p><code>a [x](https://a.example) b</code></p>');
pruefe('Code-Span im Linktext', $md('[`x`](https://a.example)') === '<p><a href="https://a.example" rel="noopener noreferrer"><code>x</code></a></p>');
pruefe('Code-Span mit & und <', $md('`a<b>&c`') === '<p><code>a&lt;b&gt;&amp;c</code></p>');
pruefe('Fett im Code-Span bleibt wörtlich', $md('`**a**`') === '<p><code>**a**</code></p>');
$alleEingaben = array_merge(array_values($angriffe), array_values($mehr), [
    '`a [x](https://a.example) b`', '[`x`](https://a.example)', "`a` \x010\x01 `b`", "- **A**: `[x](https://a.example)`", "> `[x](mailto:a@b.at)` [y](tel:+4312345)",
]);
$steuer = 0;
foreach ($alleEingaben as $e) { if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $md($e))) { $steuer++; } }
pruefe('Keine Ausgabe enthält Steuerzeichen (alle ' . count($alleEingaben) . ' Testeingaben)', $steuer === 0, (string) $steuer);

// 2. Fett: keine quadratische Laufzeit, Echttexte unverändert
$fixtureFett = [];
foreach (['impressum', 'datenschutz'] as $seite) {
    preg_match_all('~<strong>([^<]+)</strong>~', (string) file_get_contents(__DIR__ . "/fixtures/{$seite}-vorher.html"), $m);
    $fixtureFett = array_merge($fixtureFett, $m[1]);
}
$fettAbweichung = [];
foreach ($fixtureFett as $f) {
    $klar = html_entity_decode($f, ENT_QUOTES, 'UTF-8');
    if ($md('**' . $klar . '**') !== '<p><strong>' . $f . '</strong></p>') { $fettAbweichung[] = $f; }
}
pruefe('Fett-Stellen der Rechtstexte-Fixtures (' . count($fixtureFett) . ') werden unverändert übersetzt', count($fixtureFett) >= 10 && $fettAbweichung === [], implode(' | ', $fettAbweichung));
pruefe('Fett: Einzelstern im Inhalt, Randleerzeichen', $md('**a** und ** b** und **c **') === '<p><strong>a</strong> und ** b** und **c **</p>');
$altJit = ini_get('pcre.jit');
ini_set('pcre.jit', '0');
$t0 = microtime(true);
$md(str_repeat('**a ', 50000));
$dauer = microtime(true) - $t0;
ini_set('pcre.jit', (string) $altJit);
pruefe('Fett: 50000 offene ** ohne JIT unter 1 s', $dauer < 1.0, sprintf('%.3f s', $dauer));
echo sprintf("  (gemessen: %.3f s)\n", $dauer);

// 3. Regex-Fehler: sicherer Rückfall (maskierter Text), Fehler wird protokolliert
$logDatei = tempnam(sys_get_temp_dir(), 'recht');
$altLog = ini_set('error_log', $logDatei);
$altJit = ini_set('pcre.jit', '0');
$altLimit = ini_set('pcre.backtrack_limit', '1');
$eingabe = 'x <b>& ' . str_repeat('[a](https://a.example) **b** `c` ', 5);
$ausgabe = $md($eingabe);
ini_set('pcre.backtrack_limit', (string) $altLimit);
ini_set('pcre.jit', (string) $altJit);
ini_set('error_log', (string) $altLog);
$log = (string) file_get_contents($logDatei);
unlink($logDatei);
pruefe('Regex-Fehler: Ausgabe nicht leer, enthält den maskierten Text', $ausgabe !== '' && str_contains($ausgabe, 'x &lt;b&gt;&amp; '), $ausgabe);
pruefe('Regex-Fehler: nur maskierter Text, kein Markup außer p/br', $ausgabe !== '' && verstoesse($ausgabe) === [] && !str_contains($ausgabe, '<b>'), $ausgabe);
pruefe('Regex-Fehler: Meldung ohne Inhalt im Log', str_contains($log, 'Rechtstexte: Formatierung fehlgeschlagen') && !str_contains($log, 'a.example'), $log);

// 4. Richtungs-Steuerzeichen
foreach (["\u{202A}", "\u{202B}", "\u{202C}", "\u{202D}", "\u{202E}", "\u{2066}", "\u{2067}", "\u{2068}", "\u{2069}"] as $z) {
    pruefe('recht_fehler: Richtungszeichen U+' . sprintf('%04X', mb_ord($z)), str_contains((string) recht_fehler("Text{$z}mehr"), 'Richtung'));
}
pruefe('recht_fehler: normales Unicode (Umlaut, nbsp, U+200E) bleibt erlaubt', recht_fehler("Grüße z.\u{00A0}B. \u{200E}") === null);

// Zweite Nachbesserung
// 1. Code-Platzhalter darf nicht in einer Link-Adresse stehen
$codeLink = '[a](https://x`y`)';
$ausCode = $md($codeLink);
pruefe('Backtick-Code in Link-Adresse: kein Link', !str_contains($ausCode, '<a'), $ausCode);
pruefe('Backtick-Code in Link-Adresse: kein <code> in einem Attribut', !preg_match('/="[^"]*<code>/', $ausCode), $ausCode);
$hrefBose = 0;
foreach (array_merge($alleEingaben, [$codeLink, '[a](https://x`y)', '[a](https://x`y`z`w`)']) as $e) {
    preg_match_all('/href="([^"]*)"/', $md($e), $hm);
    foreach ($hm[1] as $href) { if (strpbrk($href, '<>') !== false) { $hrefBose++; } }
}
pruefe('Kein href enthält < oder > (alle Testeingaben)', $hrefBose === 0, (string) $hrefBose);
pruefe('recht_fehler: Backtick in Link-Adresse', str_contains((string) recht_fehler($codeLink), 'Link'), (string) recht_fehler($codeLink));
pruefe('recht_fehler: Link mit Code im Linktext bleibt erlaubt', recht_fehler('[`x`](https://a.example)') === null);

// 2. Rückfall ohne Steuerzeichen. Eigener Prozess mit pcre.jit=0 und backtrack_limit=1: Im laufenden Test sind die
// Muster schon mit JIT übersetzt, ein späteres ini_set wirkt dort nicht mehr.
$kind = 'require ' . var_export(__DIR__ . '/../../app/helpers.php', true) . '; require ' . var_export(__DIR__ . '/../../app/recht.php', true)
    . '; ini_set("pcre.backtrack_limit", "1"); ini_set("error_log", "/dev/null"); echo bin2hex(recht_markdown("a\x02b\x01c\x7Fd\x00e\n\nf\x1Fg"));';
$ausSteuer = hex2bin(trim((string) shell_exec(escapeshellarg(PHP_BINARY) . ' -d pcre.jit=0 -r ' . escapeshellarg($kind))));
pruefe('Rückfall: Ausgabe nicht leer, enthält den Text', is_string($ausSteuer) && str_starts_with($ausSteuer, '<p>a'), bin2hex((string) $ausSteuer));
pruefe('Rückfall: Ausgabe ohne Steuerzeichen', is_string($ausSteuer) && $ausSteuer !== '' && !preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $ausSteuer), bin2hex((string) $ausSteuer));

// 3. Ungültiges UTF-8
pruefe('recht_fehler: ungültiges UTF-8 mit Richtungszeichen', recht_fehler("\xff x \u{202E}y") !== null);
pruefe('recht_fehler: ungültiges UTF-8 allein, verständliche Meldung', str_contains((string) recht_fehler("a\xffb"), 'UTF-8'));

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
