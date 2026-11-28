// N1: Erklärung der Steuerung (Hinweis beim ersten Besuch und Karte „Steuerung“). Reine Daten.
const DESKTOP = [
  {action: 'Umsehen', pointer: 'Ziehen mit gedrückter Maus', keys: '← →'},
  {action: 'Gehen', pointer: 'Mausrad oder zwei Finger senkrecht', keys: '↑ ↓ oder W S'},
  {action: 'Höhe', pointer: 'Alt + Mausrad', keys: 'Bild↑ Bild↓ oder Q E'},
  {action: 'Heranholen', pointer: 'Spreizen oder Umschalt + Mausrad', keys: '+ −'},
  {action: 'Auswählen', pointer: 'Klick', keys: 'Tab, Enter'},
  {action: 'Zurücksetzen', pointer: '', keys: '0'},
];
const TOUCH = [
  {action: 'Umsehen', pointer: 'Ziehen'},
  {action: 'Heranholen', pointer: 'Spreizen'},
  {action: 'Nächster Platz', pointer: 'unten wischen'},
  {action: 'Höhe', pointer: 'zwei Finger senkrecht'},
];
export const controlsFor = device => (device === 'touch' ? TOUCH : DESKTOP);
export const hintFor = device => (device === 'touch'
  ? ['Ziehen: umsehen · Spreizen: heranholen', 'Unten wischen: nächster Platz · Tippen: ansehen']
  : ['Ziehen: umsehen · Mausrad: gehen', 'Klick: auswählen · ? zeigt die Steuerung']);
