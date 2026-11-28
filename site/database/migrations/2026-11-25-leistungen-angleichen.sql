-- Grundsätze der Seite /arbeitsweise/ (Tabelle services, Admin „Leistungen“) an den Stand der Seite angleichen.
-- Live standen noch die drei Leistungen der früheren Seite („App-Entwicklung“, „Prozessanalyse & Automatisierung“,
-- „Datenstrukturen & Ordnung“); die statische Seite zeigte fest eingebaut die neuen Texte, die PHP-Seite liest die Tabelle.
-- Ändert nur Zeilen mit dem alten Titel; mehrfach ausführbar (danach ohne Wirkung).
SET NAMES utf8mb4;

UPDATE services
SET title = 'Erst verstehen, dann bauen', label = 'Arbeitsweise', status = 'published', sort_order = 10,
    description = 'Ich gehe von den Abläufen aus, die täglich Zeit kosten. Bevor ich baue, kläre ich Anforderungen, Scope und Ablauflogik.'
WHERE title = 'App-Entwicklung';

UPDATE services
SET title = 'Kontrolle von Anfang an', label = 'Arbeitsweise', status = 'published', sort_order = 20,
    description = 'Ein System erledigt die Vorarbeit, ein Mensch prüft das Ergebnis. Prüfsummen und manuelle Freigaben plane ich gleich mit ein.'
WHERE title = 'Prozessanalyse & Automatisierung';

UPDATE services
SET title = 'Umsetzung mit KI-Agenten', label = 'Arbeitsweise', status = 'published', sort_order = 30,
    description = 'Ich schreibe Anforderungen und Prüfregeln, KI-Agenten wie Claude, ChatGPT und Gemini setzen um. Ich prüfe die Ergebnisse und finde ihre Fehler.'
WHERE title = 'Datenstrukturen & Ordnung';
