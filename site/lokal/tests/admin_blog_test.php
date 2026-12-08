<?php
// php site/lokal/tests/admin_blog_test.php  ·  Admin-Modul Blog über HTTP gegen den LOKALEN Server (Standard http://127.0.0.1:8090).
// Prüft Anmeldung, falsche Rechte, CSRF, Prüfregeln und Angriffstexte bis in die öffentliche Ausgabe.
// Zwei Testkonten (Rolle "admin" und "editor") werden mit Zufallspasswörtern angelegt und am Ende gelöscht.
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
require __DIR__ . '/db_schutz.php';

$BASIS = getenv('BASIS') ?: 'http://127.0.0.1:8090';
$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void { global $fehler; echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : "\n  $info") . "\n"; $fehler += $ok ? 0 : 1; }

final class Browser
{
    private string $kekse;
    public function __construct(private string $basis) { $this->kekse = tempnam(sys_get_temp_dir(), 'kekse'); }
    public function __destruct() { @unlink($this->kekse); }
    /** @return array{0:int,1:string,2:string} Status, Körper, Location */
    public function hole(string $pfad, ?array $post = null): array
    {
        $c = curl_init($this->basis . $pfad);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIEJAR => $this->kekse, CURLOPT_COOKIEFILE => $this->kekse]);
        if ($post !== null) { curl_setopt($c, CURLOPT_POSTFIELDS, http_build_query($post)); }
        $antwort = (string) curl_exec($c);
        $status = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        $kopfLaenge = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
        $kopf = substr($antwort, 0, $kopfLaenge);
        preg_match('/^Location: (.+)$/mi', $kopf, $m);
        return [$status, substr($antwort, $kopfLaenge), trim($m[1] ?? '')];
    }
    public function csrf(string $pfad): string
    {
        [, $html] = $this->hole($pfad);
        preg_match('/name="csrf_token" value="([a-f0-9]+)"/', $html, $m);
        return $m[1] ?? '';
    }
    public function anmelden(string $mail, string $passwort): void
    {
        $this->hole('/admin/login.php', ['csrf_token' => $this->csrf('/admin/login.php'), 'email' => $mail, 'password' => $passwort]);
    }
}

db_execute('DELETE FROM posts WHERE slug LIKE "admintest-%"');
db_execute('DELETE FROM users WHERE email IN ("editor-test@bp-solutions.at", "admin-test@bp-solutions.at")');
$adminPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("admin-test@bp-solutions.at", :h, "admin")', ['h' => password_hash($adminPasswort, PASSWORD_DEFAULT)]);
$editorPasswort = bin2hex(random_bytes(12));
db_execute('INSERT INTO users (email, password_hash, role) VALUES ("editor-test@bp-solutions.at", :h, "editor")', ['h' => password_hash($editorPasswort, PASSWORD_DEFAULT)]);

// 1. ohne Anmeldung
$gast = new Browser($BASIS);
[$s, , $ort] = $gast->hole('/admin/blog/');
pruefe('ohne Anmeldung: Umleitung zur Anmeldung', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");
[$s, , $ort] = $gast->hole('/admin/blog/edit.php', ['title' => 'x']);
pruefe('ohne Anmeldung: POST wird nicht angenommen', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");

// 2. falsche Rechte
$editor = new Browser($BASIS);
$editor->anmelden('editor-test@bp-solutions.at', $editorPasswort);
[$s, , $ort] = $editor->hole('/admin/blog/');
pruefe('Rolle editor: kein Zugang zum Blog-Modul', $s === 303 && str_ends_with($ort, '/admin/login.php'), "$s $ort");

// 3. Admin
$admin = new Browser($BASIS);
$admin->anmelden('admin-test@bp-solutions.at', $adminPasswort);
[$s, $html] = $admin->hole('/admin/blog/');
pruefe('Admin: Blog-Liste erreichbar', $s === 200 && str_contains($html, 'Neuer Eintrag'), (string) $s);

$angriff = [
    'kind' => 'artikel', 'title' => '<script>alert("t")</script> Titel', 'slug' => 'admintest-angriff', 'published_on' => '2026-11-20',
    'preview' => '"><img src=x onerror=alert(1)>', 'status' => 'published',
    'body' => "## Abschnitt\n\n<script>alert(1)</script>\n\n[klick](javascript:alert(1)) und [gut](https://example.org)\n\n<iframe src=\"https://evil.example\"></iframe>\n\n![x](https://evil.example/a.png)",
];
[$s] = $admin->hole('/admin/blog/edit.php', $angriff);
pruefe('CSRF fehlt: 403', $s === 403, (string) $s);
[$s] = $admin->hole('/admin/blog/edit.php', $angriff + ['csrf_token' => 'falsch']);
pruefe('CSRF falsch: 403', $s === 403, (string) $s);
pruefe('ohne gültiges CSRF nichts gespeichert', db_fetch_one('SELECT id FROM posts WHERE slug = "admintest-angriff"') === null);

[$s, , $ort] = $admin->hole('/admin/blog/edit.php', $angriff + ['csrf_token' => $admin->csrf('/admin/blog/edit.php')]);
pruefe('mit CSRF gespeichert', $s === 303 && str_ends_with($ort, '/admin/blog/'), "$s $ort");

[$s, $html] = $admin->hole('/admin/blog/edit.php', ['kind' => 'link', 'title' => 'Verweis', 'slug' => 'admintest-http', 'published_on' => '2026-11-21',
    'link_url' => 'http://example.org/x', 'status' => 'published', 'csrf_token' => $admin->csrf('/admin/blog/edit.php')]);
pruefe('Verweis mit http:// abgelehnt', $s === 200 && str_contains($html, 'https://') && db_fetch_one('SELECT id FROM posts WHERE slug = "admintest-http"') === null);
[$s, $html] = $admin->hole('/admin/blog/edit.php', ['kind' => 'link', 'title' => 'Verweis', 'slug' => 'admintest-js', 'published_on' => '2026-11-21',
    'link_url' => 'javascript:alert(1)', 'status' => 'published', 'csrf_token' => $admin->csrf('/admin/blog/edit.php')]);
pruefe('Verweis mit javascript: abgelehnt', db_fetch_one('SELECT id FROM posts WHERE slug = "admintest-js"') === null);
[$s] = $admin->hole('/admin/blog/edit.php', ['kind' => 'link', 'title' => 'Beitrag auf LinkedIn', 'slug' => 'admintest-verweis', 'published_on' => '2026-11-21',
    'link_url' => 'https://www.linkedin.com/posts/beispiel', 'source' => 'LinkedIn', 'preview' => 'Kurze Vorschau.', 'status' => 'published',
    'csrf_token' => $admin->csrf('/admin/blog/edit.php')]);
pruefe('gültiger Verweis gespeichert', $s === 303);
[$s] = $admin->hole('/admin/blog/edit.php', ['kind' => 'artikel', 'title' => 'Doppelt', 'slug' => 'admintest-angriff', 'published_on' => '2026-11-21',
    'body' => 'x', 'csrf_token' => $admin->csrf('/admin/blog/edit.php')]);
pruefe('doppelter Kurzname abgelehnt', $s === 200 && (int) db_fetch_one('SELECT COUNT(*) AS n FROM posts WHERE slug = "admintest-angriff"')['n'] === 1);

// 4. öffentliche Ausgabe
[$s, $liste] = $gast->hole('/blog/');
pruefe('Liste: Titel maskiert', str_contains($liste, '&lt;script&gt;alert(&quot;t&quot;)&lt;/script&gt; Titel') && !str_contains($liste, '<script>alert'));
pruefe('Liste: Vorschau maskiert', !str_contains($liste, '<img src=x') && str_contains($liste, '&quot;&gt;&lt;img src=x onerror=alert(1)&gt;'));
pruefe('Liste: Verweis mit Pfeil und Quelle', (bool) preg_match('#href="https://www\.linkedin\.com/posts/beispiel" rel="noopener noreferrer">Beitrag auf LinkedIn<span class="nach-aussen" aria-hidden="true"> ↗</span>#u', $liste)
    && str_contains($liste, 'Verweis · LinkedIn'));
[$s, $artikel] = $gast->hole('/blog/admintest-angriff/');
pruefe('Artikel erreichbar', $s === 200, (string) $s);
pruefe('Artikel: kein Skript, kein iframe, kein javascript:, kein fremdes Bild',
    !preg_match('#<script>alert|<iframe|href="javascript|<img src="https://evil#i', $artikel));
pruefe('Artikel: erlaubte Formate', str_contains($artikel, '<h2>Abschnitt</h2>') && str_contains($artikel, '<a href="https://example.org" rel="noopener noreferrer">gut</a>'));
[$s] = $gast->hole('/blog/admintest-verweis/');
pruefe('Verweis hat keine Artikelseite (404)', $s === 404, (string) $s);
[$s, $json] = $gast->hole('/api/public/posts/');
$daten = json_decode($json, true);
pruefe('API: Verweis mit externer Adresse, Artikel ohne Rohtext', $s === 200 && in_array('https://www.linkedin.com/posts/beispiel', array_column($daten['posts'] ?? [], 'url'), true)
    && !str_contains($json, '"body"'));

$id = (int) db_fetch_one('SELECT id FROM posts WHERE slug = "admintest-angriff"')['id'];
// 6. On- und offline direkt aus der Liste
$stand = static fn (): string => (string) db_fetch_one('SELECT status FROM posts WHERE id = :id', ['id' => $id])['status'];
[$s] = $admin->hole('/admin/blog/', ['action' => 'status', 'id' => $id, 'status' => 'draft']);
pruefe('Status ohne CSRF: 403, bleibt veröffentlicht', $s === 403 && $stand() === 'published');
[$s, $html] = $admin->hole('/admin/blog/');
pruefe('Liste: Knopf „Offline nehmen“ bei Veröffentlichtem', str_contains($html, '>Offline nehmen</button>'));
$admin->hole('/admin/blog/', ['action' => 'status', 'id' => $id, 'status' => 'draft', 'csrf_token' => $admin->csrf('/admin/blog/')]);
[$sa] = $gast->hole('/blog/admintest-angriff/');
pruefe('offline genommen: Entwurf, Artikelseite 404', $stand() === 'draft' && $sa === 404, $stand() . " $sa");
[, $html] = $admin->hole('/admin/blog/');
pruefe('Liste: Knopf „Online stellen“ bei Entwurf', str_contains($html, '>Online stellen</button>'));
$admin->hole('/admin/blog/', ['action' => 'status', 'id' => $id, 'status' => 'published', 'csrf_token' => $admin->csrf('/admin/blog/')]);
[$sa] = $gast->hole('/blog/admintest-angriff/');
pruefe('online gestellt: Artikelseite wieder da, Text unverändert', $stand() === 'published' && $sa === 200 && str_contains((string) db_fetch_one('SELECT body FROM posts WHERE id = :id', ['id' => $id])['body'], '## Abschnitt'));

// 5. Entwurf und Löschen
[$s] = $admin->hole('/admin/blog/', ['action' => 'delete', 'id' => $id]);
pruefe('Löschen ohne CSRF: 403', $s === 403 && db_fetch_one('SELECT id FROM posts WHERE id = :id', ['id' => $id]) !== null);
[$s] = $editor->hole('/admin/blog/', ['action' => 'delete', 'id' => $id, 'csrf_token' => $editor->csrf('/admin/login.php')]);
pruefe('Löschen als editor: abgewiesen', db_fetch_one('SELECT id FROM posts WHERE id = :id', ['id' => $id]) !== null);
[$s] = $admin->hole('/admin/blog/', ['action' => 'delete', 'id' => $id, 'csrf_token' => $admin->csrf('/admin/blog/')]);
pruefe('Löschen mit CSRF', db_fetch_one('SELECT id FROM posts WHERE id = :id', ['id' => $id]) === null);

db_execute('DELETE FROM posts WHERE slug LIKE "admintest-%"');
db_execute('DELETE FROM users WHERE email IN ("editor-test@bp-solutions.at", "admin-test@bp-solutions.at")');
echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
