<?php

declare(strict_types=1);

/*
 * Blog der schlichten Version: Markdown-Teilmenge, Eingabeprüfung, Datenbankzugriff.
 * Getestet in lokal/tests/blog_test.php (ohne DB) und lokal/tests/blog_db_test.php (mit lokaler DB).
 *
 * Erlaubtes Markdown: Absätze, ## und ### Überschriften, Listen (- / 1.), **fett**, *kursiv*, > Zitate,
 * Links nur mit http(s):// (rel="noopener noreferrer"), Bilder nur aus der Medienbibliothek (/uploads/…).
 * Sicherheit: Der gesamte Text wird zuerst maskiert (htmlspecialchars); danach erzeugt der Übersetzer nur die
 * eigenen, festen Tags. Eingegebenes HTML erscheint deshalb immer als Text, nie als Markup.
 */

const BLOG_ARTEN = ['artikel', 'link'];
const BLOG_BILD = '#^!\[([^\]]*)\]\((/uploads/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:jpe?g|png|webp))\)$#i';

function blog_markdown(string $text): string
{
    $text = str_replace(["\r\n", "\r"], "\n", $text);
    $text = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', '', $text);
    $html = [];
    foreach (preg_split('/\n[ \t]*\n/', $text) ?: [] as $block) {
        $block = trim($block, "\n");
        if (trim($block) === '') {
            continue;
        }
        $zeilen = explode("\n", $block);
        if (count($zeilen) === 1 && preg_match('/^(#{2,3}) +(.+)$/', $block, $m)) {
            $tag = strlen($m[1]) === 2 ? 'h2' : 'h3';
            $html[] = "<$tag>" . blog_inline(trim($m[2])) . "</$tag>";
        } elseif (blog_alle($zeilen, '/^[-*] +/')) {
            $html[] = blog_liste('ul', $zeilen, '/^[-*] +/');
        } elseif (blog_alle($zeilen, '/^\d+\. +/')) {
            $html[] = blog_liste('ol', $zeilen, '/^\d+\. +/');
        } elseif (blog_alle($zeilen, '/^> ?/')) {
            $innen = array_map(static fn (string $z): string => blog_inline((string) preg_replace('/^> ?/', '', $z)), $zeilen);
            $html[] = '<blockquote><p>' . implode("<br>\n", $innen) . '</p></blockquote>';
        } elseif (count($zeilen) === 1 && preg_match(BLOG_BILD, trim($block), $m)) {
            $html[] = '<figure><img src="' . h($m[2]) . '" alt="' . h($m[1]) . '" loading="lazy"></figure>';
        } else {
            $html[] = '<p>' . implode("<br>\n", array_map(static fn (string $z): string => blog_inline(trim($z)), $zeilen)) . '</p>';
        }
    }
    return implode("\n", $html);
}

function blog_alle(array $zeilen, string $muster): bool
{
    foreach ($zeilen as $z) {
        if (!preg_match($muster, $z)) {
            return false;
        }
    }
    return true;
}

function blog_liste(string $tag, array $zeilen, string $muster): string
{
    $punkte = array_map(static fn (string $z): string => '<li>' . blog_inline(trim((string) preg_replace($muster, '', $z))) . '</li>', $zeilen);
    return "<$tag>\n" . implode("\n", $punkte) . "\n</$tag>";
}

/** Inline-Formate auf bereits maskiertem Text. Links werden zuerst durch Platzhalter ersetzt. */
function blog_inline(string $roh): string
{
    $t = h($roh);
    $links = [];
    $t = (string) preg_replace_callback('#\[([^\]\n]+)\]\((https?://[^\s()<>]+)\)#i', static function (array $m) use (&$links): string {
        $links[] = '<a href="' . $m[2] . '" rel="noopener noreferrer">' . $m[1] . '</a>';   // beide Teile sind schon maskiert
        return "\x01" . (count($links) - 1) . "\x01";
    }, $t);
    $t = (string) preg_replace('/\*\*(?=\S)(.+?)(?<=\S)\*\*/', '<strong>$1</strong>', $t);
    $t = (string) preg_replace('/(?<![*\w])\*(?=\S)(.+?)(?<=\S)\*(?!\*)/', '<em>$1</em>', $t);
    return (string) preg_replace_callback("/\x01(\d+)\x01/", static fn (array $m): string => $links[(int) $m[1]] ?? '', $t);
}

/**
 * Prüft und bereinigt die Eingaben aus dem Admin-Formular.
 * @return array{0: array<string, mixed>, 1: array<string, string>} [bereinigte Werte, Fehler je Feld]
 */
function blog_pruefen(array $e): array
{
    $text = static fn (string $k, int $max): string => mb_substr(trim((string) ($e[$k] ?? '')), 0, $max);
    $art = in_array($e['kind'] ?? '', BLOG_ARTEN, true) ? (string) $e['kind'] : 'artikel';
    $titel = $text('title', 190);
    $kurz = slugify($text('slug', 140) !== '' ? $text('slug', 140) : $titel);
    $datum = $text('published_on', 10);
    $v = [
        'title' => $titel,
        'slug' => $kurz,
        'kind' => $art,
        'published_on' => $datum,
        'preview' => $text('preview', 600),
        'body' => $art === 'artikel' ? $text('body', 60000) : '',
        'link_url' => $art === 'link' ? $text('link_url', 500) : '',
        'source' => $text('source', 120),
        'status' => status_value((string) ($e['status'] ?? 'draft')),
        'cover_media_id' => filter_var($e['cover_media_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null,
    ];
    $f = [];
    if ($titel === '') {
        $f['title'] = 'Bitte einen Titel angeben.';
    } elseif ($kurz === '') {
        $f['slug'] = 'Bitte einen Kurznamen aus Buchstaben oder Ziffern angeben.';
    }
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $datum, $d) || !checkdate((int) $d[2], (int) $d[3], (int) $d[1])) {
        $f['published_on'] = 'Bitte ein Datum im Format JJJJ-MM-TT angeben.';
    }
    if ($art === 'link') {
        $url = $v['link_url'];
        if (!preg_match('#^https://[^\s<>"]+$#', $url) || filter_var($url, FILTER_VALIDATE_URL) === false || parse_url($url, PHP_URL_HOST) === null) {
            $f['link_url'] = 'Bitte eine vollständige Adresse mit https:// angeben.';
        }
    } elseif ($v['body'] === '') {
        $f['body'] = 'Bitte einen Text schreiben.';
    }
    return [$v, $f];
}

/* ---------- Datenbank ---------- */

const BLOG_FELDER = 'p.id, p.title, p.slug, p.kind, p.published_on, p.preview, p.body, p.link_url, p.source, p.status, p.cover_media_id, m.file_path AS cover_file_path, m.alt_text AS cover_alt_text';

function blog_oeffentlich(): array
{
    return db_fetch_all(
        'SELECT ' . BLOG_FELDER . ' FROM posts p LEFT JOIN media m ON m.id = p.cover_media_id
         WHERE p.status = "published" ORDER BY p.published_on DESC, p.id DESC'
    );
}

function blog_oeffentlich_eins(string $slug): ?array
{
    return db_fetch_one(
        'SELECT ' . BLOG_FELDER . ' FROM posts p LEFT JOIN media m ON m.id = p.cover_media_id
         WHERE p.status = "published" AND p.kind = "artikel" AND p.slug = :slug LIMIT 1',
        ['slug' => $slug]
    );
}

function blog_alle_admin(): array
{
    return db_fetch_all('SELECT ' . BLOG_FELDER . ' FROM posts p LEFT JOIN media m ON m.id = p.cover_media_id ORDER BY p.published_on DESC, p.id DESC');
}

function blog_holen(int $id): ?array
{
    return db_fetch_one('SELECT ' . BLOG_FELDER . ' FROM posts p LEFT JOIN media m ON m.id = p.cover_media_id WHERE p.id = :id', ['id' => $id]);
}

function blog_kurzname_frei(string $slug, ?int $ohneId): bool
{
    $row = db_fetch_one('SELECT id FROM posts WHERE slug = :slug AND id <> :id LIMIT 1', ['slug' => $slug, 'id' => $ohneId ?? 0]);
    return $row === null;
}

/** Speichert bereinigte Werte aus blog_pruefen(); gibt die ID zurück. */
function blog_speichern(array $v, ?int $id = null): int
{
    $werte = [
        'title' => $v['title'], 'slug' => $v['slug'], 'kind' => $v['kind'], 'published_on' => $v['published_on'],
        'preview' => $v['preview'], 'body' => $v['body'], 'link_url' => $v['link_url'] !== '' ? $v['link_url'] : null,
        'source' => $v['source'], 'status' => $v['status'], 'cover_media_id' => $v['cover_media_id'],
    ];
    if ($id === null) {
        db_execute(
            'INSERT INTO posts (title, slug, kind, published_on, preview, body, link_url, source, status, cover_media_id)
             VALUES (:title, :slug, :kind, :published_on, :preview, :body, :link_url, :source, :status, :cover_media_id)',
            $werte
        );
        return (int) db()->lastInsertId();
    }
    db_execute(
        'UPDATE posts SET title = :title, slug = :slug, kind = :kind, published_on = :published_on, preview = :preview,
         body = :body, link_url = :link_url, source = :source, status = :status, cover_media_id = :cover_media_id WHERE id = :id',
        $werte + ['id' => $id]
    );
    return $id;
}

function blog_loeschen(int $id): void
{
    db_execute('DELETE FROM posts WHERE id = :id', ['id' => $id]);
}

/** Öffentliche Darstellung eines Eintrags (für JSON-Endpunkt und Seiten). Artikeltext nur als gesäubertes HTML. */
function blog_oeffentlich_form(array $p, bool $mitText): array
{
    $eintrag = [
        'title' => $p['title'], 'slug' => $p['slug'], 'kind' => $p['kind'], 'published_on' => $p['published_on'],
        'preview' => $p['preview'], 'source' => $p['source'],
        'url' => $p['kind'] === 'link' ? $p['link_url'] : '/blog/' . $p['slug'] . '/',
        'cover' => $p['cover_file_path'] ? ['src' => '/' . ltrim((string) $p['cover_file_path'], '/'), 'alt' => (string) $p['cover_alt_text']] : null,
    ];
    if ($mitText && $p['kind'] === 'artikel') {
        $eintrag['body_html'] = blog_markdown((string) $p['body']);
    }
    return $eintrag;
}
