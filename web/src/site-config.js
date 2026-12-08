// Ziele der festen Links über dem Raum. Eine Stelle für Entwicklung und Seite: index.html bekommt sie beim Bau
// über vite.config.js (Platzhalter {{...}}), die Meldungen in main.js importieren sie direkt.
export const SIMPLE_VERSION_URL = '/start/';          // „Schlichte Version“ (site/, Paket S1)
export const IMPRESSUM_URL = '/impressum/';
export const DATENSCHUTZ_URL = '/datenschutz/';
export const SITE_TITLE = 'Homepage von Benedikt Pirker';   // auch Vorschau beim Teilen (og:title), bewusst ohne Beschreibung
export const SITE_DESCRIPTION = 'Arbeitszimmer von Benedikt Pirker: ein interaktives 3D-Zimmer mit Projekten, Lebenslauf und Kontakt, dazu eine schlichte Textversion.';

// W4 Retro-Chat: Endpunkt der bestehenden Seite (static-cms/start.html benutzt denselben relativen Pfad).
// Muss auf der eigenen Seite liegen (chat-client.js prüft das). Keine Schlüssel im Browser.
export const CHAT_ENDPOINT = 'api/public/chat/';
// Datenschutzhinweis zum KI-Assistenten (Abschnitt der Datenschutzseite der bestehenden Website).
export const CHAT_PRIVACY_URL = `${DATENSCHUTZ_URL}#ki-assistent`;
// App-Icons: die echten Icons der Apps (192 px, daneben je -384.webp), mit abgerundeten Ecken. null = gezeichneter Platzhalter.
export const APP_ICONS = {marie: '/app-icons/marie-192.webp', fitwake: '/app-icons/fitwake-192.webp', stunden: '/app-icons/stunden-192.webp', lernapp: '/app-icons/lernapp-192.webp'};

// W5 Handy: Demo-Adressen je App (eingebettet als iframe 390 × 844).
// kind 'demo' = echte Demo mit gemeinsamem Hinweis, 'mockup' = Design-Mockup (zeigt seinen Hinweis selbst).
// Adressen auf derselben Herkunft wie der Raum; andere Herkünfte nur, wenn sie in DEMO_ORIGINS stehen.
// Ist unter einer Adresse keine Demo erreichbar, zeigt das Handy eine Platzhalterseite.
// ownNotice: true = die Demo zeigt ihren eigenen Hinweis; dann entfällt unser gemeinsamer Hinweis (kein doppelter Text).
export const APP_DEMOS = {
  marie: {url: '/demos/marie/', kind: 'demo', ownNotice: true},
  fitwake: {url: 'demos/fitwake/index.html', kind: 'mockup'},
  stunden: {url: '/demos/stundenaufzeichnung/', kind: 'demo', ownNotice: true},
  lernapp: {url: '/demos/lernapp/', kind: 'demo', ownNotice: true},
};
export const DEMO_ORIGINS = [];   // z. B. 'https://bp-solutions.at', falls die Demos einmal unter der Adresse ohne www liegen

// W6 Notizbuch (Kontaktformular): Endpunkt auf der eigenen Seite, POST JSON (Vorschlag: server/contact/index.php).
export const CONTACT_ENDPOINT = 'api/public/contact/';
// W6 Lebenslauf-Buch: PDF-Datei (liefert der Nutzer später; solange sie fehlt, ist der Knopf deaktiviert). Nur dort erreichbar.
export const CV_PDF_URL = 'lebenslauf.pdf';

// W9/W11 Egg LFC-Schal: Vermittler auf der eigenen Seite (server/tips -> static-cms/api/public/tips/), der die Tipps-API
// der PL-Elo-App serverseitig mit Schlüssel abfragt und 300 s cacht. Der Browser spricht nie direkt mit der Tipps-API.
// LFC_TIP_ORIGINS bleibt leer (eine andere Herkunft wäre nur mit https und ausdrücklichem Eintrag erlaubt).
export const LFC_TIP_ENDPOINT = 'api/public/tips/';
export const LFC_TIP_ORIGINS = [];


// W6 Leseliste: Endpunkt auf der eigenen Seite (site/api/public/leseliste/), Einträge aus dem Admin „Leseliste“.
export const READING_ENDPOINT = 'api/public/leseliste/';
// Teil E: Tab „Beiträge“ am rechten Monitor (Einträge aus dem Admin „Blog“).
export const POSTS_ENDPOINT = 'api/public/posts/';
