<?php

declare(strict_types=1);

require_once __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/chat.php';
require_once __DIR__ . '/../../../app/statistik.php';

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;

const CHAT_FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const CHAT_MAX_BODY_BYTES = 32768;

if (request_method() !== 'POST') {
    json_response(['ok' => false, 'error' => 'method_not_allowed'], 405);
}

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
    json_response(['ok' => false, 'error' => 'forbidden'], 403);
}

$config = app_config();
if ((string) $config['anthropic_api_key'] === '' || PHP_VERSION_ID < 80100) {
    json_response(['ok' => false, 'error' => 'not_configured'], 503);
}

$raw = (string) file_get_contents('php://input', false, null, 0, CHAT_MAX_BODY_BYTES + 1);
$body = strlen($raw) > CHAT_MAX_BODY_BYTES ? null : json_decode($raw, true);
$messages = chat_clean_messages(is_array($body) ? ($body['messages'] ?? null) : null);
if ($messages === null) {
    json_response(['ok' => false, 'error' => 'invalid_request'], 400);
}

try {
    $limit = chat_limit_reached($config, (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
} catch (Throwable $error) {
    // Ohne funktionierendes Limit keine Anfragen: Es geht um echte Kosten.
    error_log('Chat: ' . $error->getMessage());
    json_response(['ok' => false, 'error' => 'unavailable'], 503);
}
if ($limit !== null) {
    json_response(['ok' => false, 'error' => 'rate_limited', 'limit' => $limit], 429);
}

require_once APP_ROOT . '/vendor/autoload.php';

try {
    $client = new Client(apiKey: (string) $config['anthropic_api_key'], openTelemetry: false);
    $response = $client->beta->messages->create(
        maxTokens: 1500,
        messages: $messages,
        model: (string) $config['chat_model'],
        fallbacks: 'default',
        outputConfig: ['effort' => 'low'],
        system: [[
            'type' => 'text',
            'text' => require APP_ROOT . '/app/chat_persona.php',
            'cacheControl' => ['type' => 'ephemeral'],
        ]],
        betas: [CHAT_FALLBACK_BETA],
        requestOptions: ['timeout' => 25.0, 'maxRetries' => 1],
    );
} catch (APIStatusException | APIConnectionException $error) {
    error_log('Chat: Anthropic-Fehler ' . get_class($error) . ' ' . $error->getMessage());
    json_response(['ok' => false, 'error' => 'upstream'], 502);
}

statistik_beim_ende('chat');   // Besucherstatistik: nur die Anzahl beantworteter Fragen (Status 200), nie der Inhalt

if ($response->stopReason === 'refusal') {
    json_response(['ok' => true, 'refused' => true, 'reply' => 'Darauf kann ich hier nicht antworten. Frag mich gern etwas zu meiner Arbeit oder meinen Projekten.']);
}

$reply = '';
foreach ($response->content as $block) {
    if ($block->type === 'text') {
        $reply .= $block->text;
    }
}
if (trim($reply) === '') {
    json_response(['ok' => false, 'error' => 'upstream'], 502);
}

json_response(['ok' => true, 'reply' => trim($reply)]);
