# Schlichte Version lokal betreiben

`site/` enthält das PHP-Mini-CMS (ohne `.env.php`, `vendor/`, `storage/`- und `uploads/`-Inhalte), die Seiten der schlichten Version (`start/`, `projekte/` …), `assets/` und das Werkzeug unter `lokal/` (per `.htaccess` gesperrt, nicht für den Webspace).

Alle Befehle aus dem Wurzelordner des Repositorys. `SP` ist ein beliebiger Arbeitsordner außerhalb des Repos (z. B. ein temporärer Ordner).

## 1. MariaDB, eigene Instanz auf Port 3307

```sh
SP=/pfad/zum/arbeitsordner; mkdir -p "$SP/mariadb"
mariadb-install-db --datadir="$SP/mariadb/data" --auth-root-authentication-method=socket --skip-test-db --user="$(whoami)"
# macOS erlaubt höchstens 103 Zeichen für Socket-Pfade: Socket relativ zum Datenordner anlegen
cd "$SP/mariadb/data" && mariadbd --no-defaults --datadir="$SP/mariadb/data" --socket=../m.sock \
  --port=3307 --bind-address=127.0.0.1 --pid-file="$SP/mariadb/mariadbd.pid" --log-error="$SP/mariadb/error.log" &
cd "$SP/mariadb"
M() { mariadb --socket=m.sock -u "$(whoami)" --default-character-set=utf8mb4 "$@"; }
PW=$(openssl rand -hex 12)
M -e "CREATE DATABASE schlicht_lokal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
      CREATE USER 'schlicht_test'@'127.0.0.1' IDENTIFIED BY '$PW';
      GRANT ALL ON schlicht_lokal.* TO 'schlicht_test'@'127.0.0.1';"
M schlicht_lokal < <repo>/site/database/schema.sql
M schlicht_lokal < <repo>/site/database/seed.sql      # --default-character-set=utf8mb4 nicht vergessen (Umlaute)
# bestehende Datenbanken: Migrationen (mehrfach ausführbar)
M schlicht_lokal < <repo>/site/database/migrations/2026-11-22-hero-schlicht.sql
M schlicht_lokal < <repo>/site/database/migrations/2026-11-22-posts.sql
M schlicht_lokal < <repo>/site/database/migrations/2026-11-23-projekttexte.sql
M schlicht_lokal < <repo>/site/database/migrations/2026-11-25-statistik.sql
```

## 2. Lokale `site/.env.php` (gitignored, nur Testwerte)

```php
<?php
return [
    'db_host' => '127.0.0.1;port=3307',   // Port über die DSN, app/db.php bleibt unverändert
    'db_name' => 'schlicht_lokal',
    'db_user' => 'schlicht_test',
    'db_pass' => '<Wert von $PW>',
    // Kontaktformular lokal: Testadressen, Versand landet über sendmail_path in einer Datei (siehe 3.)
    'contact_to' => 'empfang@example.test',
    'contact_from' => 'formular@example.test',
];
```

Admin-Anmeldung lokal: `seed.sql` legt kein Konto an. Für Tests legen `lokal/tests/admin_*_test.php` eigene Konten (`…@bp-solutions.at`, Zufallspasswort) an und löschen sie wieder; E-Mails aus reservierten Domains wie `.test` und Standard-Passwörter lehnt die Anmeldung ab. Für Handarbeit lokal ein eigenes Konto per SQL mit `password_hash()` anlegen.

## 3. PHP-Server mit Router

```sh
php -d sendmail_path="cat >> $SP/mail.log" -S 127.0.0.1:8090 -t site site/lokal/router.php
# nur für Screenshots der App-Demos (gitignorte lokale Builds):
php -S 127.0.0.1:8091 -t web/public
```

Der Router (`lokal/route.php`) liefert schöne Adressen (`/start` → `/start/`, `/projekte/marie/` …), schreibt `/blog/<kurzname>/` auf `blog/beitrag.php` um (wie die `.htaccess`), zeigt `404.php`, reicht `/api/public/…` und `/admin/…` durch und sperrt, was auch die `.htaccess` sperrt (`.env.php`, `storage/`, `vendor/`, `database/`, `lokal/`, `*.sql`, `*.md`). Unbekannte Adressen ergeben 404 (der eingebaute Server würde sonst die übergeordnete `index.html` liefern).

Seiten: <http://127.0.0.1:8090/start/>, <http://127.0.0.1:8090/projekte/>. Admin: <http://127.0.0.1:8090/admin/login.php>.

## 4. Tests und Werkzeuge

```sh
node --test site/lokal/tests                 # Daten, Lebenslauf-PDF, Projektseiten, geteilte Dateien
for t in site/lokal/tests/*.php; do php "$t"; done   # Router, PDF, Blog (Markdown, DB, Admin über HTTP), Seitenrahmen
node site/lokal/kontakt_pruefen.mjs "$SP/mail.log"   # Kontaktformular im Browser bis in die Mail-Datei
node site/lokal/statistik_pruefen.mjs        # Besucherstatistik: Raum und schlichte Version senden nichts an eine Statistik (RAUM=… für den gebauten Raum)
RAUM=http://127.0.0.1:5199/ node site/lokal/leseliste_raum_pruefen.mjs [Bilderordner]   # Leseliste im Raum (Vite mit READING_PROXY=http://127.0.0.1:8090 auf 5199, Prüf-Chrome 9346)
node site/lokal/geteilt.mjs                  # contact-*.js, chat-*.js, server/contact/index.php aus dem Original übernehmen
node site/lokal/lebenslauf-pdf.mjs           # site/lebenslauf.pdf aus web/src/cv-data.js (Stand des Raums, nicht des CMS)
node site/lokal/projektbilder.mjs            # Screenshots der Demos als WebP (Server auf 8091 nötig)
```

Prüfung und Bilder (Chrome headless):

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9346 \
  --remote-debugging-address=127.0.0.1 --user-data-dir="$SP/chrome-profil" --no-first-run --disable-extensions about:blank &
node site/lokal/pruefen.mjs <Ausgabeordner für Screenshots>
```

## 5. Aufräumen

```sh
kill "$(cat "$SP/mariadb/mariadbd.pid")"; pkill -f "127.0.0.1:8090"; pkill -f "127.0.0.1:8091"; pkill -f "remote-debugging-port=9346"
```

## Hinweise
- Neue Seiten: als PHP-Vorlage (`app/seiten/`, Rahmen über `app/seite.php`, Texte in `app/texte/`); statische Seiten mit Rahmen-Marken gibt es nicht mehr.
- `SETUP.md` beschreibt die Installation auf dem Webspace. Den Upload-Ordner stellt `tools/upload/zusammenstellen.sh` zusammen (lädt nichts hoch).
- Der KI-Chat (`api/public/chat/`) braucht `vendor/` (`composer install`); die schlichte Version nutzt ihn nicht. Der Systemprompt kommt aus `app/chat_persona.local.php` (nicht versioniert); fehlt sie, gilt `app/chat_persona.example.php`.
- Alle Seiten der schlichten Version sind PHP-Vorlagen (`app/seiten/`, Texte in `app/texte/`, Admin „Texte“). Der Inhalt des Lebenslaufs kommt aus dem Admin „Lebenslauf“ (`app/lebenslauf.php`, Vorgabe `app/lebenslauf_vorgabe.php`); Raum und PDF lesen weiter `web/src/cv-data.js`.
- Die Leseliste (Empfehlungen: Bücher und Artikel mit Link; Seite /leseliste/, Zettel und Buchrücken im Raum) pflegt der Admin-Bereich „Leseliste“ (app/leseliste.php, ein Baustein in content_blocks); der Raum holt sie zur Laufzeit von /api/public/leseliste/ (im Entwicklungsserver nur mit READING_PROXY).
