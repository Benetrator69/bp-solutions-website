# Kontakt-Endpunkt (Vorschlag, Paket W6)

Status: Entwurf. Nicht in `static-cms` eingebaut, nie ausgeführt, nur mit `php -l` auf Syntax geprüft. Es wurde keine Konfigurations- oder Schlüsseldatei gelesen oder angelegt.

## Was der Endpunkt tut
`index.php` nimmt das Formular aus dem Notizbuch des Raums an (`web/src/contact-client.js`, Endpunkt `api/public/contact/`, `CONTACT_ENDPOINT` in `web/src/site-config.js`).

- Nur `POST`, nur `application/json`, Körper höchstens 8 KB. Sonst 405, 415 oder 400.
- Gleiche Herkunft: ist ein `Origin`-Kopf gesetzt, muss sein Host zum eigenen Host passen (wie beim Chat), sonst 403.
- Felder: `name` (1 bis 100 Zeichen, keine Steuerzeichen), `email` (höchstens 254, `FILTER_VALIDATE_EMAIL`, keine Leer- oder Steuerzeichen), `message` (1 bis 2000 Zeichen, nur Zeilenumbruch und Tabulator als Steuerzeichen), dazu `website` (Honigtopf, muss leer sein) und `elapsed` (Millisekunden seit dem Öffnen des Formulars).
- Honigtopf gefüllt oder `elapsed` unter 3000 ms: neutrale Erfolgsantwort `{"ok":true}`, aber kein Versand. Wer den Endpunkt direkt aufruft, muss also eine glaubhafte Ausfüllzeit mitsenden (Spamschutz, kein Sicherheitsmerkmal).
- Ratenbegrenzung: 3 Nachrichten je 10 Minuten und Besucher, 40 je Tag insgesamt (HTTP 429, `rate_limited`). Der Zähler liegt in `storage/contact-rate/`; der Dateiname ist ein Hash aus IP und einem Salz, das sich alle 24 Stunden erneuert (danach werden die Besucher-Zähler gelöscht). Die Dateien enthalten nur Zeitstempel, keine IP. Ohne funktionierenden Zähler wird nicht gesendet (503).
- Versand per `mail()`. Kopfzeilen: nur feste Werte (Absender aus der Konfiguration, fester Betreff) und das geprüfte `Reply-To`. Keine Eingabe in Betreff oder Absender, damit keine Kopfzeilen eingeschleust werden können; Name und Nachricht stehen nur im Text.
- Keine Speicherung der Nachricht, kein Log mit Inhalt. Antworten sind neutral (`{"ok":true}` oder `{"ok":false,"error":"…"}`); der Browser zeigt daraus eigene, klare Meldungen mit der Ausweichadresse.
- Besucherstatistik (Variante A): Nach erfolgreichem Versand zählt `app/statistik.php` die Tagessumme „kontakt“ um eins – nur die Anzahl, nie Inhalt oder Absender; nicht bei Honigtopf, zu schnellem Ausfüllen, Fehlern oder Widerspruch (`Sec-GPC: 1`, `DNT: 1`).

## Einbau (nach Prüfung durch den Nutzer)
1. Datei nach `static-cms/api/public/contact/index.php` kopieren (relative `require` auf `app/bootstrap.php` stimmt dann wie beim Chat).
2. In der Server-Konfiguration (`app_config()`) die Schlüssel `contact_to` (Empfänger) und `contact_from` (Absender auf der eigenen Domain, damit SPF/DKIM greift) ergänzen. Ohne sie antwortet der Endpunkt mit 503 `not_configured` (Platzhalter enden auf `.invalid`).
3. Prüfen, dass `mail()` auf dem Server funktioniert (sonst SMTP-Zugang über eine Bibliothek, die dort ohnehin vorhanden sein müsste) und `storage/` für PHP beschreibbar, aber nicht öffentlich erreichbar ist.
4. Im Raum nichts ändern, solange `CONTACT_ENDPOINT` auf `api/public/contact/` steht.
5. Testen: gültige Nachricht, ungültige E-Mail, drei Nachrichten in zehn Minuten (vierte muss 429 bekommen), Honigtopf gefüllt.

## Was in die Datenschutzerklärung gehört
Zu klären, nicht rechtlich geprüft:
- Zweck und Rechtsgrundlage: Beantwortung der Anfrage (Art. 6 Abs. 1 lit. b oder f DSGVO).
- Verarbeitete Daten: Name, E-Mail, Nachrichtentext, technisch kurzzeitig ein gehashter Zähler zur Missbrauchsabwehr (keine IP im Klartext, Salz wechselt täglich).
- Keine Speicherung auf dem Server; die Nachricht liegt danach im E-Mail-Postfach (Aufbewahrung und Löschung dort regeln).
- Empfänger: E-Mail-Anbieter der Domain. Keine Weitergabe an Dritte, keine Cookies, kein Tracking durch das Formular.
- Hinweissatz im Formular steht bereits: „Die Angaben werden nur zur Beantwortung der Nachricht verwendet.“ mit Link auf die Datenschutzseite.

## Offene Punkte
- Nie ausgeführt: weder Versand noch Ratenbegrenzung noch die Antwortformate sind getestet, nur die Syntax.
- Der Zeitprüfwert (`elapsed`) kommt vom Browser und ist fälschbar; ein signierter Zeitstempel vom Server wäre stärker, brauchte aber eine zweite Anfrage.
- `mail()` auf Shared Hosting: Zustellbarkeit, Absender und Spam-Einstufung sind ungeprüft. Fehler bei der Zustellung bemerkt der Besucher nicht.
- Kein CAPTCHA; falls der Honigtopf nicht reicht, wäre Cloudflare Turnstile die datensparsame Option (eigene Entscheidung, eigener Datenschutztext).
- `filter_var` lässt exotische Adressen zu (Anführungszeichen im lokalen Teil); der Browser prüft strenger.
- Der Besucher wird bei einem Kopfzeilen-Sonderfall (z. B. Zeilenumbruch im Namen) mit 400 abgewiesen; die Meldung dazu zeigt der Browser schon vorher.
