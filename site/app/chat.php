<?php

declare(strict_types=1);

/** Führt $update unter Dateisperre aus: bekommt den Dateiinhalt, liefert den neuen Inhalt. */
function chat_locked_update(string $path, callable $update): void
{
    $handle = fopen($path, 'c+');
    if ($handle === false || !flock($handle, LOCK_EX)) {
        throw new RuntimeException('Chat-Limit-Datei nicht nutzbar: ' . basename($path));
    }

    $next = $update((string) stream_get_contents($handle));
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, $next);
    flock($handle, LOCK_UN);
    fclose($handle);
}

/**
 * Zählt eine Frage und meldet, ob ein Limit erreicht ist.
 * Die IP wird nur als Tages-Hash gespeichert; alte Dateien werden entfernt.
 *
 * @return 'visitor'|'day'|null
 */
function chat_limit_reached(array $config, string $ip): ?string
{
    $dir = rtrim((string) $config['chat_limit_dir'], '/');
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        throw new RuntimeException('Chat-Limit-Ordner nicht anlegbar');
    }

    foreach (glob($dir . '/*.json') ?: [] as $file) {
        if (filemtime($file) < time() - 86400) {
            unlink($file);
        }
    }

    $reached = null;
    $today = date('Y-m-d');

    chat_locked_update($dir . '/day-' . $today . '.json', static function (string $raw) use ($config, &$reached): string {
        $count = (int) $raw;
        if ($count >= (int) $config['chat_limit_per_day']) {
            $reached = 'day';
            return (string) $count;
        }
        return (string) ($count + 1);
    });
    if ($reached !== null) {
        return $reached;
    }

    $visitorFile = $dir . '/visitor-' . hash('sha256', $today . '|' . $ip) . '.json';
    chat_locked_update($visitorFile, static function (string $raw) use ($config, &$reached): string {
        $cutoff = time() - 600;
        $hits = array_values(array_filter(
            array_map('intval', json_decode($raw, true) ?: []),
            static fn (int $time): bool => $time >= $cutoff
        ));
        if (count($hits) >= (int) $config['chat_limit_per_visitor']) {
            $reached = 'visitor';
            return (string) json_encode($hits);
        }
        $hits[] = time();
        return (string) json_encode($hits);
    });

    return $reached;
}

/**
 * Prüft den Verlauf aus dem Browser und kürzt ihn.
 *
 * @return list<array{role: string, content: string}>|null null bei ungültiger Anfrage
 */
function chat_clean_messages(mixed $messages): ?array
{
    if (!is_array($messages) || $messages === []) {
        return null;
    }

    $clean = [];
    foreach ($messages as $message) {
        $role = is_array($message) ? ($message['role'] ?? null) : null;
        $content = is_array($message) ? ($message['content'] ?? null) : null;
        if (!in_array($role, ['user', 'assistant'], true) || !is_string($content) || trim($content) === '') {
            return null;
        }
        $clean[] = ['role' => $role, 'content' => $content];
    }

    $last = $clean[count($clean) - 1];
    if ($last['role'] !== 'user' || mb_strlen($last['content']) > 500) {
        return null;
    }

    $clean = array_map(
        static fn (array $m): array => ['role' => $m['role'], 'content' => mb_substr($m['content'], 0, 2000)],
        array_slice($clean, -10)
    );
    while ($clean[0]['role'] !== 'user') {
        array_shift($clean);
    }

    return $clean;
}
