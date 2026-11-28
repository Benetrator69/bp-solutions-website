-- Aktive Projekte Stundenaufzeichnung und LernApp in bestehende Datenbanken übernehmen (24.11.2026),
-- sonst zeigt die Projekt-Übersicht der schlichten Version nur Marie und FitWake. Mehrfach ausführbar.
SET NAMES utf8mb4;
UPDATE projects SET title = 'FitWake' WHERE slug = 'fitwake' AND title = 'Fitwake';
INSERT INTO projects (title, slug, summary, body, category, year, external_url, template, status, sort_order)
SELECT 'Stundenaufzeichnung', 'stundenaufzeichnung', 'Zeiterfassung nach Kunden, Projekten und Leistungen, mit Auswertung und Export als Excel oder PDF.', 'Zeiterfassungs-App für den eigenen Alltag, im Browser und als iOS-App.', 'Aktiv', 2026, NULL, 'standard', 'published', 22
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'stundenaufzeichnung');
INSERT INTO projects (title, slug, summary, body, category, year, external_url, template, status, sort_order)
SELECT 'LernApp', 'lernapp', 'Lernplattform, in der KI-Agenten Inhalte und Tests erstellen und ein Mensch sie vor der Freigabe prüft.', 'Lernplattform mit KI-Agenten, die Inhalte und Tests erstellen.', 'Aktiv', 2026, NULL, 'standard', 'published', 24
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM projects WHERE slug = 'lernapp');
-- Startseite und Kontakt der schlichten Version: Texte wie im aktuellen seed.sql (die Live-Datenbank enthielt noch Texte der alten Seite).
UPDATE content_blocks cb JOIN pages p ON p.id = cb.page_id AND p.slug = 'home'
SET cb.content_json = JSON_SET(cb.content_json,
  '$.badge', 'KI & Prozessautomatisierung',
  '$.subtitle', 'Ich möchte KI sinnvoll einsetzen. Ich verbinde Wirtschaft und Daten und baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um. Das hier ist meine Reise.')
WHERE cb.block_key = 'hero';
UPDATE content_blocks cb JOIN pages p ON p.id = cb.page_id AND p.slug = 'home'
SET cb.content_json = JSON_SET(cb.content_json,
  '$.heading', 'Schreiben Sie mir.',
  '$.lede', 'Eine kurze Nachricht reicht. Ich antworte persönlich.')
WHERE cb.block_key = 'kontakt';
