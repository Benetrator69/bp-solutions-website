-- Schlichte Version: eigener Einleitungstext der Startseite /start/ (Feld hero.subtitle_schlicht).
-- Für bestehende Datenbanken; neue Installationen bekommen das Feld über seed.sql. Mehrfach ausführbar.
UPDATE content_blocks cb
JOIN pages p ON p.id = cb.page_id AND p.slug = 'home'
SET cb.content_json = JSON_SET(cb.content_json, '$.subtitle_schlicht',
  'Ich möchte KI sinnvoll einsetzen. Ich verbinde Wirtschaft und Daten und baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um.')
WHERE cb.block_key = 'hero' AND JSON_EXTRACT(cb.content_json, '$.subtitle_schlicht') IS NULL;
