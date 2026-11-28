<?php

declare(strict_types=1);

require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/../_layout.php';

require_admin();

if (request_method() === 'POST') {
    verify_csrf();
    $settings = [
        'site' => [
            'brand' => post_string('brand', 40),
            'ownerName' => post_string('ownerName', 190),
            'role' => post_string('role', 190),
            'footerNote' => post_string('footerNote', 190),
        ],
        'seo' => [
            'defaultTitle' => post_string('defaultTitle', 190),
            'defaultDescription' => post_string('defaultDescription', 1000),
        ],
    ];

    foreach ($settings as $key => $value) {
        db_execute(
            'INSERT INTO settings (setting_key, setting_value_json)
             VALUES (:setting_key, :setting_value_json)
             ON DUPLICATE KEY UPDATE setting_value_json = VALUES(setting_value_json)',
            [
                'setting_key' => $key,
                'setting_value_json' => json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ]
        );
    }

    redirect('/admin/settings/');
}

$settings = get_settings();
$site = $settings['site'] ?? [];
$seo = $settings['seo'] ?? [];

admin_header('Settings');
?>
<form class="panel stack" method="post">
  <?= csrf_field() ?>
  <h2>Website</h2>
  <label>Marke <input name="brand" value="<?= h($site['brand'] ?? '') ?>"></label>
  <label>Name <input name="ownerName" value="<?= h($site['ownerName'] ?? '') ?>"></label>
  <label>Rolle <input name="role" value="<?= h($site['role'] ?? '') ?>"></label>
  <label>Footer-Notiz <input name="footerNote" value="<?= h($site['footerNote'] ?? '') ?>"></label>
  <h2>SEO Defaults</h2>
  <label>Default Title <input name="defaultTitle" value="<?= h($seo['defaultTitle'] ?? '') ?>"></label>
  <label>Default Description <textarea name="defaultDescription"><?= h($seo['defaultDescription'] ?? '') ?></textarea></label>
  <button type="submit">Speichern</button>
</form>
<?php admin_footer(); ?>
