// N1: Erklärung der Steuerung (Hinweis beim ersten Besuch und Karte „Steuerung“). Reine Daten.
const DESKTOP = [
  {action: 'Umsehen', pointer: 'Klick, Maus bewegen, wieder klicken', keys: '–'},
  {action: 'Gehen', pointer: '–', keys: '↑ ↓ oder W S'},
  {action: 'Heranholen', pointer: 'Mausrad, zwei Finger senkrecht oder Spreizen', keys: '+ −'},
  {action: 'Höhe', pointer: 'Alt + Mausrad', keys: 'Bild↑ Bild↓ oder Q E'},
  {action: 'Auswählen', pointer: 'Klick', keys: 'Tab, Enter'},
  {action: 'Zurücksetzen', pointer: '–', keys: '0'},
];
export const HINT_AGAIN_MS = 20000;   // D: Hinweis kommt nach 20 s ohne Eingabe wieder
const TOUCH = [
  {action: 'Umsehen', pointer: 'Ziehen'},
  {action: 'Heranholen', pointer: 'Spreizen'},
  {action: 'Nächster Platz', pointer: 'unten wischen'},
  {action: 'Höhe', pointer: 'zwei Finger senkrecht'},
];
export const controlsFor = device => (device === 'touch' ? TOUCH : DESKTOP);
export const hintFor = device => (device === 'touch'
  ? ['Ziehen: umsehen · Spreizen: heranholen', 'Unten wischen: nächster Platz · Tippen: ansehen']
  : ['Klick: umschauen · ↑ ↓: gehen', 'Mausrad: heranholen · ? Steuerung']);
// D: Erklärungskarte nach dem Laden (Benedikt 05.12.: „Blende am Anfang eine kurze Erklärung ein“, mit Mausrad).
const INTRO = {
  desktop: ['Klick: umschauen, nochmal: fertig', '↑ ↓: vor und zurück', 'Mausrad: heranholen', 'Zielen und klicken: öffnen'],
  touch: ['Ziehen: umsehen', 'Unten wischen: nächster Platz', 'Spreizen: heranholen', 'Tippen: Dinge öffnen'],
};
// Symbole der Karte: schlichte Strichzeichnungen (24 × 24, Farbe vom Text), rein dekorativ.
const svg = d => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const INTRO_ICONS = {
  ziehen: svg('<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6M7 9h10"/><path d="M2 12h3M19 12h3M3.5 10.5 2 12l1.5 1.5M20.5 10.5 22 12l-1.5 1.5"/>'),
  pfeile: svg('<rect x="8" y="2.5" width="8" height="8" rx="1.5"/><rect x="8" y="13.5" width="8" height="8" rx="1.5"/><path d="M12 8.5v-4M10.3 6.2 12 4.5l1.7 1.7M12 15.5v4M10.3 17.8 12 19.5l1.7-1.7"/>'),
  rad: svg('<rect x="6" y="2" width="12" height="20" rx="6"/><rect x="11" y="6" width="2" height="5" rx="1"/><path d="M21 9l1.5-1.5M21 9l-1.5-1.5M21 15l1.5 1.5M21 15l-1.5 1.5M21 9v6"/>'),
  klick: svg('<path d="M9 9l10 4-4.2 1.6L13 19z"/><path d="M5 3v2.5M2 6h2.5M3 3.5l1.5 1.5M7.5 3 6.5 4.8"/>'),
  finger: svg('<path d="M10 11V5.5a1.5 1.5 0 0 1 3 0V11l3.6.8a2 2 0 0 1 1.5 2.3l-.7 3.9a3 3 0 0 1-3 2.5H12a3 3 0 0 1-2.5-1.3L6.5 15a1.4 1.4 0 0 1 2.2-1.7L10 14.5"/><path d="M3 7h3M18 7h3M4.2 5.8 3 7l1.2 1.2M19.8 5.8 21 7l-1.2 1.2"/>'),
  wischen: svg('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M9 17h6M13.5 15.5 15 17l-1.5 1.5"/>'),
  spreizen: svg('<circle cx="8" cy="16" r="2"/><circle cx="16" cy="8" r="2"/><path d="M6 18l-3 3M3 18.5V21h2.5M18 6l3-3M18.5 3H21v2.5"/>'),
  tippen: svg('<path d="M10 12V6.5a1.5 1.5 0 0 1 3 0V12l3.6.8a2 2 0 0 1 1.5 2.3l-.6 3.4a3 3 0 0 1-3 2.5H12a3 3 0 0 1-2.5-1.3L6.5 16a1.4 1.4 0 0 1 2.2-1.7l1.3 1.2"/><path d="M8 4.5a4.5 4.5 0 0 1 7 0"/>'),
};
const INTRO_ICON_ORDER = {desktop: ['ziehen', 'pfeile', 'rad', 'klick'], touch: ['finger', 'wischen', 'spreizen', 'tippen']};
export const introFor = device => { const d = device === 'touch' ? 'touch' : 'desktop'; return {title: 'Willkommen im Arbeitszimmer', button: 'Los geht\'s', lines: INTRO[d], icons: INTRO_ICON_ORDER[d]}; };
