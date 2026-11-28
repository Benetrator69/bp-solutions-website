<?php

declare(strict_types=1);

// Admin-Modul „Blog“: Eintrag anlegen oder bearbeiten (Artikel oder Verweis). Prüfung in app/blog.php (blog_pruefen).
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../../app/blog.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null;
$post = $id ? blog_holen($id) : null;
if ($id && $post === null) {
    http_response_code(404);
    exit('Eintrag nicht gefunden');
}
$media = db_fetch_all('SELECT id, original_name, alt_text FROM media ORDER BY created_at DESC, id DESC LIMIT 200');
$fehler = [];

if (request_method() === 'POST') {
    verify_csrf();
    [$werte, $fehler] = blog_pruefen($_POST);
    if ($werte['cover_media_id'] !== null && db_fetch_one('SELECT id FROM media WHERE id = :id', ['id' => $werte['cover_media_id']]) === null) {
        $fehler['cover_media_id'] = 'Das Bild gibt es nicht in der Medienbibliothek.';
    }
    if (!isset($fehler['slug']) && $werte['slug'] !== '' && !blog_kurzname_frei($werte['slug'], $id)) {
        $fehler['slug'] = 'Dieser Kurzname ist schon vergeben.';
    }
    if ($fehler === []) {
        blog_speichern($werte, $id);
        redirect('/admin/blog/');
    }
    $post = $werte + ['id' => $id];
}

$post = $post ?: ['title' => '', 'slug' => '', 'kind' => 'artikel', 'published_on' => date('Y-m-d'), 'preview' => '', 'body' => '',
    'link_url' => '', 'source' => '', 'status' => 'draft', 'cover_media_id' => null];

admin_header($id ? 'Blog-Eintrag bearbeiten' : 'Blog-Eintrag anlegen');
if ($fehler !== []) {
    echo '<div class="notice error" role="alert"><strong>Bitte prüfen:</strong><ul>';
    foreach ($fehler as $text) {
        echo '<li>' . h($text) . '</li>';
    }
    echo '</ul></div>';
}
$artikel = $post['kind'] !== 'link';
?>
<form class="panel stack" method="post">
  <?= csrf_field() ?>
  <fieldset>
    <legend>Art</legend>
    <label><input type="radio" name="kind" value="artikel"<?= $artikel ? ' checked' : '' ?>> Artikel (hier geschrieben)</label>
    <label><input type="radio" name="kind" value="link"<?= $artikel ? '' : ' checked' ?>> Verweis (Beitrag woanders, z. B. LinkedIn)</label>
  </fieldset>
  <label>Titel <input name="title" required maxlength="190" value="<?= h((string) $post['title']) ?>"></label>
  <label>Kurzname für die Adresse (leer = aus dem Titel) <input name="slug" maxlength="140" pattern="[a-z0-9-]*" value="<?= h((string) $post['slug']) ?>"></label>
  <label>Datum <input type="date" name="published_on" required value="<?= h((string) $post['published_on']) ?>"></label>
  <label>Kurze Vorschau (höchstens 600 Zeichen) <textarea name="preview" maxlength="600" rows="3"><?= h((string) $post['preview']) ?></textarea></label>

  <h2>Nur für Artikel</h2>
  <label>Text
    <textarea name="body" rows="16"><?= h((string) $post['body']) ?></textarea>
  </label>
  <p class="notice">Erlaubt: Leerzeile = neuer Absatz · <code>## Überschrift</code>, <code>### Unterüberschrift</code> · <code>- Punkt</code> bzw. <code>1. Punkt</code> · <code>**fett**</code>, <code>*kursiv*</code> · <code>&gt; Zitat</code> · <code>[Text](https://adresse)</code> · Bild aus der Medienbibliothek in eigener Zeile: <code>![Beschreibung](/uploads/datei.webp)</code>. HTML wird nicht ausgeführt, sondern als Text angezeigt.</p>
  <label>Titelbild (optional)
    <select name="cover_media_id">
      <option value="">Kein Bild</option>
      <?php foreach ($media as $m): ?>
        <option value="<?= h((string) $m['id']) ?>"<?= (string) $post['cover_media_id'] === (string) $m['id'] ? ' selected' : '' ?>><?= h($m['original_name'] . ($m['alt_text'] ? ' – ' . $m['alt_text'] : ' (ohne Alt-Text)')) ?></option>
      <?php endforeach; ?>
    </select>
  </label>

  <h2>Nur für Verweise</h2>
  <label>Adresse des Beitrags (nur https://) <input type="url" name="link_url" maxlength="500" pattern="https://.+" value="<?= h((string) $post['link_url']) ?>"></label>
  <label>Quelle (z. B. LinkedIn) <input name="source" maxlength="120" value="<?= h((string) $post['source']) ?>"></label>

  <label>Status <?= status_select((string) $post['status']) ?></label>
  <button type="submit">Speichern</button>
</form>
<?php admin_footer(); ?>
