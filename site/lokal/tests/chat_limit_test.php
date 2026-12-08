<?php

declare(strict_types=1);

// php site/lokal/tests/chat_limit_test.php  ·  Ratenlimit des Chats: IP nur als HMAC mit geheimem Tagessalz, Limits greifen (ohne Datenbank)
require __DIR__ . '/../../app/chat.php';

$fehler = 0;
function pruefe(string $name, bool $ok, string $info = ''): void
{
    global $fehler;
    echo ($ok ? 'ok   ' : 'FAIL ') . $name . ($ok || $info === '' ? '' : " ($info)") . "\n";
    if (!$ok) {
        $fehler++;
    }
}

$dir = sys_get_temp_dir() . '/chat-limit-test-' . bin2hex(random_bytes(4));
$config = ['chat_limit_dir' => $dir, 'chat_limit_per_visitor' => 2, 'chat_limit_per_day' => 5];
$ip = '203.0.113.7';

pruefe('erste Frage frei', chat_limit_reached($config, $ip) === null);
pruefe('zweite Frage frei', chat_limit_reached($config, $ip) === null);
pruefe('dritte Frage: Besucherlimit', chat_limit_reached($config, $ip) === 'visitor');
pruefe('andere Herkunft frei', chat_limit_reached($config, '198.51.100.9') === null);

$dateien = array_map('basename', glob($dir . '/*') ?: []);
$ungesalzen = 'visitor-' . hash('sha256', date('Y-m-d') . '|' . $ip) . '.json';
pruefe('kein ungesalzener Hash aus Datum und IP', !in_array($ungesalzen, $dateien, true), implode(',', $dateien));
pruefe('geheimes Tagessalz liegt im Ordner', count(glob($dir . '/salt-*.key') ?: []) === 1, implode(',', $dateien));
$inhalt = implode('', array_map('file_get_contents', glob($dir . '/*') ?: []));
pruefe('keine Klartext-IP in den Dateien', !str_contains($inhalt . implode('', $dateien), $ip));

// Abgewiesene Fragen dürfen das gemeinsame Tageslimit nicht verbrauchen (bisher: 2 + 1 + 1 = 4 von 5 verbraucht)
for ($i = 0; $i < 20; $i++) {
    chat_limit_reached($config, $ip);
}
pruefe('nach 20 Abweisungen kommt eine neue Herkunft noch durch', chat_limit_reached($config, '192.0.2.44') === null);
pruefe('Tageszähler zählt nur zugelassene Fragen', (int) file_get_contents($dir . '/day-' . date('Y-m-d') . '.json') === 4);
pruefe('fünfte zugelassene Frage frei', chat_limit_reached($config, '192.0.2.45') === null);
pruefe('danach Tageslimit', chat_limit_reached($config, '192.0.2.46') === 'day');

foreach (glob($dir . '/*') ?: [] as $f) {
    unlink($f);
}
rmdir($dir);

echo $fehler === 0 ? "\nalle grün\n" : "\n$fehler fehlgeschlagen\n";
exit($fehler === 0 ? 0 : 1);
