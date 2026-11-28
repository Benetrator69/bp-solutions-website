<?php

declare(strict_types=1);

// Systemprompt des Terminal-Chats. Der echte Text liegt in chat_persona.local.php (nicht versioniert, nur auf dem Server);
// fehlt sie, gilt die neutrale Beispiel-Persona aus chat_persona.example.php. Beide Dateien geben einen String zurück.
return require (is_file(__DIR__ . '/chat_persona.local.php')
    ? __DIR__ . '/chat_persona.local.php'
    : __DIR__ . '/chat_persona.example.php');
