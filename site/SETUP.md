# BP Solutions — Mini-CMS Setup

Die Website ist statisch (HTML/CSS/JS), die Inhalte kommen aus einem PHP-8/MySQL-Mini-CMS
unter `/admin` (Pflege) und werden über `/api/public` als JSON ausgeliefert.

## Struktur
- `app/` — PHP-Core (Config, DB, Auth, CSRF, Repositories)
- `admin/` — Admin-Panel zum Pflegen der Inhalte
- `api/public/` — öffentliche JSON-Endpunkte
- `database/` — `schema.sql` (Tabellen) + `seed.sql` (BP-Startinhalte)
- `uploads/` — hochgeladene Bilder
- `storage/` — interne Laufzeitdaten (Login-Versuche)
- `*.html`, `pages.css` — die öffentliche Seite (alte Seite; die schlichte Version liegt in Unterordnern wie `start/`, `projekte/`)

## Installation (Webspace mit PHP 8 + MySQL)
Gilt für eine neue Datenbank. Den Upload-Ordner der fertigen Seite stellt `tools/upload/zusammenstellen.sh` zusammen.

1. MySQL-Datenbank im Hosting-Panel anlegen.
2. `.env.example.php` nach `.env.php` kopieren und eintragen (nur auf dem Server, nie ins Repo oder in einen Chat):
   - Datenbank: `db_host`, `db_name`, `db_user`, `db_pass`
   - Kontaktformular: `contact_to` (Empfänger), `contact_from` (Absender)
   - LFC-Tipps: `tips_api_url`, `tips_api_key`
   - Terminal-Chat (optional): `anthropic_api_key`; eigene Persona in `app/chat_persona.local.php` (Vorlage: `app/chat_persona.example.php`, die `.local`-Datei nie ins Repo)
3. `database/schema.sql` importieren, danach `database/seed.sql`.
4. Migrationen in dieser Reihenfolge ausführen (mehrfach ausführbar):
   `database/migrations/2026-11-22-hero-schlicht.sql`, `2026-11-22-posts.sql`, `2026-11-23-projekttexte.sql`.
   Bei einer bestehenden Datenbank genügen die Migrationen; vorher eine Sicherung exportieren.
5. Ersten Admin anlegen (siehe nächsten Abschnitt).
6. Schreibrechte für `uploads/` und `storage/` setzen.
7. Dateien hochladen.

## Erster Admin (kein Standard-Konto)
`seed.sql` legt bewusst kein Benutzerkonto an, und der Code kann keinen Admin anlegen. Das erste Konto legt man selbst per SQL (phpMyAdmin) mit eigenem Passwort an. Konten mit E-Mail-Adressen aus reservierten Domains (example.com/.org/.net, .test, .invalid, .localhost) und mit bekannten Standard-Passwörtern (z. B. „password“, „admin123“) lässt die Anmeldung nie zu.

1. Passwort-Hash lokal erzeugen (mindestens 12 Zeichen, nur im Terminal, nicht in einen Chat oder ins Repo schreiben):
   ```sh
   php -r 'echo password_hash(trim(fgets(STDIN)), PASSWORD_DEFAULT), "\n";'
   ```
2. In phpMyAdmin ausführen (E-Mail und Hash einsetzen):
   ```sql
   INSERT INTO users (email, password_hash, role) VALUES ('<eigene E-Mail>', '<Hash>', 'admin');
   ```
3. Unter `/admin/login.php` anmelden. Das Passwort lässt sich danach unter `/admin/account.php` ändern (mindestens 12 Zeichen).

Nach 8 Fehlversuchen in 15 Minuten ist die Kombination aus E-Mail und Herkunft 15 Minuten gesperrt, nach 20 Fehlversuchen einer Herkunft diese insgesamt. Andere Herkunft mit richtigem Passwort kommt weiter hinein. Die IP liegt nur als Hash mit Tagessalz in `storage/login-attempts/` (älter als 1 Tag wird gelöscht).

## Was wo gepflegt wird
| Inhalt | Admin-Modul |
|---|---|
| Texte der schlichten Version (Startseite, Projektseiten, Arbeitsweise, Kontakt, Rechtstexte) | Texte |
| Lebenslauf | Lebenslauf |
| Projekte (Marie, Fitwake, vergangene) | Projekte (Kategorie „Aktiv" / „Vergangen") |
| Leistungen | Leistungen |
| Firmendaten, Impressum-Angaben, SEO | Settings |
| Bilder | Medien |

## Öffentliche API
- `GET /api/public/site/` — Settings (site, seo, legal)
- `GET /api/public/pages/?slug=home` — Reise-Inhalte
- `GET /api/public/pages/?slug=lebenslauf` — Lebenslauf-Inhalte
- `GET /api/public/projects/` — Projekte
- `GET /api/public/services/` — Leistungen

## Sicherheit
- `.env.php`, SQL-Dumps und `/storage` sind per `.htaccess` gesperrt.
- Uploads nur JPG/PNG/WEBP, Admin-POSTs mit CSRF, SQL über PDO Prepared Statements.
