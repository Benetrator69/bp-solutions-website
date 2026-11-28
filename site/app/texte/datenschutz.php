<?php

declare(strict_types=1);

// Textliste der Seite /datenschutz/. Vorgaben = Stand 27.11.2026 (Abschnitt „Reichweitenmessung ohne Cookies“ für Variante A – nur am
// Server gezählt – neu gefasst, vom Nutzer am 27.11.2026 als endgültig freigegeben), Zeichen für Zeichen wie site/lokal/tests/fixtures/datenschutz-vorher.html
// (abgesichert durch lokal/tests/recht_seite_test.php). Abschnitte, Reihenfolge und Sprungmarken: RECHT_ABSCHNITTE in app/recht.php.
require_once __DIR__ . '/_recht.php';

return [
    'titel' => 'Datenschutz',
    'pfad' => '/datenschutz/',
    'hinweis' => 'Rechtstext: Änderungen bitte nur nach fachlicher Prüfung. Die Abschnitte, ihre Reihenfolge, Nummern und Sprungmarken sind fest.',
    'felder' => texte_recht('datenschutz', [
        'seitentitel' => texte_feld('Suchmaschine und Browser-Tab', 'Seitentitel (Browser-Tab)', 'Datenschutz · Benedikt Pirker', 70),
        'beschreibung' => texte_feld('Suchmaschine und Browser-Tab', 'Beschreibung für Suchmaschinen', 'Datenschutzerklärung von BP Solutions · Benedikt Pirker.', 160),
        'titel' => texte_feld('Seitenkopf', 'Überschrift', 'Datenschutzerklärung', 60),
        'einleitung' => texte_feld('Seitenkopf', 'Zeile unter der Überschrift', 'Stand: 28.11.2026 · Gemäß DSGVO und österreichischem Datenschutzgesetz (DSG)', 200, 'Bei jeder inhaltlichen Änderung das Datum anpassen.'),
        'inhalt_titel' => texte_feld('Seitenkopf', 'Überschrift des Inhaltsverzeichnisses (nur für Screenreader)', 'Inhalt', 40),
    ], [
        'verantwortlicher' => [
            'titel' => 'Verantwortlicher',
            'verzeichnis' => 'Verantwortlicher',
            'text' => <<<'MD'
Verantwortlicher im Sinne der DSGVO ist:

**Benedikt Raphael Pirker**, Einzelunternehmer (BP Solutions)
Reitberg 206b, 5301 Eugendorf
Österreich
E-Mail: [office@bp-solutions.at](mailto:office@bp-solutions.at)
MD,
        ],
        'erhobene-daten' => [
            'titel' => 'Welche Daten wir erheben',
            'verzeichnis' => 'Erhobene Daten',
            'text' => <<<'MD'
Wir erheben nur die Daten, die für den jeweiligen Zweck notwendig sind. Beim Besuch dieser Website werden automatisch technische Daten übertragen:

- IP-Adresse
- Datum und Uhrzeit des Zugriffs
- Aufgerufene Seite / URL
- Browsertyp und Betriebssystem
- Referrer-URL (die zuvor besuchte Seite)

Diese Daten speichert der Hosting-Anbieter in Server-Protokollen. Sie werden ausschließlich zur Sicherstellung des Betriebs der Website verwendet; die Speicherdauer richtet sich nach den Einstellungen des Anbieters.
MD,
        ],
        'kontaktformular' => [
            'titel' => 'Kontaktformular',
            'verzeichnis' => 'Kontaktformular',
            'text' => <<<'MD'
Wenn Sie uns über das Kontaktformular eine Anfrage senden, werden folgende Daten verarbeitet:

- Name
- E-Mail-Adresse
- Inhalt Ihrer Nachricht

**Zweck:** Bearbeitung Ihrer Anfrage und Kontaktaufnahme.
**Rechtsgrundlage:** Art. 6 Abs. 1 lit. b DSGVO (vorvertragliche Maßnahmen) bzw. Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse).
**Speicherdauer:** Ihre Daten werden nach Abschluss der Bearbeitung gelöscht, sofern keine gesetzlichen Aufbewahrungspflichten bestehen.

Wir geben Ihre Daten nicht an Dritte weiter, sofern dies nicht zur Erfüllung des Vertrages notwendig ist oder Sie ausdrücklich eingewilligt haben.

Die Nachricht wird per E-Mail an den Seiteninhaber geschickt und auf dem Server nicht gespeichert.

Zur Abwehr von Missbrauch speichert der Server höchstens 24 Stunden lang Zeitstempel unter einem Schlüssel, der aus der IP-Adresse und einem täglich wechselnden Zufallswert gebildet wird (keine IP-Adresse im Klartext). Ein verstecktes Feld und eine Mindest-Ausfüllzeit dienen als Spamschutz.
MD,
        ],
        'hosting' => [
            'titel' => 'Hosting',
            'verzeichnis' => 'Hosting',
            'text' => 'Diese Website wird auf Servern der World4You Internet Services GmbH (Linz, Österreich) betrieben. Beim Aufruf der Website werden technische Verbindungsdaten (siehe Punkt 2) an den Hostingbetreiber übertragen. Dies erfolgt auf Basis unseres berechtigten Interesses an einem sicheren und effizienten Betrieb der Website gemäß Art. 6 Abs. 1 lit. f DSGVO.',
        ],
        'schriften' => [
            'titel' => 'Schriften',
            'verzeichnis' => 'Schriften',
            'text' => 'Diese Website lädt ihre Schriften (Figtree, Fraunces und weitere unter der SIL Open Font License) ausschließlich vom eigenen Server; die Überschriften der schlichten Version erscheinen in einer Systemschrift, die auf Ihrem Gerät vorhanden ist. Dabei entsteht keine Verbindung zu Google oder anderen Anbietern.',
        ],
        'ki-assistent' => [
            'titel' => 'KI-Assistent im Terminal',
            'verzeichnis' => 'KI-Assistent',
            'text' => <<<'MD'
Im Arbeitszimmer auf der Startseite können Sie Fragen an einen KI-Assistenten stellen. Fertig hinterlegte Fragen werden direkt in Ihrem Browser beantwortet. Frei formulierte Fragen werden samt dem bisherigen Gesprächsverlauf an unseren Server und von dort an Anthropic PBC (USA) übermittelt, die das KI-Modell Claude bereitstellt, um eine Antwort zu erzeugen. Bitte geben Sie dort keine personenbezogenen oder sensiblen Daten ein.

Wir speichern Ihre Fragen und die Antworten nicht. Zur Begrenzung der Anfragen speichern wir einen Hash Ihrer IP-Adresse für höchstens 24 Stunden.

**Rechtsgrundlage:** Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer interaktiven Vorstellung und am Schutz vor Missbrauch). Für die Übermittlung in die USA gelten die dafür vorgesehenen Garantien nach Art. 44 ff. DSGVO. Weitere Informationen finden Sie in der [Datenschutzerklärung von Anthropic](https://www.anthropic.com/legal/privacy).
MD,
        ],
        'cookies' => [
            'titel' => 'Cookies',
            'verzeichnis' => 'Cookies',
            // „z. B.“ mit geschütztem Leerzeichen (U+00A0) wie bisher &nbsp;
            'text' => str_replace('z. B.', "z.\u{00A0}B.", <<<'MD'
Diese Website verwendet keine Tracking-Cookies und keine Analyse-Dienste von Drittanbietern. Besucherinnen und Besucher der öffentlichen Seiten erhalten keine Cookies; die eigene Reichweitenmessung zählt nur auf unserem Server und kommt ohne Cookies und ohne Skript im Browser aus (siehe „Reichweitenmessung ohne Cookies“).

Nur beim Anmelden in der Verwaltung (`/admin`) setzt der Server ein Sitzungs-Cookie (HttpOnly, SameSite=Lax, bei HTTPS „Secure“), das mit dem Abmelden bzw. dem Ende der Browsersitzung endet. Um wiederholte Fehlversuche bei der Anmeldung zu begrenzen, speichert der Server dabei höchstens 24 Stunden lang Zeitstempel unter einem Schlüssel, der aus der IP-Adresse und einem täglich wechselnden Zufallswert gebildet wird; die IP-Adresse selbst wird nicht gespeichert.

App-Demos (Marie, Stundenaufzeichnung, LernApp) laufen mit Beispieldaten im Browser. Eingaben bleiben im lokalen Speicher des Browsers (z. B. localStorage) und werden nicht an den Server übertragen; „Demo zurücksetzen“ löscht sie.

Tipps im Arbeitszimmer: Der eigene Server ruft die Tipps aus einer eigenen App serverseitig ab und speichert sie fünf Minuten zwischen. Dabei werden keine Daten der Besucherinnen und Besucher an diese App weitergegeben.
MD),
        ],
        'reichweitenmessung' => [
            'titel' => 'Reichweitenmessung ohne Cookies',
            'verzeichnis' => 'Reichweitenmessung',
            'text' => <<<'MD'
Um zu sehen, wie oft diese Website genutzt wird, zählt unser Server beim Abruf mit. Dafür läuft in Ihrem Browser kein Statistik-Skript, es werden keine Cookies gesetzt und keine Daten auf Ihrem Gerät gespeichert; es gibt keine Wiedererkennung über mehrere Aufrufe hinweg und keine Analyse-Dienste von Drittanbietern.

Gezählt wird nur, was ohnehin als Anfrage bei unserem Server ankommt:

- der Abruf einer Seite dieser Website (welche Seite);
- der Abruf des Lebenslaufs als PDF;
- eine beantwortete Frage an den KI-Assistenten und eine erfolgreich gesendete Nachricht über das Kontaktformular – gezählt wird nur, dass es geschehen ist, nie der Inhalt.

Gespeichert werden ausschließlich Tagessummen je Seite und Aktion (etwa „an einem Tag zwölf Aufrufe der Startseite“). Ihre IP-Adresse, die Browserkennung und die Adresse der zuvor besuchten Seite werden für die Statistik nicht gespeichert. Die Browserkennung wird nur kurz geprüft, um automatische Abrufe durch Suchmaschinen und Bots auszusortieren. Die technischen Server-Protokolle des Hosters (siehe oben) bleiben davon unberührt.

**Widerspruch:** Sie können der Zählung nach Art. 21 DSGVO widersprechen. Da wir Sie nicht wiedererkennen, setzen wir den Widerspruch über Ihren Browser um: Ist dort „Global Privacy Control“ oder „Do Not Track“ eingeschaltet, wird nichts gezählt. Weil nur Tagessummen ohne Kennung gespeichert werden, lassen sich einzelne Aufrufe nachträglich niemandem zuordnen; eine Auskunft zu einzelnen Personen ist aus der Statistik daher nicht möglich (Art. 11 DSGVO).

**Zweck:** Reichweitenmessung und Verbesserung des Angebots.
**Rechtsgrundlage:** Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer datensparsamen Reichweitenmessung).
**Speicherdauer:** Die Tagessummen werden nach 24 Monaten automatisch gelöscht.
MD,
        ],
        'rechte' => [
            'titel' => 'Ihre Rechte',
            'verzeichnis' => 'Ihre Rechte',
            'text' => <<<'MD'
Sie haben folgende Rechte bezüglich Ihrer personenbezogenen Daten:

- **Auskunft**: Sie können jederzeit Auskunft über die gespeicherten Daten verlangen (Art. 15 DSGVO).
- **Berichtigung**: Unrichtige Daten können Sie korrigieren lassen (Art. 16 DSGVO).
- **Löschung**: Sie können die Löschung Ihrer Daten verlangen, sofern keine Aufbewahrungspflichten bestehen (Art. 17 DSGVO).
- **Einschränkung**: Sie können die Verarbeitung einschränken lassen (Art. 18 DSGVO).
- **Widerspruch**: Sie können der Verarbeitung auf Basis berechtigter Interessen widersprechen (Art. 21 DSGVO).
- **Datenübertragbarkeit**: Sie können Ihre Daten in einem maschinenlesbaren Format erhalten (Art. 20 DSGVO).

Zur Ausübung Ihrer Rechte wenden Sie sich bitte an: [office@bp-solutions.at](mailto:office@bp-solutions.at)
MD,
        ],
        'beschwerderecht' => [
            'titel' => 'Beschwerderecht',
            'verzeichnis' => 'Beschwerderecht',
            'text' => <<<'MD'
Sie haben das Recht, sich bei der zuständigen Datenschutzbehörde zu beschweren. In Österreich ist dies die:

**Österreichische Datenschutzbehörde**
Barichgasse 40–42, 1030 Wien
E-Mail: [dsb@dsb.gv.at](mailto:dsb@dsb.gv.at)
Website: [www.dsb.gv.at](https://www.dsb.gv.at)
MD,
        ],
    ], true),
];
