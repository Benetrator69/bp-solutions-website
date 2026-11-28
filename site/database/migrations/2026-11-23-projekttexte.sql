-- Projekttexte vom 23.11.2026 in bestehende Datenbanken übernehmen (mehrfach ausführbar).
SET NAMES utf8mb4;
UPDATE projects SET summary = 'Buchhaltung für die österreichische Einnahmen-Ausgaben-Rechnung, mit kontrollierter Übergabe an die Steuerberatung.', body = 'Buchhaltungs-App für die österreichische Einnahmen-Ausgaben-Rechnung, als iPhone-App und im Browser.' WHERE slug = 'marie';
UPDATE projects SET summary = 'iPhone-App, die Training, Routinen und Tagesstart verbindet.', body = 'Trainings-App für Training, Routinen und Tagesstart.' WHERE slug = 'fitwake';
UPDATE projects SET summary = 'Zeiterfassung nach Kunden, Projekten und Leistungen, mit Auswertung und Export als Excel oder PDF.', body = 'Zeiterfassungs-App für den eigenen Alltag, im Browser und als iOS-App.' WHERE slug = 'stundenaufzeichnung';
UPDATE projects SET summary = 'Lernplattform, in der KI-Agenten Inhalte und Tests erstellen und ein Mensch sie vor der Freigabe prüft.', body = 'Lernplattform mit KI-Agenten, die Inhalte und Tests erstellen.' WHERE slug = 'lernapp';
