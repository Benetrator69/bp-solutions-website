<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/_layout.php';

app_start_session();
$error = '';

if (request_method() === 'POST') {
    verify_csrf();
    $email = post_string('email', 190);
    $password = post_string('password', 255);

    if (login_user($email, $password)) {
        redirect('/admin/');
    }

    $error = 'Login fehlgeschlagen.';
}

admin_header('Login');
if ($error !== '') {
    echo '<p class="notice error">' . h($error) . '</p>';
}
?>
<form class="panel stack" method="post">
  <?= csrf_field() ?>
  <label>E-Mail <input name="email" type="email" required autocomplete="username"></label>
  <label>Passwort <input name="password" type="password" required autocomplete="current-password"></label>
  <button type="submit">Einloggen</button>
</form>
<?php admin_footer(); ?>
