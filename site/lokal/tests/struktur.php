<?php
// Gemeinsamer Struktur- und Textvergleich für die Vorlagen-Tests der schlichten Version
// (vorher = eingefrorenes HTML in fixtures/, nachher = Ausgabe der PHP-Vorlage). Kein eigener Test.
declare(strict_types=1);

const STRUKTUR_TEILE = ['titel', 'beschreibung', 'robots', 'skripte', 'text', 'ueberschriften', 'links', 'klassen', 'ids', 'aria', 'bilder', 'formular'];

/** Kopf (Titel, Beschreibung, robots, Skripte) und <main> (Text, Überschriften, Links, Klassen, Sprungmarken, ARIA, Bilder,
 *  Formular: Feldattribute und die data-kontakt-Anker, an denen assets/kontakt.js hängt). */
function struktur(string $html): array
{
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $x = new DOMXPath($d);
    $knoten = static fn (string $q): array => iterator_to_array($x->query($q));
    $text = static fn (?DOMNode $n): string => trim((string) preg_replace('/\s+/u', ' ', $n?->textContent ?? ''));
    $attr = static fn (string $q, array $namen): array => array_map(
        static fn (DOMElement $n): string => $n->nodeName . ' ' . implode('|', array_map(static fn (string $a): string => $n->getAttribute($a), $namen)),
        $knoten($q)
    );
    return [
        'titel' => $text($x->query('//title')->item(0)),
        'beschreibung' => (string) $x->query('//meta[@name="description"]/@content')->item(0)?->nodeValue,
        'robots' => (string) $x->query('//meta[@name="robots"]/@content')->item(0)?->nodeValue,
        'skripte' => $attr('//script', ['type', 'src']),
        'text' => $text($x->query('//main')->item(0)),
        'ueberschriften' => array_map(static fn (DOMNode $n): string => $n->nodeName . ':' . $text($n), $knoten('//main//h1|//main//h2|//main//h3')),
        'links' => array_map(static fn (DOMElement $n): string => $n->getAttribute('href') . ' ' . $text($n), $knoten('//main//a')),
        'klassen' => $attr('//main//*[@class]', ['class']),
        'ids' => $attr('//main[@id]|//main//*[@id]', ['id']),
        'aria' => $attr('//main//*[@role or @aria-label or @aria-labelledby or @aria-hidden or @aria-current]', ['role', 'aria-label', 'aria-labelledby', 'aria-hidden', 'aria-current']),
        'bilder' => $attr('//main//img', ['src', 'width', 'height', 'loading', 'alt']),
        'formular' => array_map(static function (DOMElement $n): string {
            $teile = [];
            foreach (iterator_to_array($n->attributes) as $a) {
                if (in_array($a->name, ['name', 'for', 'type', 'maxlength', 'minlength', 'action', 'method', 'required', 'autocomplete', 'inputmode', 'rows', 'novalidate'], true)
                    || str_starts_with($a->name, 'data-kontakt')) {
                    $teile[] = $a->name . '=' . $a->value;
                }
            }
            sort($teile);
            return $n->nodeName . ' ' . implode(' ', $teile);
        }, $knoten('//main//form|//main//input|//main//textarea|//main//select|//main//label|//main//button|//main//*[@*[starts-with(name(), "data-kontakt")]]')),
    ];
}

/** Feinvergleich für die Rechtstexte: jedes Element in <main> mit allen Attributen (sortiert), in Dokumentreihenfolge,
 *  dazu der Text jedes Blocks (p, li, h1–h3, strong, span, code, a). Zusammen mit struktur()['text'] heißt das:
 *  gleiches Markup und gleicher Wortlaut, nur Leerraum zwischen Tags darf sich unterscheiden. */
function markup(string $html): array
{
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?>' . $html);
    $x = new DOMXPath($d);
    $raus = [];
    foreach ($x->query('//main//*') as $n) {
        $attr = [];
        foreach (iterator_to_array($n->attributes) as $a) {
            $attr[] = $a->name . '=' . $a->value;
        }
        sort($attr);
        $text = in_array($n->nodeName, ['p', 'li', 'h1', 'h2', 'h3', 'strong', 'span', 'code', 'a'], true)
            ? ' »' . trim((string) preg_replace('/[ \t\r\n\f]+/', ' ', $n->textContent)) . '«' : '';   // nur ASCII-Leerraum zusammenfassen: geschützte Leerzeichen (z.&nbsp;B.) bleiben unterscheidbar
        $raus[] = $n->nodeName . ($attr !== [] ? ' ' . implode(' ', $attr) : '') . $text;
    }
    return $raus;
}

/** <main> als Rohtext: Kommentare entfernt, jeder Leerraum-Lauf ein Leerzeichen. Gleich heißt: gleiche Tags, Attribute in
 *  gleicher Schreibweise und Reihenfolge, gleicher Text und Leerraum zwischen Tags an denselben Stellen (sichtbar zwischen
 *  Inline-Elementen, z. B. den <li> der Kenntnisse). */
function main_roh(string $html): string
{
    if (!preg_match('~<main\b.*?</main>~s', $html, $m)) {
        return '';
    }
    return trim((string) preg_replace('/\s+/', ' ', (string) preg_replace('/<!--.*?-->/s', '', $m[0])));
}
