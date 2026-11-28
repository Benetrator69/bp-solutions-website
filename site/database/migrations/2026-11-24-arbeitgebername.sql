-- Arbeitgebername im Lebenslauf vereinheitlichen (24.11.2026, mehrfach ausführbar).
SET NAMES utf8mb4;
UPDATE content_blocks SET content_json = REPLACE(content_json, 'Baumeister Alfred Gerold Pirker', 'Alfred Gerold Pirker e.U.') WHERE content_json LIKE '%Baumeister Alfred Gerold Pirker%';
