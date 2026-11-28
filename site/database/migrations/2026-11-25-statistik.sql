-- Besucherstatistik, Variante A (nur am Server gezählt): nur Tagessummen je Seite und Ereignis
-- Keine IP, kein User-Agent, kein Referer, keine Inhalte.
-- Zeilen älter als 24 Monate löscht app/statistik.php beim Zählen.
-- Für bestehende Datenbanken (mehrfach ausführbar); schema.sql enthält dieselbe Tabelle für neue Installationen.
CREATE TABLE IF NOT EXISTS statistik_tage (
  tag DATE NOT NULL,
  pfad VARCHAR(40) NOT NULL,
  ereignis VARCHAR(10) NOT NULL,
  anzahl INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (tag, pfad, ereignis)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
