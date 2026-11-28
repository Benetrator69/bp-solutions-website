<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/_layout.php';

$user = require_admin();
$message = '';
$error = '';

if (request_method() === 'POST') {
    verify_csrf();
    $current = post_string('current_password', 255);
    $new = post_string('new_password', 255);
    $confirm = post_string('confirm_password', 255);
    $stored = db_fetch_one('SELECT password_hash FROM users WHERE id = :id', ['id' => (int) $user['id']]);

    if ($stored === null || !password_verify($current, $stored['password_hash'])) {
        $error = 'Aktuelles Passwort ist falsch.';
    } elseif (strlen($new) < 12) {
        $error = 'Neues Passwort muss mindestens 12 Zeichen haben.';
    } elseif ($new !== $confirm) {
        $error = 'Passwort-Bestaetigung stimmt nicht ueberein.';
    } else {
        db_execute(
            'UPDATE users SET password_hash = :password_hash WHERE id = :id',
            [
                'id' => (int) $user['id'],
                'password_hash' => password_hash($new, PASSWORD_DEFAULT),
            ]
        );
        $message = 'Passwort geaendert.';
    }
}

admin_header('Account');
if ($message !== '') {
    echo '<p class="notice">' . h($message) . '</p>';
}
if ($error !== '') {
    echo '<p class="notice error">' . h($error) . '</p>';
}
?>
<form class="panel stack" method="post">
  <?= csrf_field() ?>
  <label>Aktuelles Passwort <input name="current_password" type="password" required autocomplete="current-password"></label>
  <label>Neues Passwort <input name="new_password" type="password" required minlength="12" autocomplete="new-password"></label>
  <label>Neues Passwort bestätigen <input name="confirm_password" type="password" required minlength="12" autocomplete="new-password"></label>
  <button type="submit">Passwort ändern</button>
</form>
<?php admin_footer(); ?>
