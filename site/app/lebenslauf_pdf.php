<?php

declare(strict_types=1);

/** true, wenn die Datei existiert und mit der PDF-Kennung "%PDF-" beginnt (nicht nur die Endung). */
function lebenslauf_pdf_vorhanden(string $pfad): bool
{
    if (!is_file($pfad) || filesize($pfad) < 5) {
        return false;
    }
    $kopf = (string) file_get_contents($pfad, false, null, 0, 5);
    return $kopf === '%PDF-';
}
