<?php

declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    static $fehlschlag = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }
    // Gescheiterter Aufbau gilt für den ganzen Request: kein neuer Versuch (sonst wartet jede Abfrage erneut bis zum Timeout).
    if ($fehlschlag instanceof PDOException) {
        throw new PDOException($fehlschlag->getMessage(), (int) $fehlschlag->getCode());
    }

    $config = app_config();
    $dsn = sprintf(
        'mysql:host=%s;dbname=%s;charset=utf8mb4',
        $config['db_host'],
        $config['db_name']
    );

    try {
        $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 3, // Verbindungs-Timeout in Sekunden (pdo_mysql: MYSQLI_OPT_CONNECT_TIMEOUT)
        ]);
    } catch (PDOException $e) {
        // Meldung ohne Zugangsdaten merken (die Originalmeldung kann Host/Benutzer enthalten).
        $fehlschlag = new PDOException('Datenbankverbindung fehlgeschlagen (SQLSTATE ' . (string) $e->getCode() . ')');
        throw $fehlschlag;
    }

    return $pdo;
}

function db_fetch_all(string $sql, array $params = []): array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function db_fetch_one(string $sql, array $params = []): ?array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();
    return $row === false ? null : $row;
}

function db_execute(string $sql, array $params = []): void
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
}
