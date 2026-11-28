# Tipps-Vermittler für das Schal-Egg (Vorschlag, Paket W11)

Status: `index.php` und `lib.php` liegen als identische Kopie in `site/api/public/tips/` (Pflege hier, danach `node site/lokal/geteilt.mjs`; ein Test prüft die Gleichheit). Nicht in `static-cms` eingebaut. Getestet mit `tests.php` (reine Funktionen) und Ende-zu-Ende gegen eine lokale Nachbildung der Tipps-API. Gegen die echte PL-Elo-App wurde nie abgefragt. Es wurde keine Konfigurations- oder Schlüsseldatei gelesen oder angelegt.

## Was er tut
Das Schal-Egg im Raum (`web/src/eggs/scarf-client.js`, Endpunkt `api/public/tips/`) fragt nur diese Adresse auf der eigenen Seite. Der Vermittler ruft serverseitig die Tipps-API der PL-Elo-App auf und gibt dem Browser nur geprüfte Tipps zurück.

- Nur `GET` (sonst 405). Gleiche Herkunft, deshalb kein CORS.
- Abruf: `GET <tips_api_url>/api/v1/tips?limit=50` mit `Authorization: Bearer <tips_api_key>`, per cURL, nur https, keine Weiterleitungen, Zeitlimit Verbindung 3 s, gesamt 6 s, höchstens 2 MB.
- Prüfung jedes Eintrags (`lib.php`, `tips_validate_entry`):
  - Teams sind Text mit 1 bis 60 Zeichen, ohne Steuerzeichen.
  - `kickoff` und `generatedAt` sind ISO-8601 mit Zeitzone und gültigem Kalenderdatum.
  - `probs` sind drei Zahlen zwischen 0 und 1 mit Summe 1 ± 0,02.
  - `pick` ist `null` oder „Zahl:Zahl“ (ein- oder zweistellig); `model` ist optionaler Text.
  - Fehlerhafte Einträge werden übersprungen; unbekannte Zusatzfelder werden nicht weitergegeben.
  - Höchstens 300 Einträge.
- Antwort an den Browser:
  - Erfolg: `{"ok":true,"tips":[…],"fetchedAt":"<ISO, UTC>","stale":false}`.
  - Fehler: `{"ok":false,"error":"unavailable"}` mit HTTP 503. Gemeint sind 401, 400, 500, Zeitüberschreitung, kaputtes JSON, falsche `api_version` und fehlende Konfiguration.
  - Keine Fehlertexte der Fremd-API, kein Schlüssel, keine Adresse.
- Kopfzeilen: `Content-Type: application/json`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`; bei Erfolg `Cache-Control: public, max-age=300`, bei Fehlern `no-store`.
- Cache: Datei `storage/tips-cache/tips.json` (nur geprüfte Tipps und Abrufzeit, nie der Schlüssel).
  - Bis 300 s alt: wird ohne Abruf ausgeliefert.
  - Danach wird neu abgefragt. Schlägt das fehl, geht ein bis 24 h alter Stand mit `"stale": true` hinaus, ein älterer gar nicht.
  - Gegen einen Cache-Sturm hilft eine Dateisperre (`tips.lock`): Nur eine Anfrage fragt die API, die anderen warten und lesen dann den neuen Cache.
- Protokoll (`error_log`): nur neutrale Gründe wie `unauthorized`, `timeout`, `skipped_entries`; nie Schlüssel, Kopfzeilen, Adresse oder Meldungstexte.

## Konfiguration (nur Namen, keine Werte)
In der Server-Konfiguration `.env.php` von `static-cms` (wird von `app/bootstrap.php` über die Standardwerte gemischt) zwei Einträge ergänzen:

- `tips_api_url`: Basisadresse der PL-Elo-App, nur `https://…`, ohne `/api/v1/tips`.
- `tips_api_key`: der `TIPS_API_KEY` der PL-Elo-App.

Ohne diese Einträge nimmt der Vermittler die Umgebungsvariablen `TIPS_API_URL` und `TIPS_API_KEY`. **Den Schlüssel trägt der Nutzer selbst auf dem Server ein und gibt ihn nie im Chat, in einer Datei im Repository oder im Browser-Code weiter.**

## Einbau in static-cms (nach Prüfung)
1. `index.php` und `lib.php` nach `static-cms/api/public/tips/` kopieren (gleicher Ordner). Der relative Pfad zu `app/bootstrap.php` stimmt dann, wie beim Chat-Endpunkt.
2. Die zwei Einträge oben in die Server-`.env.php` schreiben (Werte nur dort).
3. Ordner `storage/tips-cache/` anlegen und für PHP beschreibbar machen (z. B. 0750). Er darf nicht öffentlich erreichbar sein; `storage/` ist es heute schon nicht, bitte prüfen.
4. Im Raum ist nichts zu tun: `LFC_TIP_ENDPOINT` steht auf `api/public/tips/`.
5. Die Testdateien (`tests.php`, Ordner `test/`) **nicht** hochladen.

## Prüfliste nach dem Upload
- [ ] `https://www.bp-solutions.at/api/public/tips/` liefert `{"ok":true,…}` mit Tipps.
- [ ] Kopfzeilen: `Content-Type: application/json`, `Cache-Control: public, max-age=300`, `X-Content-Type-Options: nosniff`.
- [ ] Antwort und Seitenquelltext enthalten weder Schlüssel noch die Adresse der PL-Elo-App.
- [ ] Zweiter Aufruf innerhalb von 5 Minuten fragt die PL-Elo-App nicht (dort im Log sichtbar oder über die Abrufzeit `fetchedAt`, die gleich bleibt).
- [ ] `POST` auf die Adresse ergibt 405.
- [ ] Mit absichtlich falschem Schlüssel (kurz in `.env.php`): Antwort `{"ok":false,"error":"unavailable"}`, im Raum „Der Tipp ist gerade nicht abrufbar.“; danach richtigen Schlüssel wieder eintragen.
- [ ] `storage/tips-cache/tips.json` ist über das Web nicht abrufbar (404 oder 403).
- [ ] Der Raum zeigt das nächste Liverpool-Spiel und „Alle kommenden Spiele“.
- [ ] Gleiche Adresse mit und ohne `www` testen (der Raum kann unter beiden laufen).

## Datenschutz
Der Browser des Besuchers spricht nur mit der eigenen Seite. Die PL-Elo-App wird vom Server gefragt, nicht vom Browser. Sie erfährt deshalb keine IP-Adresse, keinen Referrer, keine Cookies und keine sonstigen Besucherdaten. Der Vermittler speichert keine Besucherdaten, nur die Tipps selbst. Ein Satz in der Datenschutzerklärung genügt vermutlich („Fußball-Tipps im Raum stammen aus einer eigenen Anwendung und werden serverseitig abgerufen; dabei werden keine Daten der Besucher übertragen“), rechtlich nicht geprüft.

## Lokal testen
```sh
php server/tips/tests.php                       # reine Funktionen, Exit-Code 0 = grün
node server/tips/test/mock-api.mjs &            # Nachbildung der Tipps-API auf 127.0.0.1:8098
server/tips/test/start-proxy.sh &               # Vermittler auf 127.0.0.1:8099 im Testmodus
curl -s http://127.0.0.1:8099/api/public/tips/
curl -s -X POST 'http://127.0.0.1:8098/__mode?m=500'   # ok|picknull|empty|401|400|500|slow|badjson
cd web && TIPS_PROXY=http://127.0.0.1:8099 npm run dev  # Raum mit Weiterleitung von /api/public/tips/
```
- `test/test-key.txt` enthält einen **erfundenen** Testschlüssel, nur für die Nachbildung.
- Testmodus: `http://127.0.0.1` als API-Adresse ist nur erlaubt, wenn `TIPS_TEST_MODE=1` gesetzt ist **und** PHP als eingebauter Server läuft (`php -S`, `PHP_SAPI === 'cli-server'`). Auf dem Hoster ist das nie der Fall, dort gilt immer nur https.

## Offene Punkte
- Gegen die echte PL-Elo-App nie geprüft (Adresse, Schlüssel, tatsächliche Antwort, Zeitzonen-Format).
- `CURLOPT_PROTOCOLS` erlaubt technisch auch http, damit der Testmodus funktioniert; die Sperre liegt in `tips_url_allowed`, das vor jedem Abruf prüft.
- Ob der Hoster `curl` mit aktuellen CA-Zertifikaten bereitstellt, ist ungeprüft.
- `flock` blockiert ohne Zeitlimit; hängt ein Abruf, warten andere bis zu dessen 6-s-Grenze.
- Fehlerantworten mit 503 erscheinen in der Browser-Konsole als „Failed to load resource“ (nur bei Ausfall der Tipps-API).
