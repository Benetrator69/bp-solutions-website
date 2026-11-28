# bp-solutions.at

Quellcode der Website [bp-solutions.at](https://www.bp-solutions.at).

Die Website hat zwei Gesichter:

- **3D-Arbeitszimmer** (`web/`): ein begehbares Zimmer mit Three.js. Bildschirme, Handy, Notizbuch und Lebenslauf-Buch zeigen Projekte, App-Demos, Lebenslauf, Kontaktformular und einen kleinen KI-Chat. Licht und Tageszeit folgen der Uhr des Geräts.
- **Schlichte Version** (`site/`): dieselben Inhalte als einfache PHP-Seiten, mit einem kleinen CMS unter `/admin` (Texte, Lebenslauf, Projekte, Blog, Medien).

Die Reichweitenmessung ist cookielos und läuft nur am Server: Gezählt werden Tagessummen je Seite und Ereignis, ohne IP-Adresse, User-Agent, Referer oder Skript im Browser.

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `web/` | 3D-Raum (Vite + Three.js). `src/` Quellcode und Tests, `public/` Raummodell (GLB), Lightmaps, Schriften, App-Icons. Die App-Demos (`public/demos/`) sind Builds eigener Apps und nicht Teil dieses Repos; live unter https://www.bp-solutions.at/demos/ zu sehen |
| `site/` | PHP-8-Seiten der schlichten Version, `app/` (Kern, Vorlagen, Texte), `admin/` (CMS), `api/public/` (JSON-Endpunkte: Chat, Kontakt, Tipps …), `assets/`, `database/` (`schema.sql`, `seed.sql`, `migrations/`), `lokal/` (Router, Prüfwerkzeuge und Tests, nicht für den Webspace) |
| `server/` | Pflegekopien der Endpunkte für Kontaktformular und Fußball-Tipps samt Tests und lokaler Nachbildung der Tipps-API |
| `tools/upload/` | Stellt den Upload-Ordner zusammen und prüft ihn auf Dateien, die nie auf den Webspace dürfen (lädt nichts hoch) |
| `*.py`, `*.blend` | Blender-Skripte und -Dateien, aus denen das Raummodell und die gebackenen Lightmaps entstehen |

## Lokal entwickeln

Voraussetzungen: Node.js, PHP 8.1+, optional MariaDB/MySQL und Blender.

```sh
# 3D-Raum
cd web
npm install
npm run dev        # Entwicklungsserver auf 127.0.0.1
npm test           # Tests (node --test src)
npm run build      # Build nach web/dist/

# Schlichte Version (aus dem Wurzelordner)
php -S 127.0.0.1:8090 -t site site/lokal/router.php
node --test site/lokal/tests
for t in site/lokal/tests/*.php; do php "$t"; done   # einige Tests brauchen eine lokale Testdatenbank
php server/tips/tests.php
```

Details zu Datenbank, Router und Prüfwerkzeugen: `site/LOKAL.md`. Installation auf einem Webspace: `site/SETUP.md`.

### Konfiguration

- `site/.env.example.php` nach `site/.env.php` kopieren und eigene Werte eintragen (Datenbank, Kontaktformular, Tipps-API, optional Anthropic-Schlüssel für den Chat). `.env.php` ist per `.gitignore` ausgeschlossen und wird nie versioniert.
- Der Systemprompt des KI-Chats kommt aus `site/app/chat_persona.local.php` (nicht versioniert). Fehlt die Datei, nutzt der Chat die neutrale Vorlage `site/app/chat_persona.example.php`. Ohne API-Schlüssel antwortet der Endpunkt mit `not_configured`, der Raum zeigt dann nur die fest hinterlegten Antworten.

## Rechte

Der Quellcode ist zum Ansehen veröffentlicht. Inhalte, Texte, Bilder, das Raummodell und die Gestaltung sind urheberrechtlich geschützt. Es wird keine Lizenz zur Wiederverwendung erteilt; alle Rechte vorbehalten. Eingebundene Schriften und Bibliotheken stehen unter ihren eigenen Lizenzen (z. B. `web/public/fonts/OFL-*.txt`).
