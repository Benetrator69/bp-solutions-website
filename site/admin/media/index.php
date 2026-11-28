<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../_layout.php';

require_admin();
$error = '';

function media_formats(): array
{
    return [
        'project_cover' => ['label' => 'Projekt-Titelbild 4:5', 'width' => 1200, 'height' => 1500],
        'project_wide' => ['label' => 'Projekt-Breitbild 16:10', 'width' => 1600, 'height' => 1000],
        'square' => ['label' => 'Quadrat 1:1', 'width' => 1200, 'height' => 1200],
    ];
}

function load_image_resource(string $path, string $mime)
{
    if ($mime === 'image/jpeg') {
        return imagecreatefromjpeg($path);
    }
    if ($mime === 'image/png') {
        return imagecreatefrompng($path);
    }
    if ($mime === 'image/webp' && function_exists('imagecreatefromwebp')) {
        return imagecreatefromwebp($path);
    }

    return false;
}

function save_cropped_image(string $source, string $target, string $mime, array $info, array $format): bool
{
    if (!extension_loaded('gd')) {
        return false;
    }

    $image = load_image_resource($source, $mime);
    if (!$image) {
        return false;
    }

    $sourceWidth = max(1, (int) $info[0]);
    $sourceHeight = max(1, (int) $info[1]);
    $targetWidth = (int) $format['width'];
    $targetHeight = (int) $format['height'];

    $cropX = (int) ($_POST['crop_x'] ?? 0);
    $cropY = (int) ($_POST['crop_y'] ?? 0);
    $cropW = (int) ($_POST['crop_w'] ?? 0);
    $cropH = (int) ($_POST['crop_h'] ?? 0);

    if ($cropW <= 0 || $cropH <= 0) {
        $sourceRatio = $sourceWidth / $sourceHeight;
        $targetRatio = $targetWidth / $targetHeight;
        if ($sourceRatio > $targetRatio) {
            $cropH = $sourceHeight;
            $cropW = (int) round($sourceHeight * $targetRatio);
            $cropX = (int) round(($sourceWidth - $cropW) / 2);
            $cropY = 0;
        } else {
            $cropW = $sourceWidth;
            $cropH = (int) round($sourceWidth / $targetRatio);
            $cropX = 0;
            $cropY = (int) round(($sourceHeight - $cropH) / 2);
        }
    }

    $cropX = max(0, min($cropX, $sourceWidth - 1));
    $cropY = max(0, min($cropY, $sourceHeight - 1));
    $cropW = max(1, min($cropW, $sourceWidth - $cropX));
    $cropH = max(1, min($cropH, $sourceHeight - $cropY));

    $canvas = imagecreatetruecolor($targetWidth, $targetHeight);
    imagecopyresampled($canvas, $image, 0, 0, $cropX, $cropY, $targetWidth, $targetHeight, $cropW, $cropH);

    $saved = $mime === 'image/png'
        ? imagepng($canvas, $target, 8)
        : ($mime === 'image/webp' ? imagewebp($canvas, $target, 86) : imagejpeg($canvas, $target, 86));

    imagedestroy($canvas);
    imagedestroy($image);
    return $saved;
}

if (request_method() === 'POST') {
    verify_csrf();
    $action = post_string('action', 40);

    if ($action === 'upload') {
        $file = $_FILES['image'] ?? null;
        $altText = post_string('alt_text', 255);
        $caption = post_string('caption', 255);
        $formats = media_formats();
        $formatKey = post_string('format', 40);
        $format = $formats[$formatKey] ?? $formats['project_cover'];

        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            $error = 'Upload fehlgeschlagen.';
        } else {
            $config = app_config();
            $maxBytes = (int) $config['max_upload_bytes'];
            $tmp = (string) $file['tmp_name'];
            $size = (int) $file['size'];
            $original = basename((string) $file['name']);
            $info = getimagesize($tmp);
            $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
            $mime = is_array($info) ? (string) ($info['mime'] ?? '') : '';
            $pixels = is_array($info) ? ((int) $info[0] * (int) $info[1]) : 0;

            if (!is_uploaded_file($tmp) || $size <= 0 || $size > $maxBytes || !isset($allowed[$mime])) {
                $error = 'Nur JPG, PNG oder WEBP bis 5 MB erlaubt.';
            } elseif ($pixels <= 0 || $pixels > (int) $config['max_upload_pixels']) {
                $error = 'Bildabmessungen sind zu gross.';
            } else {
                $subdir = date('Y/m');
                $targetDir = rtrim((string) $config['upload_dir'], '/') . '/' . $subdir;
                if (!is_dir($targetDir) && !mkdir($targetDir, 0755, true)) {
                    $error = 'Upload-Verzeichnis konnte nicht erstellt werden.';
                }
                $filename = bin2hex(random_bytes(16)) . '.' . $allowed[$mime];
                $target = $targetDir . '/' . $filename;
                if ($error === '' && !save_cropped_image($tmp, $target, $mime, $info, $format)) {
                    $error = 'Datei konnte nicht gespeichert werden.';
                } elseif ($error === '') {
                    $finalSize = filesize($target) ?: $size;
                    db_execute(
                        'INSERT INTO media (file_path, original_name, mime_type, size_bytes, width, height, alt_text, caption)
                         VALUES (:file_path, :original_name, :mime_type, :size_bytes, :width, :height, :alt_text, :caption)',
                        [
                            'file_path' => trim((string) $config['upload_url'], '/') . '/' . $subdir . '/' . $filename,
                            'original_name' => $original,
                            'mime_type' => $mime,
                            'size_bytes' => $finalSize,
                            'width' => (int) $format['width'],
                            'height' => (int) $format['height'],
                            'alt_text' => $altText,
                            'caption' => $caption,
                        ]
                    );
                    redirect('/admin/media/');
                }
            }
        }
    }

    if ($action === 'update') {
        db_execute(
            'UPDATE media SET alt_text = :alt_text, caption = :caption WHERE id = :id',
            [
                'id' => post_int('id'),
                'alt_text' => post_string('alt_text', 255),
                'caption' => post_string('caption', 255),
            ]
        );
        redirect('/admin/media/');
    }
}

$media = db_fetch_all('SELECT * FROM media ORDER BY created_at DESC, id DESC LIMIT 200');
admin_header('Medien');
if ($error !== '') {
    echo '<p class="notice error">' . h($error) . '</p>';
}
$formats = media_formats();
?>
<section class="panel">
  <h2>Bild hochladen</h2>
  <form class="stack" method="post" enctype="multipart/form-data" id="media-upload-form">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="upload">
    <input type="hidden" name="crop_x" id="crop_x">
    <input type="hidden" name="crop_y" id="crop_y">
    <input type="hidden" name="crop_w" id="crop_w">
    <input type="hidden" name="crop_h" id="crop_h">
    <label>Format
      <select name="format" id="media-format">
        <?php foreach ($formats as $key => $format): ?>
          <option value="<?= h($key) ?>" data-width="<?= h((string) $format['width']) ?>" data-height="<?= h((string) $format['height']) ?>">
            <?= h($format['label']) ?> — <?= h((string) $format['width']) ?> × <?= h((string) $format['height']) ?> px
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label>Bild <input type="file" name="image" id="media-image" accept="image/jpeg,image/png,image/webp" required></label>
    <div class="cropper" id="cropper" hidden>
      <canvas id="crop-canvas" width="480" height="600"></canvas>
      <label>Zoom <input type="range" id="crop-zoom" min="1" max="3" step="0.01" value="1"></label>
      <small>Bild im Rahmen ziehen. Gespeichert wird exakt das gewählte Format.</small>
    </div>
    <label>Alt-Text <input name="alt_text" required></label>
    <label>Caption <input name="caption"></label>
    <button type="submit">Hochladen</button>
  </form>
</section>

<section class="panel">
  <h2>Bibliothek</h2>
  <table>
    <thead><tr><th>Bild</th><th>Alt-Text</th><th>Caption</th><th>Pfad</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($media as $item): ?>
        <?php $imageUrl = url_path('/' . $item['file_path']); ?>
        <tr>
          <td>
            <img class="thumb" src="<?= h($imageUrl) ?>" alt="<?= h($item['alt_text']) ?>" onerror="this.hidden=true;this.nextElementSibling.hidden=false">
            <span class="thumb-error" hidden>Bild nicht erreichbar</span>
          </td>
          <td colspan="3">
            <form class="stack" method="post">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="update">
              <input type="hidden" name="id" value="<?= h((string) $item['id']) ?>">
              <label>Alt-Text <input name="alt_text" value="<?= h($item['alt_text']) ?>"></label>
              <label>Caption <input name="caption" value="<?= h($item['caption']) ?>"></label>
              <small>/<?= h($item['file_path']) ?></small>
              <small><a href="<?= h($imageUrl) ?>" target="_blank" rel="noopener">Direkte Bild-URL öffnen</a></small>
              <button class="secondary" type="submit">Speichern</button>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</section>
<script>
(() => {
  const fileInput = document.getElementById('media-image');
  const formatSelect = document.getElementById('media-format');
  const cropper = document.getElementById('cropper');
  const canvas = document.getElementById('crop-canvas');
  const zoomInput = document.getElementById('crop-zoom');
  const ctx = canvas.getContext('2d');
  const fields = {
    x: document.getElementById('crop_x'),
    y: document.getElementById('crop_y'),
    w: document.getElementById('crop_w'),
    h: document.getElementById('crop_h'),
  };
  let image = null;
  let offsetX = 0;
  let offsetY = 0;
  let zoom = 1;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function selectedFormat() {
    const option = formatSelect.options[formatSelect.selectedIndex];
    return { width: Number(option.dataset.width), height: Number(option.dataset.height) };
  }

  function resetCanvasSize() {
    const format = selectedFormat();
    canvas.width = 480;
    canvas.height = Math.round(480 * format.height / format.width);
  }

  function draw() {
    if (!image) return;
    resetCanvasSize();
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height) * zoom;
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    offsetX = Math.min(0, Math.max(canvas.width - drawWidth, offsetX));
    offsetY = Math.min(0, Math.max(canvas.height - drawHeight, offsetY));
    ctx.fillStyle = '#1f1a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
    fields.x.value = Math.round(-offsetX / scale);
    fields.y.value = Math.round(-offsetY / scale);
    fields.w.value = Math.round(canvas.width / scale);
    fields.h.value = Math.round(canvas.height / scale);
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    image = new Image();
    image.onload = () => {
      zoom = 1;
      zoomInput.value = '1';
      resetCanvasSize();
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
      offsetX = (canvas.width - image.width * scale) / 2;
      offsetY = (canvas.height - image.height * scale) / 2;
      cropper.hidden = false;
      draw();
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });

  formatSelect.addEventListener('change', draw);
  zoomInput.addEventListener('input', () => {
    zoom = Number(zoomInput.value);
    draw();
  });
  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    offsetX += event.clientX - lastX;
    offsetY += event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    draw();
  });
  canvas.addEventListener('pointerup', () => {
    dragging = false;
  });
})();
</script>
<?php admin_footer(); ?>
