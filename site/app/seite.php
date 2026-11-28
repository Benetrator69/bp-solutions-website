<?php

declare(strict_types=1);

// Rahmen für alle Seiten der schlichten Version (PHP-Vorlagen in app/seiten/): Kopfbereich, Kopf und Fuß aus
// app/vorlagen/, aktueller Menüpunkt mit aria-current markiert. Statische Seiten mit Rahmen-Marken gibt es seit Teil 4 nicht mehr.
// Jede Seite wird hier auch für die Besucherstatistik vorgemerkt (gezählt erst am Ende der Anfrage, nur GET mit Status 200).
require_once __DIR__ . '/statistik.php';

function schlicht_vorlage(string $name): string
{
    return trim((string) file_get_contents(__DIR__ . '/vorlagen/' . $name));
}

function schlicht_markiere(string $kopf, string $pfad): string
{
    return (string) preg_replace_callback('#<a href="(/[^"]*)"([^>]*)>#', static function (array $m) use ($pfad): string {
        if ($m[1] === $pfad) {
            return '<a href="' . $m[1] . '"' . $m[2] . ' aria-current="page">';
        }
        if ($m[1] !== '/start/' && $m[1] !== '/' && str_starts_with($pfad, $m[1])) {
            return '<a href="' . $m[1] . '"' . $m[2] . ' aria-current="true">';
        }
        return $m[0];
    }, $kopf);
}

/** $kopfZusatz: festes Markup aus dem Code (z. B. ein Skript nur für diese Seite) vor </head>, nie Texte aus dem CMS. */
function schlicht_seite_anfang(string $titel, string $beschreibung, string $pfad, bool $noindex = false, string $kopfZusatz = ''): string
{
    statistik_beim_ende('aufruf', $pfad);
    return "<!doctype html>\n<html lang=\"de\">\n<head>\n" . schlicht_vorlage('kopfbereich.html') . "\n"
        . ($noindex ? "<meta name=\"robots\" content=\"noindex\">\n" : '')
        . '<title>' . h($titel) . "</title>\n"
        . '<meta name="description" content="' . h($beschreibung) . "\">\n"
        . ($kopfZusatz !== '' ? $kopfZusatz . "\n" : '')
        . "</head>\n<body>\n"
        . schlicht_markiere(schlicht_vorlage('kopf.html'), $pfad) . "\n\n";
}

function schlicht_seite_ende(): string
{
    return "\n" . schlicht_vorlage('fuss.html') . "\n</body>\n</html>\n";
}

/** „2026-11-22“ → „22. November 2026“ */
function schlicht_datum(string $iso): string
{
    $monate = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $iso, $m)) {
        return $iso;
    }
    return (int) $m[3] . '. ' . $monate[(int) $m[2] - 1] . ' ' . $m[1];
}
