-- Trägerseite für die CMS-Texte der schlichten Version (Bausteine „schlicht.<seite>.<feld>“ in content_blocks).
-- Status draft: Die öffentliche Schnittstelle /api/public/pages/ liefert sie nicht aus; die Seiten lesen direkt.
SET NAMES utf8mb4;
INSERT INTO pages (slug, title, meta_title, meta_description, status)
SELECT 'schlicht', 'Schlichte Version (Texte)', '', NULL, 'draft' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM pages WHERE slug = 'schlicht');
