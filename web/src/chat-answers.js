// Kopie von static-cms/chat-answers.js (feste Antworten der bestehenden Seite, Stand 18.11.2026). Bei Änderungen dort mitziehen.
// suggest: true zeigt die Frage zum Anklicken. Alle anderen Fragen gehen an den Endpunkt (site-config.js: CHAT_ENDPOINT).
export const CHAT_ANSWERS = [
  { suggest: true, q: 'Wer bist du?',
    a: 'Ich bin Benedikt und komme aus der Wirtschaft und den Daten. Hauptberuflich bin ich Demo & Stock Specialist bei Mercedes-Benz Österreich, daneben studiere ich den Master Data Science in Salzburg. In meiner Freizeit baue ich mit KI-Agenten eigene Apps und Automatisierungen.' },
  { suggest: true, q: 'Woran arbeitest du gerade?',
    a: 'Vor allem an Werkzeugen, die ich selbst nutze: Marie für die Buchhaltung, FitWake fürs Training, eine App zur Zeiterfassung und eine Lernplattform, auf der KI-Agenten Inhalte und Tests weitgehend selbst erstellen. Die Projekte zeige ich gern persönlich.' },
  { suggest: true, q: 'Wie arbeitest du mit KI?',
    a: 'Ich schreibe die Anforderungen, die Ablauflogik und die Prüfregeln, KI-Agenten wie Claude, ChatGPT und Gemini setzen sie um. Gesteuert wird das über ein Rahmenwerk aus Skills mit Feedback-Schleifen, das ich größtenteils selbst entworfen habe. So setze ich Projekte, die früher Wochen gedauert hätten, an Wochenenden um.' },
  { suggest: true, q: 'Wie prüfst du die Ergebnisse der KI?',
    a: 'Ich prüfe, ob das Ergebnis fachlich und logisch stimmt. Vergisst ein Agent einen Befehl oder baut eine unlogische Funktion, merke ich das und lasse es korrigieren. Dazu kommen Feedback-Schleifen, automatische Tests und Audits durch weitere Agenten.' },
  { q: 'Welche Tools beherrschst du?',
    a: 'MS Office mit VBA, SAP, Power BI, SQL, Python und R. Dazu KI-Werkzeuge wie Claude, ChatGPT und Gemini, seit 2022 und seit Anfang 2024 täglich. Mein Schwerpunkt liegt auf Auswertung, Automatisierung und der Steuerung von KI-Agenten.' },
  { suggest: true, q: 'Wie erreiche ich dich?',
    a: 'Am besten per E-Mail an office@bp-solutions.at.' },
];
