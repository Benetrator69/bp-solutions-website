// Handy-Simulator (W5): reine Logik ohne DOM. Zustände, Gerätegröße, Demo-Auswahl, Datum, Rasternavigation.
import {PROJECTS} from './desktop-logic.js';

// Kurze Namen unter den Symbolen (Stundenaufzeichnung passt nicht unter ein Handy-Symbol).
const SHORT = {stunden: 'Stunden'};
export const PHONE_APPS = PROJECTS.map(p => ({id: p.id, label: SHORT[p.id] ?? p.name, name: p.name}));
export const MINIS = [
  {id: 'wetter', label: 'Wetter', color: '#3A2466', ink: '#FBEBD0', glyph: 'wetter'},
  {id: 'uhr', label: 'Uhr', color: '#2B2623', ink: '#FBEBD0', glyph: 'zeiger'},
  {id: 'notizen', label: 'Notizen', color: '#C9457A', ink: '#FBEBD0', glyph: 'stift'},
];
const APP_IDS = new Set(PHONE_APPS.map(a => a.id)), MINI_IDS = new Set(MINIS.map(m => m.id));

// Startbildschirm: Raster mit 4 Spalten (vier Apps, drei Dummys), darunter das Dock mit zwei Apps.
export const HOME_LAYOUT = [['marie', 'fitwake', 'stunden', 'lernapp'], ['wetter', 'uhr', 'notizen'], ['marie', 'fitwake']];
const ROWS = (() => { let i = 0; return HOME_LAYOUT.map(row => row.map(() => i++)); })();

export const initialPhone = () => ({screen: 'locked', app: null, mini: null});

// Übergänge. back: App/Mini -> Start; Start oder Sperre -> close (Nahansicht schließen).
export function phoneStep(state, action) {
  const same = {state, close: false};
  switch (action.type) {
    case 'unlock': return state.screen === 'locked' ? {state: {screen: 'home', app: null, mini: null}, close: false} : same;
    case 'open':
      if (state.screen !== 'home') return same;
      if (APP_IDS.has(action.id)) return {state: {screen: 'app', app: action.id, mini: null}, close: false};
      if (MINI_IDS.has(action.id)) return {state: {screen: 'mini', app: null, mini: action.id}, close: false};
      return same;
    case 'direct': return APP_IDS.has(action.id) ? {state: {screen: 'app', app: action.id, mini: null}, close: false} : same;
    case 'home': return state.screen === 'locked' ? same : {state: {screen: 'home', app: null, mini: null}, close: false};
    case 'back':
      if (state.screen === 'app' || state.screen === 'mini') return {state: {screen: 'home', app: null, mini: null}, close: false};
      return {state, close: true};
    case 'lock': return {state: initialPhone(), close: false};
    default: return same;
  }
}

// Gerät: Bildschirm 390 × 844 CSS-Pixel, Rahmen 14 px. Die Leiste „Zum Startbildschirm“ liegt auf breiten Fenstern
// unten in der Zeile der Zurück-Leiste, auf schmaleren unter dem Gerät (dann mehr Platz unten nötig).
// Unter 650 px Breite: bildschirmfüllend, kein Rahmen.
export const DEVICE = {screenW: 390, screenH: 844, bezel: 14, w: 418, h: 872, reserveH: 96, narrow: 650, wide: 1000};
export const reserveV = vw => (vw >= DEVICE.wide ? 150 : 210);
export function deviceScale({vw, vh}) {
  if (vw < DEVICE.narrow) return {full: true, scale: 1};
  const scale = Math.min(1, (vw - DEVICE.reserveH) / DEVICE.w, (vh - reserveV(vw)) / DEVICE.h);
  return {full: false, scale: Math.max(0.3, scale)};
}

export function allowedDemoUrl(url, base, origins = []) {
  if (!url) return false;
  try {
    const target = new URL(url, base);
    if (!/^https?:$/.test(target.protocol)) return false;
    return target.origin === new URL(base).origin || origins.includes(target.origin);
  } catch { return false; }
}

// Ist unter der Adresse wirklich eine Demo? Ein Server ohne Demo liefert oft 200 mit der Startseite (Vite, Rückfall-Regeln).
export const ROOM_MARKER = 'id="room"';
export function demoReachable({status, contentType = '', body = ''}) {
  return status === 200 && /text\/html/i.test(contentType) && !body.includes(ROOM_MARKER);
}

export function demoTarget(id, demos, base, origins = []) {
  const entry = demos?.[id];
  if (!entry?.url) return {type: 'placeholder', reason: 'missing'};
  if (!allowedDemoUrl(entry.url, base, origins)) return {type: 'placeholder', reason: 'not_allowed'};
  return {type: 'frame', url: new URL(entry.url, base).href, kind: entry.kind ?? 'demo', ownNotice: entry.ownNotice === true};
}

// Gemeinsamer Hinweis aus dem Einbettungs-Vertrag. Entfällt, wenn die Demo ihren eigenen Hinweis mitbringt (ownNotice in
// site-config.js, Entscheidung vom 22.11.2026) oder ein Mockup ist (FitWake zeigt „Design-Mockup · keine echte App“).
// Argument: Ergebnis von demoTarget ({kind, ownNotice}) oder nur die Art als Text (ältere Aufrufe).
export const demoNote = target => {
  const {kind, ownNotice = false} = typeof target === 'string' ? {kind: target} : (target ?? {});
  return kind === 'demo' && !ownNotice ? 'Demo mit Beispieldaten. Eingaben bleiben nur in diesem Browser und werden nicht übertragen.' : null;
};

const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const germanDate = date => `${DAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}`;

export function homeMove(index, key) {
  const row = ROWS.findIndex(r => r.includes(index));
  if (row < 0) return null;
  const col = ROWS[row].indexOf(index), last = ROWS.at(-1).at(-1);
  const at = (r, c) => ROWS[r][Math.min(c, ROWS[r].length - 1)];
  switch (key) {
    case 'ArrowRight': return ROWS[row][Math.min(col + 1, ROWS[row].length - 1)];
    case 'ArrowLeft': return ROWS[row][Math.max(col - 1, 0)];
    case 'ArrowDown': return row + 1 < ROWS.length ? at(row + 1, col) : index;
    case 'ArrowUp': return row > 0 ? at(row - 1, col) : index;
    case 'Home': return 0;
    case 'End': return last;
    default: return null;
  }
}

// „So ist es draußen“: passend zur Stimmung des Raums (time.js: Morgen, Tag, Abend, Nacht), ohne Messwerte.
const WEATHER = {
  Morgen: {title: 'Klarer Morgen', line: 'Leichter Dunst über dem See, die Gipfel werden hell.'},
  Tag: {title: 'Sonnig', line: 'Blauer Himmel über den Bergen, ruhiges Wasser.'},
  Abend: {title: 'Abendrot', line: 'Die Gipfel leuchten, über dem See wird es kühl.'},
  Nacht: {title: 'Sternenklar', line: 'Still draußen, nur ein paar Lichter am Ufer.'},
};
export const weatherText = label => WEATHER[label] ?? WEATHER.Tag;
