-- ============================================================
-- BP Solutions / Benedikt Pirker — Seed-Daten für das Mini-CMS
-- Startinhalte der Website (Stand 2026-10).
-- Reihenfolge: pages, content_blocks, services, projects, settings
-- Kein Benutzerkonto in dieser Datei: Den ersten Admin legt man selbst per SQL mit eigenem Passwort-Hash an (siehe SETUP.md).
-- ============================================================

-- ── Seiten ────────────────────────────────────────────────
INSERT INTO pages (slug, title, meta_title, meta_description, status)
VALUES
  ('home', 'Reise', 'Benedikt Pirker — Meine Reise', 'Benedikt Pirker: Wirtschaft, Daten und KI. Ich baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um.', 'published'),
  ('lebenslauf', 'Lebenslauf', 'Lebenslauf — Benedikt Pirker', 'Lebenslauf von Benedikt Pirker: Profil, Ausbildung, Berufserfahrung und Kenntnisse.', 'published');

-- ── Inhaltsblöcke: Startseite / Reise (page_id = 1) ───────
INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order)
VALUES
  (1, 'hero', 'json', JSON_OBJECT(
    'badge', 'KI & Prozessautomatisierung',
    'name', 'Hi, ich bin Benedikt',
    'subtitle', 'Ich möchte KI sinnvoll einsetzen. Ich verbinde Wirtschaft und Daten und baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um. Das hier ist meine Reise.',
    'subtitle_schlicht', 'Ich möchte KI sinnvoll einsetzen. Ich verbinde Wirtschaft und Daten und baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um.'
  ), 10),
  (1, 'ueber', 'json', JSON_OBJECT(
    'eyebrow', 'Über mich',
    'heading', 'Kurz zu mir.',
    'lede', 'Bei Mercedes-Benz habe ich manuelle Kontroll- und Reportingabläufe halbautomatisch gemacht. So arbeite ich: Ich suche die Stelle, an der ein Ablauf Zeit und Geld frisst, und baue eine Lösung dafür. Mein Weg dorthin:',
    'werdegang', JSON_ARRAY(
      JSON_OBJECT('phase', 'bis 2018',    'title', 'Humanistische Matura',     'desc', 'Privatgymnasium der Herz-Jesu-Missionare. Sprachen und Denken in Zusammenhängen.'),
      JSON_OBJECT('phase', '2019 – 2023', 'title', 'BWL an der WU Wien',        'desc', 'Spezialisierung Marketing-Management. Hier hatte ich meine ersten Berührungspunkte mit KI.'),
      JSON_OBJECT('phase', 'seit 2024',   'title', 'Mercedes-Benz Österreich',  'desc', 'Demo & Stock Specialist. Reporting, Datenaufbereitung und Automatisierung manueller Kontrollabläufe.'),
      JSON_OBJECT('phase', 'seit 2026',   'title', 'Master Data Science',       'desc', 'Wirtschaftswissenschaften in Salzburg, neben dem Vollzeitjob. Daneben baue ich Apps und KI-Agenten.')
    )
  ), 20),
  (1, 'kontakt', 'json', JSON_OBJECT(
    'heading', 'Schreiben Sie mir.',
    'lede', 'Eine kurze Nachricht reicht. Ich antworte persönlich.',
    'facts', JSON_ARRAY(
      JSON_OBJECT('label', 'Schwerpunkt', 'value', 'KI & Automatisierung'),
      JSON_OBJECT('label', 'Standort',    'value', 'Österreich'),
      JSON_OBJECT('label', 'Antwort',     'value', 'Wenige Werktage')
    )
  ), 30);

-- ── Inhaltsblöcke: Lebenslauf (page_id = 2) ───────────────
INSERT INTO content_blocks (page_id, block_key, type, content_json, sort_order)
VALUES
  (2, 'profil', 'json', JSON_OBJECT(
    'text', JSON_ARRAY(
      'Ich bin Benedikt Raphael Pirker. Seit Jänner 2024 bin ich Demo & Stock Specialist bei Mercedes-Benz Österreich. Deshalb kenne ich die Abläufe aus dem Tagesgeschäft und sehe, wo KI sofort etwas bringt.',
      'Meinen BWL-Bachelor habe ich an der WU Wien gemacht, neben dem Vollzeitjob studiere ich den Master Wirtschaftswissenschaften: Data Science in Salzburg. Ich weiß, was ein Prozess kostet, und ich weiß, wie man ihn mit Daten und KI umbaut.'
    ),
    'facts', JSON_ARRAY(
      JSON_OBJECT('label', 'Name',     'value', 'Benedikt Raphael Pirker, BSc'),
      JSON_OBJECT('label', 'Aktuell',  'value', 'Mercedes-Benz Österreich GmbH'),
      JSON_OBJECT('label', 'Studium',  'value', 'Master Wirtschaft & Data Science'),
      JSON_OBJECT('label', 'Standort', 'value', 'Österreich')
    )
  ), 10),
  (2, 'ausbildung', 'json', JSON_OBJECT(
    'items', JSON_ARRAY(
      JSON_OBJECT('year', '03/2026 – heute', 'role', 'Master Wirtschaftswissenschaften / Data Science', 'org', 'Paris Lodron Universität Salzburg', 'desc', 'Neben dem Vollzeitjob.'),
      JSON_OBJECT('year', '10/2019 – 06/2023', 'role', 'Bachelor Betriebswirtschaftslehre', 'org', 'Wirtschaftsuniversität Wien', 'desc', 'Spezialisierung Marketing-Management. Bachelorarbeit: Personal Branding im Profifußball, Markenentwicklung und Erfolgsfaktoren bei Einzelsportlern.'),
      JSON_OBJECT('year', '09/2010 – 06/2018', 'role', 'Matura', 'org', 'Privatgymnasium der Herz-Jesu-Missionare', 'desc', 'Humanistischer Zweig.')
    )
  ), 20),
  (2, 'beruf', 'json', JSON_OBJECT(
    'items', JSON_ARRAY(
      JSON_OBJECT('year', '01/2024 – heute', 'role', 'Demo & Stock Specialist', 'org', 'Mercedes-Benz Österreich GmbH', 'desc', 'Management der gesamten Vorführwagenflotte in Österreich. Reporting, Datenaufbereitung, strategische Planung und Systemverantwortung. Automatisierung manueller Kontroll- und Reportingabläufe.'),
      JSON_OBJECT('year', '02/2023 – 08/2023', 'role', 'Praktikum Marketing', 'org', 'Porsche Holding GmbH (Škoda Österreich)', 'desc', 'Marketingkommunikation, Handelsmarketing, CRM und Sponsoring. Planung und Umsetzung österreichweiter Marketingprojekte.'),
      JSON_OBJECT('year', '05/2022 – 01/2024', 'role', 'Kaufmännischer Angestellter (Teilzeit)', 'org', 'Alfred Gerold Pirker e.U.', 'desc', 'Laufende Buchhaltung und Rechnungslegung.'),
      JSON_OBJECT('year', '2014 – 2022', 'role', 'Ferialpraktika', 'org', 'u. a. Porsche Holding, Palfinger, Strabag, Post AG', 'desc', 'Distribution, Assistenz Einkauf, Bauassistenz und Festivallogistik.')
    )
  ), 30),
  (2, 'skills', 'json', JSON_OBJECT(
    'cats', JSON_ARRAY(
      JSON_OBJECT('title', 'Daten & Analyse',        'chips', JSON_ARRAY('SQL', 'Python', 'R', 'Power BI')),
      JSON_OBJECT('title', 'Systeme & Tools',        'chips', JSON_ARRAY('SAP', 'MS Office (VBA)')),
      JSON_OBJECT('title', 'KI & Automatisierung',   'chips', JSON_ARRAY('Claude', 'ChatGPT', 'Gemini', 'KI-Agenten', 'Prozessautomatisierung')),
      JSON_OBJECT('title', 'Sprachen',               'chips', JSON_ARRAY('Deutsch (Muttersprache)', 'Englisch (fließend)'))
    )
  ), 40);

-- ── Arbeitsweise (Tabelle services, Raum 04 der Reise) ────
INSERT INTO services (title, label, description, status, sort_order)
VALUES
  ('Erst verstehen, dann bauen', 'Arbeitsweise', 'Ich gehe von den Abläufen aus, die täglich Zeit kosten. Bevor ich baue, kläre ich Anforderungen, Scope und Ablauflogik.', 'published', 10),
  ('Kontrolle von Anfang an', 'Arbeitsweise', 'Ein System erledigt die Vorarbeit, ein Mensch prüft das Ergebnis. Prüfsummen und manuelle Freigaben plane ich gleich mit ein.', 'published', 20),
  ('Umsetzung mit KI-Agenten', 'Arbeitsweise', 'Ich schreibe Anforderungen und Prüfregeln, KI-Agenten wie Claude, ChatGPT und Gemini setzen um. Ich prüfe die Ergebnisse und finde ihre Fehler.', 'published', 30);

-- ── Projekte (category: Aktiv / Vergangen) ────────────────
-- Reihenfolge (sort_order) = Reihenfolge der Kacheln auf der Seite.
INSERT INTO projects (title, slug, summary, body, category, year, external_url, template, status, sort_order)
VALUES
  ('Marie', 'marie', 'Buchhaltung für die österreichische Einnahmen-Ausgaben-Rechnung, mit kontrollierter Übergabe an die Steuerberatung.', 'Buchhaltungs-App für die österreichische Einnahmen-Ausgaben-Rechnung, als iPhone-App und im Browser.', 'Aktiv', 2026, 'https://www.bp-solutions.at/marie/', 'standard', 'published', 10),
  ('FitWake', 'fitwake', 'iPhone-App, die Training, Routinen und Tagesstart verbindet.', 'Trainings-App für Training, Routinen und Tagesstart.', 'Aktiv', 2026, 'https://www.bp-solutions.at/fitwake/', 'standard', 'published', 20),
  ('Stundenaufzeichnung', 'stundenaufzeichnung', 'Zeiterfassung nach Kunden, Projekten und Leistungen, mit Auswertung und Export als Excel oder PDF.', 'Zeiterfassungs-App für den eigenen Alltag, im Browser und als iOS-App.', 'Aktiv', 2026, NULL, 'standard', 'published', 30),
  ('LernApp', 'lernapp', 'Lernplattform, in der KI-Agenten Inhalte und Tests erstellen und ein Mensch sie vor der Freigabe prüft.', 'Lernplattform mit KI-Agenten, die Inhalte und Tests erstellen.', 'Aktiv', 2026, NULL, 'standard', 'published', 40),
  ('Data-Analytics-Projekte', 'data-analytics-projekte', 'Angewandte Marktforschung und Datenanalyse mit Industriepartnern (u.a. Henkel, P&C, mumok) im Marketing-Schwerpunkt an der WU Wien.', 'Projektarbeit mit Industriepartnern im Rahmen der Spezialisierung Marketing-Management an der WU Wien.', 'Vergangen', 2022, NULL, 'standard', 'published', 50),
  ('Marketing-Projekt RBI', 'marketing-projekt-rbi', 'Praxisprojekt mit der Raiffeisen Bank International, abgeschlossen mit Zertifikat.', 'Praxisprojekt mit der Raiffeisen Bank International.', 'Vergangen', 2022, NULL, 'standard', 'published', 60),
  ('Personal Branding im Profifußball', 'personal-branding-profifussball', 'Markenentwicklung und Erfolgsfaktoren bei Einzelsportlern. Schnittstelle von Marketing, Marke und Daten.', 'Bachelorarbeit an der WU Wien über Personal Branding im Profifußball.', 'Vergangen', 2023, NULL, 'standard', 'published', 70);

-- ── Settings ──────────────────────────────────────────────
INSERT INTO settings (setting_key, setting_value_json)
VALUES
  ('site', JSON_OBJECT(
    'companyName', 'BP Solutions',
    'ownerName', 'Benedikt Pirker',
    'email', 'office@bp-solutions.at',
    'country', 'Österreich',
    'footerNote', 'Benedikt Pirker · BP Solutions'
  )),
  ('seo', JSON_OBJECT(
    'defaultTitle', 'Benedikt Pirker — Meine Reise',
    'defaultDescription', 'Benedikt Pirker: Wirtschaft, Daten und KI. Ich baue Abläufe, die Zeit und Geld fressen, mit KI-Agenten um.'
  )),
  ('legal', JSON_OBJECT(
    'addressNotice', 'Vollständige Anbieteradresse bitte vor Veröffentlichung ergänzen.',
    'vatNotice', 'Falls vorhanden, bitte vor Veröffentlichung ergänzen.',
    'chamberNotice', 'Zuständige Wirtschaftskammer und Fachgruppe bitte vor Veröffentlichung ergänzen.',
    'authorityNotice', 'Zuständige Aufsichtsbehörde bitte vor Veröffentlichung ergänzen.'
  ));
