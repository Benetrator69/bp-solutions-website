-- Blog der schlichten Version: Artikel (im CMS geschrieben) und Verweise (Beiträge, die woanders erschienen sind).
-- Für bestehende Datenbanken; schema.sql enthält dieselbe Tabelle für neue Installationen.
CREATE TABLE IF NOT EXISTS posts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(190) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  kind ENUM('artikel', 'link') NOT NULL DEFAULT 'artikel',
  published_on DATE NOT NULL,
  preview VARCHAR(600) NOT NULL DEFAULT '',
  body MEDIUMTEXT NOT NULL,
  link_url VARCHAR(500) NULL,
  source VARCHAR(120) NOT NULL DEFAULT '',
  cover_media_id INT UNSIGNED NULL,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY posts_status_date (status, published_on),
  CONSTRAINT posts_cover_media_fk FOREIGN KEY (cover_media_id) REFERENCES media(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
