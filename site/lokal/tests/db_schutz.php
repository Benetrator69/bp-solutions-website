<?php
// Schutz für Tests, die in der Datenbank Zeilen löschen: nur gegen eine lokale Testdatenbank laufen (nie gegen die Live-Datenbank).
// Gibt keine Konfigurationswerte aus.
declare(strict_types=1);

function db_test_schutz(array $config): void
{
    $host = (string) ($config['db_host'] ?? '');
    // Optional zusätzlich: Name der Live-Datenbank per Umgebungsvariable LIVE_DB_NAME ausschließen.
    if (!preg_match('/^(localhost|127\.0\.0\.1)(;port=\d+)?$/', $host) || (getenv('LIVE_DB_NAME') !== false && ($config['db_name'] ?? '') === getenv('LIVE_DB_NAME'))) {
        fwrite(STDERR, "ABBRUCH: Dieser Test löscht Daten und läuft nur gegen eine lokale Testdatenbank (db_host localhost oder 127.0.0.1, optional mit ;port=…, nicht die Live-Datenbank). Zugangsdaten in .env.php prüfen.\n");
        exit(2);
    }
}

db_test_schutz(app_config());
