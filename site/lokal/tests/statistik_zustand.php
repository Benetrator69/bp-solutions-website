<?php
// Sichert die Zeilen von statistik_tage für einen Tag und stellt sie später genau wieder her (nur lokale Testdatenbank, db_schutz.php).
// Eingebunden von statistik_http_test.php und admin_statistik_test.php.
declare(strict_types=1);
require_once __DIR__ . '/../../app/bootstrap.php';
require_once __DIR__ . '/db_schutz.php';
require_once __DIR__ . '/../../app/statistik.php';

function zustand_sichern(string $tag): array
{
    return db_fetch_all('SELECT tag, pfad, ereignis, anzahl FROM statistik_tage WHERE tag = ?', [$tag]);
}

function zustand_herstellen(string $tag, array $zeilen): void
{
    db_execute('DELETE FROM statistik_tage WHERE tag = ?', [$tag]);
    foreach ($zeilen as $z) {
        db_execute('INSERT INTO statistik_tage (tag, pfad, ereignis, anzahl) VALUES (?, ?, ?, ?)', [$z['tag'], $z['pfad'], $z['ereignis'], $z['anzahl']]);
    }
}
