<?php

declare(strict_types=1);

/*
 * Rechtstexte der schlichten Version (/impressum/, /datenschutz/): feste Abschnitte und der Übersetzer für ihre
 * formatierten Texte (Feldart „formatiert“, Admin „Texte“). Getestet in lokal/tests/recht_test.php.
 *
 * Abschnitte und Sprungmarken sind fest im Code, nicht im Admin änderbar: /datenschutz/#ki-assistent wird aus dem
 * 3D-Raum verlinkt (web/src/site-config.js, CHAT_PRIVACY_URL). Das Impressum hat heute keine Sprungmarken; seine
 * Schlüssel benennen nur die Felder.
 *
 * Erlaubte Formatierung (bewusst kleiner als im Blog, dafür mit den Bausteinen der Rechtsseiten):
 *   Leerzeile = neuer Absatz, Zeilenumbruch = neue Zeile im Absatz, **fett**, `Code`,
 *   Liste („- Punkt“), Begriffsliste („- **Begriff**: Erklärung“ in jeder Zeile → Kästchen wie „Ihre Rechte“),
 *   Kasten („> “ vor jeder Zeile → grau hinterlegter Kasten wie die Anschrift im Impressum),
 *   Links nur [Text](https://…), [Text](mailto:name@domain.at) und [Text](tel:+43…).
 * Sicherheit wie im Blog: Der ganze Text wird zuerst maskiert (htmlspecialchars); danach entstehen nur die festen
 * Tags oben. Eingegebenes HTML erscheint immer als Text. Der Blog-Übersetzer (app/blog.php) bleibt unverändert.
 */

const RECHT_ABSCHNITTE = [
    'impressum' => ['anbieter', 'kontakt', 'gewerbe', 'umsatzsteuer', 'offenlegung', 'marie', 'haftung', 'urheberrecht', 'bildnachweis'],
    'datenschutz' => ['verantwortlicher', 'erhobene-daten', 'kontaktformular', 'hosting', 'schriften', 'ki-assistent', 'cookies', 'reichweitenmessung', 'rechte', 'beschwerderecht'],
];

const RECHT_LINK = '#\[([^\]\n]+)\]\((https://[^\s()<>\x01]+|mailto:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|tel:\+?[0-9]{3,20})\)#';
/** Steuerzeichen, die nie in einen Text gehören (Tab und Zeilenumbruch bleiben), als feste Liste für den Rückfall ohne preg. */
const RECHT_STEUERZEICHEN = ["\x00", "\x01", "\x02", "\x03", "\x04", "\x05", "\x06", "\x07", "\x08", "\x0B", "\x0C", "\x0E", "\x0F",
    "\x10", "\x11", "\x12", "\x13", "\x14", "\x15", "\x16", "\x17", "\x18", "\x19", "\x1A", "\x1B", "\x1C", "\x1D", "\x1E", "\x1F", "\x7F"];
const RECHT_BEGRIFF = '/^[-*] +\*\*([^*\n]+)\*\*: +(\S.*)$/u';
const RECHT_LISTE = '/^[-*] +/';
const RECHT_KASTEN = '/^> ?/';

/** Feldname zu einer Sprungmarke: „ki-assistent“ → „ki_assistent“ (Feldnamen nur a-z, 0-9, _). */
function recht_feld(string $abschnitt): string
{
    return str_replace('-', '_', $abschnitt);
}

function recht_markdown(string $text): string
{
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $ohne = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $text);
    $bloecke = $ohne === null ? false : preg_split('/\n[ \t]*\n/', $ohne);
    if ($bloecke === false) {
        error_log('Rechtstexte: Formatierung fehlgeschlagen');
        return trim($text) === '' ? '' : '<p>' . h(str_replace(RECHT_STEUERZEICHEN, '', $text)) . '</p>';   // sicherer Rückfall: maskierter Text
    }
    $html = [];
    foreach ($bloecke as $block) {
        $block = trim($block, "\n");
        if (trim($block) === '') {
            continue;
        }
        $zeilen = explode("\n", $block);
        if (recht_alle($zeilen, RECHT_BEGRIFF)) {
            $punkte = array_map(static function (string $z): string {
                preg_match(RECHT_BEGRIFF, $z, $m);
                return "<div class=\"recht-punkt\">\n<strong>" . recht_inline(trim($m[1])) . "</strong>\n<span>" . recht_inline(trim($m[2])) . "</span>\n</div>";
            }, $zeilen);
            $html[] = "<div class=\"rechte\">\n" . implode("\n", $punkte) . "\n</div>";
        } elseif (recht_alle($zeilen, RECHT_LISTE)) {
            $punkte = array_map(static fn (string $z): string => '<li>' . recht_inline(trim((string) preg_replace(RECHT_LISTE, '', $z))) . '</li>', $zeilen);
            $html[] = "<ul>\n" . implode("\n", $punkte) . "\n</ul>";
        } elseif (recht_alle($zeilen, RECHT_KASTEN)) {
            $innen = array_map(static fn (string $z): string => (string) preg_replace(RECHT_KASTEN, '', $z), $zeilen);
            $html[] = "<div class=\"recht-kasten\">\n" . recht_absatz($innen) . "\n</div>";
        } else {
            $html[] = recht_absatz($zeilen);
        }
    }
    return implode("\n", $html);
}

function recht_alle(array $zeilen, string $muster): bool
{
    foreach ($zeilen as $z) {
        if (!preg_match($muster, $z)) {
            return false;
        }
    }
    return true;
}

function recht_absatz(array $zeilen): string
{
    return '<p>' . implode("<br>\n", array_map(static fn (string $z): string => recht_inline(trim($z)), $zeilen)) . '</p>';
}

/** Inline-Formate auf maskiertem Text. Code, dann Links werden zuerst durch Platzhalter (\x01n\x01) ersetzt. */
function recht_inline(string $roh): string
{
    $sauber = str_replace("\x01", '', $roh);
    $t = h($sauber);
    $teile = [];
    $merke = static function (string $html) use (&$teile): string {
        $teile[] = $html;
        return "\x01" . (count($teile) - 1) . "\x01";
    };
    // Code zuerst: sein Inhalt (schon maskiert) bleibt wörtlich und wird von Link und Fett nicht mehr angefasst.
    $t = preg_replace_callback('/`([^`\n]+)`/', static fn (array $m): string => $merke('<code>' . $m[1] . '</code>'), $t);
    $t = $t === null ? null : preg_replace_callback(RECHT_LINK, static fn (array $m): string => $merke(
        '<a href="' . $m[2] . '"' . (str_starts_with($m[2], 'https://') ? ' rel="noopener noreferrer"' : '') . '>' . $m[1] . '</a>'   // beide Teile schon maskiert
    ), $t);
    $t = $t === null ? null : preg_replace('/\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*/', '<strong>$1</strong>', $t);
    // Ein Link kann einen Code-Platzhalter enthalten: so lange zurücksetzen, bis keiner mehr da ist (höchstens so oft wie Teile).
    for ($i = 0; $t !== null && $i <= count($teile) && str_contains($t, "\x01"); $i++) {
        $t = preg_replace_callback("/\x01(\d+)\x01/", static fn (array $m): string => $teile[(int) $m[1]] ?? '', $t);
    }
    if ($t === null) {
        error_log('Rechtstexte: Formatierung fehlgeschlagen');
        return h($sauber);   // sicherer Rückfall: maskierter Text, nie rohes HTML
    }
    return $t;
}

/**
 * Prüfung beim Speichern im Admin (zusätzlich zur Höchstlänge): HTML und nicht erkannte Links würden auf der Seite
 * als sichtbarer Text erscheinen – bei Rechtstexten lieber vorher melden. Gibt die Fehlermeldung oder null zurück.
 */
function recht_fehler(string $text): ?string
{
    if (!mb_check_encoding($text, 'UTF-8')) {
        return 'Der Text enthält ungültige Zeichen (keine gültige UTF-8-Kodierung). Bitte den Text in einem einfachen Editor neu einfügen.';
    }
    if (preg_match('/[\x{202A}-\x{202E}\x{2066}-\x{2069}]/u', $text)) {
        return 'Der Text enthält unsichtbare Richtungs-Steuerzeichen (Links-nach-rechts-/Rechts-nach-links-Überschreibung). Sie können Text verfälscht darstellen; bitte den Text in einem einfachen Editor neu einfügen.';
    }
    if (preg_match('#<[a-z/!]#i', $text)) {
        return 'Bitte kein HTML eingeben (z. B. <p> oder <a>). Formatierung siehe „So formatieren Sie die Abschnittstexte“.';
    }
    $klammern = preg_match_all('/\]\(/', $text);
    $links = preg_match_all(RECHT_LINK, h($text), $treffer);
    foreach ($treffer[2] ?? [] as $adresse) {
        if (str_contains($adresse, '`')) {
            return 'Ein Link enthält ein Rückwärts-Hochkomma (`) in der Adresse. Die Adresse darf keine Code-Markierung enthalten; bitte das Zeichen entfernen.';
        }
    }
    if ($klammern !== $links) {
        return 'Ein Link wurde nicht erkannt. Erlaubt sind nur [Text](https://…), [Text](mailto:name@domain.at) und [Text](tel:+43…), ohne Leerzeichen in der Adresse.';
    }
    return null;
}

/** Ein Abschnitt der Rechtsseiten; $id = feste Sprungmarke (leer: ohne id, wie im Impressum). */
function recht_abschnitt_html(string $titel, string $text, string $id = ''): string
{
    return '    <div class="recht-abschnitt"' . ($id !== '' ? ' id="' . h($id) . '"' : '') . ">\n"
        . '      <h2>' . h($titel) . "</h2>\n"
        . recht_markdown($text) . "\n"
        . '    </div>';
}
