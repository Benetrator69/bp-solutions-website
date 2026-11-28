<?php

declare(strict_types=1);

function h(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}

function redirect(string $path): void
{
    send_security_headers();
    header('Location: ' . url_path($path), true, 303);
    exit;
}

function app_base_url(): string
{
    $config = app_config();
    return rtrim((string) ($config['base_url'] ?? ''), '/');
}

function url_path(string $path): string
{
    if (starts_with($path, 'http://') || starts_with($path, 'https://')) {
        return $path;
    }

    $base = app_base_url();
    $path = '/' . ltrim($path, '/');

    if ($base !== '' && starts_with($path, $base . '/')) {
        return $path;
    }

    return $base . $path;
}

function starts_with(string $value, string $prefix): bool
{
    return substr($value, 0, strlen($prefix)) === $prefix;
}

function json_response(array $payload, int $status = 200): void
{
    http_response_code($status);
    send_security_headers();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function send_security_headers(): void
{
    if (headers_sent()) {
        return;
    }

    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'; base-uri 'self'");
}

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function require_post(): void
{
    if (request_method() !== 'POST') {
        http_response_code(405);
        exit('Method not allowed');
    }
}

function post_string(string $key, int $maxLength = 10000): string
{
    $value = trim((string) ($_POST[$key] ?? ''));
    return function_exists('mb_substr') ? mb_substr($value, 0, $maxLength) : substr($value, 0, $maxLength);
}

function post_int(string $key, int $default = 0): int
{
    $value = $_POST[$key] ?? $default;
    return filter_var($value, FILTER_VALIDATE_INT) !== false ? (int) $value : $default;
}

function status_value(string $value): string
{
    return $value === 'published' ? 'published' : 'draft';
}

function project_templates(): array
{
    return [
        'standard' => 'Standard',
        'image_focus' => 'Bildfokus',
        'documentation' => 'Dokumentation',
    ];
}

function project_template_value(string $value): string
{
    return array_key_exists($value, project_templates()) ? $value : 'standard';
}

function slugify(string $value): string
{
    $value = strtolower(trim($value));
    $value = strtr($value, ['ä' => 'ae', 'ö' => 'oe', 'ü' => 'ue', 'ß' => 'ss']);
    $value = preg_replace('/[^a-z0-9]+/', '-', $value) ?? '';
    $value = trim($value, '-');
    if ($value === '') {
        return 'eintrag';
    }

    return function_exists('mb_substr') ? mb_substr($value, 0, 120) : substr($value, 0, 120);
}

function decode_json_array(?string $value): array
{
    if ($value === null || $value === '') {
        return [];
    }

    $decoded = json_decode($value, true);
    return is_array($decoded) ? $decoded : [];
}
