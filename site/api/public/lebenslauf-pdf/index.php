<?php

declare(strict_types=1);

// Sagt der schlichten Version, ob /lebenslauf.pdf wirklich ein PDF ist (Knopf „PDF folgt“ sonst deaktiviert).
// Antwortet immer mit 200, damit der Browser keinen 404-Fehler in der Konsole zeigt.
require_once __DIR__ . '/../../../app/helpers.php';
require_once __DIR__ . '/../../../app/lebenslauf_pdf.php';

json_response(['ok' => true, 'vorhanden' => lebenslauf_pdf_vorhanden(__DIR__ . '/../../../lebenslauf.pdf')]);
