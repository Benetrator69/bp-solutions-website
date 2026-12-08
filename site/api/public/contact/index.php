<?php

declare(strict_types=1);

/**
 * VORSCHLAG zur späteren Prüfung (Paket W6), nicht in static-cms eingebaut und nie ausgeführt.
 * Ziel nach Prüfung: static-cms/api/public/contact/index.php, Aufbau wie api/public/chat/index.php
 * (bootstrap.php, helpers.php: json_response, request_method). Siehe README.md in diesem Ordner.
 *
 * Nimmt das Kontaktformular der Website (Notizbuch im Raum und Seite /kontakt/) an und leitet es per mail() weiter.
 * Es wird nichts gespeichert (nur kurzlebige, gehashte Zähler für die Ratenbegrenzung).
 */

require_once __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/statistik.php';

const CONTACT_MAX_BODY_BYTES = 8192;
const CONTACT_MIN_FILL_MS = 3000;             // schneller kann kein Mensch drei Felder ausfüllen
const CONTACT_LIMIT_PER_VISITOR = 3;          // je 10 Minuten
const CONTACT_LIMIT_PER_DAY = 40;             // gesamt je Tag
const CONTACT_WINDOW_SECONDS = 600;
const CONTACT_RECIPIENT_PLACEHOLDER = 'empfaenger@platzhalter.invalid';   // echte Adresse nur über app_config()['contact_to']
const CONTACT_FROM_PLACEHOLDER = 'kontaktformular@platzhalter.invalid';   // echte Absenderadresse über app_config()['contact_from']

if (request_method() !== 'POST') {
    json_response(['ok' => false, 'error' => 'method_not_allowed'], 405);
}

// Gleiche Herkunft: Origin (falls gesendet) muss zum Host passen.
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
    json_response(['ok' => false, 'error' => 'forbidden'], 403);
}

if (stripos((string) ($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json') !== 0) {
    json_response(['ok' => false, 'error' => 'unsupported_media_type'], 415);
}

$config = app_config();
$recipient = (string) ($config['contact_to'] ?? CONTACT_RECIPIENT_PLACEHOLDER);
$sender = (string) ($config['contact_from'] ?? CONTACT_FROM_PLACEHOLDER);
if (str_ends_with($recipient, '.invalid') || str_ends_with($sender, '.invalid')) {
    json_response(['ok' => false, 'error' => 'not_configured'], 503);
}

$raw = (string) file_get_contents('php://input', false, null, 0, CONTACT_MAX_BODY_BYTES + 1);
$body = strlen($raw) > CONTACT_MAX_BODY_BYTES ? null : json_decode($raw, true);
$clean = is_array($body) ? contact_clean($body) : null;
if ($clean === null) {
    json_response(['ok' => false, 'error' => 'invalid_request'], 400);
}

// Honigtopf und Mindest-Ausfüllzeit: neutrale Erfolgsantwort, aber kein Versand.
if ($clean['website'] !== '' || $clean['elapsed'] < CONTACT_MIN_FILL_MS) {
    json_response(['ok' => true]);
}

try {
    $limited = contact_limit_reached($config, (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
} catch (Throwable $error) {
    error_log('Kontakt: ' . $error->getMessage());
    json_response(['ok' => false, 'error' => 'unavailable'], 503);   // ohne funktionierendes Limit kein Versand
}
if ($limited) {
    json_response(['ok' => false, 'error' => 'rate_limited'], 429);
}

// Kopfzeilen: nur feste Werte und das geprüfte Reply-To. Keine Eingabe landet in Betreff oder Absender.
$headers = [
    'From: ' . $sender,
    'Reply-To: ' . $clean['email'],
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'X-Mailer: Kontaktformular',
];
$text = "Neue Nachricht über das Kontaktformular der Website\r\n\r\n"
    . 'Name: ' . $clean['name'] . "\r\n"
    . 'E-Mail: ' . $clean['email'] . "\r\n\r\n"
    . $clean['message'] . "\r\n";

$sent = mail($recipient, '=?UTF-8?B?' . base64_encode('Neue Nachricht über die Website') . '?=', $text, implode("\r\n", $headers));
if (!$sent) {
    error_log('Kontakt: mail() meldet einen Fehler');
    json_response(['ok' => false, 'error' => 'unavailable'], 502);
}

statistik_beim_ende('kontakt');   // Besucherstatistik: nur nach echtem Versand, nur die Anzahl, nie Inhalt oder Absender
json_response(['ok' => true]);

/**
 * Prüft und bereinigt den Inhalt.
 *
 * @param array<mixed> $body
 * @return array{name: string, email: string, message: string, website: string, elapsed: int}|null null bei ungültiger Anfrage
 */
function contact_clean(array $body): ?array
{
    foreach (['name', 'email', 'message'] as $key) {
        if (!isset($body[$key]) || !is_string($body[$key]) || !mb_check_encoding($body[$key], 'UTF-8')) {
            return null;
        }
    }
    $name = trim($body['name']);
    $email = trim($body['email']);
    $message = trim(str_replace(["\r\n", "\r"], "\n", $body['message']));
    $website = isset($body['website']) && is_string($body['website']) ? trim($body['website']) : '';
    $elapsed = isset($body['elapsed']) && is_int($body['elapsed']) ? $body['elapsed'] : 0;

    if ($name === '' || mb_strlen($name) > 100 || preg_match('/[\x00-\x1F\x7F]/', $name) === 1) {
        return null;
    }
    if ($email === '' || strlen($email) > 254 || preg_match('/[\x00-\x20\x7F]/', $email) === 1
        || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        return null;
    }
    // Nachricht: erlaubt sind Zeilenumbruch und Tabulator, sonst keine Steuerzeichen.
    if ($message === '' || mb_strlen($message) > 2000 || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $message) === 1) {
        return null;
    }

    return ['name' => $name, 'email' => $email, 'message' => str_replace("\n", "\r\n", $message), 'website' => $website, 'elapsed' => $elapsed];
}

/**
 * Ratenbegrenzung ohne dauerhafte IP-Speicherung: Dateiname = Hash aus IP und täglich wechselndem Salz,
 * Inhalt = nur Zeitstempel der letzten 10 Minuten. Dateien werden nach spätestens einem Tag gelöscht.
 */
function contact_limit_reached(array $config, string $ip): bool
{
    $dir = APP_ROOT . '/storage/contact-rate';
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException('Zählerordner nicht anlegbar');
    }

    // Eine Sperre um Lesen, Prüfen und Schreiben; sie fällt, wenn $sperre am Funktionsende verschwindet.
    $sperre = fopen($dir . '/lock', 'c');
    if ($sperre === false || !flock($sperre, LOCK_EX)) {
        throw new RuntimeException('Zählersperre nicht nutzbar');
    }

    $saltFile = $dir . '/salt';
    if (!is_file($saltFile) || filemtime($saltFile) < time() - 86400) {
        file_put_contents($saltFile, bin2hex(random_bytes(16)), LOCK_EX);   // neues Salz: alte Zähler sind nicht mehr zuordenbar
        foreach (glob($dir . '/v-*') ?: [] as $old) {
            @unlink($old);
        }
    }
    $salt = (string) file_get_contents($saltFile);

    $day = $dir . '/day-' . date('Y-m-d');
    $count = is_file($day) ? (int) file_get_contents($day) : 0;
    if ($count >= CONTACT_LIMIT_PER_DAY) {
        return true;
    }

    $file = $dir . '/v-' . hash('sha256', $salt . '|' . $ip);
    $now = time();
    $hits = is_file($file) ? array_map('intval', json_decode((string) file_get_contents($file), true) ?: []) : [];
    $hits = array_values(array_filter($hits, static fn (int $t): bool => $t >= $now - CONTACT_WINDOW_SECONDS));
    if (count($hits) >= CONTACT_LIMIT_PER_VISITOR) {
        return true;
    }
    $hits[] = $now;
    file_put_contents($file, (string) json_encode($hits), LOCK_EX);
    file_put_contents($day, (string) ($count + 1), LOCK_EX);
    foreach (glob($dir . '/day-*') ?: [] as $oldDay) {
        if ($oldDay !== $day && filemtime($oldDay) < $now - 172800) {
            @unlink($oldDay);
        }
    }

    return false;
}
