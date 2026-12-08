// Rechter Monitor (W4): eigener LoFi-Desktop. Reine Daten und Rechnungen, gemeinsam für die Raumtextur (Canvas)
// und die HTML-Nahansicht, damit beide dieselbe Ansicht zeigen. Maße in Pixeln einer 1280 × 720-Fläche.

// Texte nur aus static-cms/app/chat_persona.php (Ergebnisse und Projekte) und static-cms/apps.html, neutral formuliert.
export const PROJECTS = [
  {id: 'marie', name: 'Marie', color: '#1D5C6B', ink: '#FFFFFF', glyph: 'beleg', status: 'Erhältlich',
    info: 'Buchhaltungs-App für die österreichische Einnahmen-Ausgaben-Rechnung, als iPhone-App und im Browser. Belege scannen, Rechnungen erstellen und Kunden verwalten; die Übergabe an die Steuerberatung läuft mit Prüfsumme und manueller Freigabe. Mehr unter bp-solutions.at/marie.'},
  {id: 'fitwake', name: 'FitWake', color: '#FF9A5E', ink: '#4A2008', glyph: 'sonne',
    info: 'iPhone-App, die Training, Routinen und Tagesstart verbindet. Mehr dazu unter bp-solutions.at/fitwake.'},
  {id: 'stunden', name: 'Stundenaufzeichnung', color: '#B5843A', ink: '#2B1A08', glyph: 'uhr',
    info: 'App zur Zeiterfassung, die Benedikt selbst im Alltag nutzt. Eine Demo mit erfundenen Daten läuft im Browser.'},
  {id: 'lernapp', name: 'LernApp', color: '#1B63D1', ink: '#FFFFFF', glyph: 'buch',
    info: 'Lernplattform, in der KI-Agenten Inhalte und Tests weitgehend eigenständig erstellen. Eine Demo mit zwei Beispiellektionen läuft im Browser.'},
];

// Symbole am linken Rand. thing = Register-ID aus interactives.js (Blick dorthin), link = Ziel aus site-config.js.
export const SIDE_ITEMS = [
  {id: 'cv', name: 'Lebenslauf', kind: 'ordner', thing: 'cv'},
  {id: 'reading', name: 'Leseliste', kind: 'ordner', thing: 'reading_list'},   // feste Kamera: im Raum nicht überall im Bild
  {id: 'contact', name: 'Kontakt', kind: 'notiz', thing: 'contact'},
  {id: 'simple', name: 'Schlichte Version', kind: 'blatt', link: 'simple'},
  {id: 'projects', name: 'Projekte', kind: 'ordner', window: true},   // Paket K: öffnet das Browserfenster wieder
];

// W10: Das Fenster „Projekte“ ist durch das Browserfenster ersetzt (browser-logic.js: BROWSER_LAYOUT).
const W = 1280, H = 720, BAR = 52;
export const LAYOUT = {
  w: W, h: H, bar: BAR,
  side: SIDE_ITEMS.map((s, i) => ({x: 20, y: 12 + i * 131, w: 136, h: 130, icon: 64})),
  type: {side: 25, clock: 30},
};

export const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

const two = n => String(n).padStart(2, '0');
export const clockText = date => `${two(date.getHours())}:${two(date.getMinutes())}`;
export const minuteKey = date => Math.floor(date.getTime() / 60000);

// Umbruch wie im Dateifenster: bekannte Trennstelle oder an Leerzeichen.
const BREAKS = {Stundenaufzeichnung: ['Stunden-', 'aufzeichnung']};
export function nameLines(name) {
  if (BREAKS[name]) return BREAKS[name];
  return name.length > 12 && name.includes(' ') ? name.split(' ') : [name];
}

export const iconSource = (id, icons) => icons?.[id] ?? null;

// Gemalter Hintergrund: gleichbleibender Zufall (mulberry32) und Bergkämme aus wenigen Sinuswellen plus Zacken.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function ridgeline(seed, {width, base, amp, steps}) {
  const r = rng(seed), waves = [0, 1, 2].map(i => ({f: (1 + i * 1.7 + r()) * Math.PI * 2 / width, p: r() * 6.28, a: 1 / (i + 1.4)}));
  const norm = waves.reduce((s, w) => s + w.a, 0) + 0.25;
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const x = width * i / steps;
    const v = waves.reduce((s, w) => s + w.a * Math.sin(x * w.f + w.p), 0) + (r() - 0.5) * 0.5;
    out.push([x, base - amp * v / norm]);
  }
  return out;
}
