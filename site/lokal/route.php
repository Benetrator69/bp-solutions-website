<?php
// Regeln des lokalen Routers (php -S). Reine Funktion, getestet in route_test.php.
// Ergebnis: ['serve', '/pfad/zur/datei'] | ['redirect', '/ziel/'] | ['rewrite', '/datei.php', 'abfrage'] | ['notfound', '']
declare(strict_types=1);

const SCHLICHT_GESPERRT = [
    '#^/\.#',                       // .env.php, .htaccess, .gitignore …
    '#^/(storage|vendor|lokal|database|app|docs)(/|$)#',
    '#^/(composer\.(json|lock)|package\.json)$#',
    '#\.(sql|sql\.gz|bak|md|log|rtf)$#i',
    '#errorlog\.txt$#',
];

function schlicht_route(string $uri, string $docroot): array
{
    $teile = explode('?', $uri, 2);
    $pfad = rawurldecode($teile[0]);
    $abfrage = isset($teile[1]) ? '?' . $teile[1] : '';

    if ($pfad === '' || $pfad[0] !== '/' || str_contains($pfad, "\0")) {
        return ['notfound', ''];
    }
    foreach (explode('/', $pfad) as $segment) {
        if ($segment === '..' || $segment === '.') {
            return ['notfound', ''];
        }
    }
    foreach (SCHLICHT_GESPERRT as $muster) {
        if (preg_match($muster, $pfad)) {
            return ['notfound', ''];
        }
    }

    // Am Server gezählt (app/statistik.php): „/“ und das Lebenslauf-PDF laufen über PHP (wie die RewriteRules in der .htaccess)
    $gezaehlt = ['/' => '/raum.php', '/lebenslauf.pdf' => '/lebenslauf-pdf.php'];
    if (isset($gezaehlt[$pfad]) && is_file(rtrim($docroot, '/') . $gezaehlt[$pfad])) {
        return ['rewrite', $gezaehlt[$pfad], ltrim($abfrage, '?')];
    }

    // Blog-Artikel: /blog/<kurzname>/ → /blog/beitrag.php?slug=<kurzname> (wie RewriteRule in der .htaccess)
    if (preg_match('#^/blog/([a-z0-9-]+)(/?)$#', $pfad, $m) && !is_file(rtrim($docroot, '/') . $pfad)) {
        return $m[2] === '' ? ['redirect', $pfad . '/' . $abfrage] : ['rewrite', '/blog/beitrag.php', 'slug=' . $m[1]];
    }

    $voll = rtrim($docroot, '/') . $pfad;
    if (is_dir($voll)) {
        if (!str_ends_with($pfad, '/')) {
            return ['redirect', $pfad . '/' . $abfrage];
        }
        foreach (['index.html', 'index.php'] as $index) {
            if (is_file($voll . $index)) {
                return ['serve', $pfad . $index];
            }
        }
        return ['notfound', ''];
    }
    if (is_file($voll)) {
        return ['serve', $pfad];
    }
    return ['notfound', ''];
}
