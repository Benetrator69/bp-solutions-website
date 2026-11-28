<?php

declare(strict_types=1);

const APP_ROOT = __DIR__ . '/..';

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/repositories.php';

function app_config(): array
{
    static $config = null;

    if ($config !== null) {
        return $config;
    }

    $example = [
        'db_host' => 'localhost',
        'db_name' => '',
        'db_user' => '',
        'db_pass' => '',
        'base_url' => '',
        'upload_dir' => APP_ROOT . '/uploads',
        'upload_url' => '/uploads',
        'max_upload_bytes' => 5242880,
        'max_upload_pixels' => 16000000,
        'login_attempt_dir' => APP_ROOT . '/storage/login-attempts',
        'anthropic_api_key' => (string) getenv('ANTHROPIC_API_KEY'),
        'chat_model' => 'claude-opus-5-5',
        'chat_limit_per_visitor' => 20,   // Fragen pro Besucher in 10 Minuten
        'chat_limit_per_day' => 300,      // Fragen pro Tag insgesamt (Kostenbremse)
        'chat_limit_dir' => APP_ROOT . '/storage/chat-limits',
    ];
    $localPath = APP_ROOT . '/.env.php';
    $local = is_file($localPath) ? require $localPath : [];

    $config = array_replace($example, $local);
    return $config;
}

function app_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_set_cookie_params([
        'httponly' => true,
        'secure' => is_https(),
        'samesite' => 'Lax',
        'path' => '/',
    ]);

    session_start();
}
