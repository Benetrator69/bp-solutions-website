// W10 Rechter Monitor als eigener Browser: jede App in ihrem eigenen Tab. Reine Logik und Maße (1280 × 720 wie
// desktop-logic.js), gemeinsam für Raumtextur und Nahansicht. Demo-Prüfung und Hinweis kommen aus phone-logic.js.
import {PROJECTS, LAYOUT} from './desktop-logic.js';

// Die ersten zwei Sätze eines Projekttexts: auf der Platzhalterseite und als Tooltip am Tab (Handy nutzt dasselbe).
export const appSummary = project => project.info.split(/(?<=\.)\s+/).filter(Boolean).slice(0, 2).join(' ');
// W13: Nur Web-Apps bekommen einen Tab. FitWake ist eine reine iPhone-App und bleibt im Handy-Simulator.
export const BROWSER_APPS = ['marie', 'stunden', 'lernapp'];
// Teil B: Tab „LoFi“ (eigene Beats) vor den Web-Apps, hinter „Beiträge“ (der erste Tab); er ist kein Projekt (PROJECTS und Handy unverändert).
export const BEATS_TAB = {id: 'beats', name: 'LoFi', summary: 'Eigene LoFi-Beats als Schleife.'};
// Teil E: Tab „Beiträge“ (Blog der schlichten Version), auch kein Projekt.
export const POSTS_TAB = {id: 'posts', name: 'Beiträge', summary: 'Alle Beiträge aus dem Blog.'};
export const BROWSER_TABS = [POSTS_TAB, BEATS_TAB, ...PROJECTS.filter(p => BROWSER_APPS.includes(p.id)).map(p => ({id: p.id, name: p.name, summary: appSummary(p)}))];
const IDS = new Set(BROWSER_TABS.map(t => t.id));

// Aktiver Tab und ob das Fenster offen ist, nur im Speicher der Sitzung (kein localStorage). Paket K: startet offen (maximiert).
export const initialBrowser = () => ({active: BROWSER_TABS[0].id, open: false});   // Raum: Desktop-Symbole sichtbar; enter() öffnet das Fenster
export function browserStep(state, action) {
  if (action.type === 'select' && IDS.has(action.id)) return state.active === action.id && state.open ? state : {...state, active: action.id, open: true};
  if (action.type === 'close') return state.open ? {...state, open: false} : state;
  if (action.type === 'open') return state.open ? state : {...state, open: true};
  // „Projekte“ auf dem Desktop: öffnet mit Marie, wenn gerade LoFi aktiv ist, sonst mit dem letzten App-Tab.
  if (action.type === 'projects') { const active = BROWSER_APPS.includes(state.active) ? state.active : BROWSER_APPS[0]; return state.open && active === state.active ? state : {...state, active, open: true}; }
  return state;
}

// Tastatur in der Tab-Leiste (WAI-ARIA Tabs): Pfeile links/rechts im Kreis, Pos1/Ende. Strg+Tab gehört dem echten Browser.
export function tabMove(index, key, count) {
  switch (key) {
    case 'ArrowRight': return (index + 1) % count;
    case 'ArrowLeft': return (index - 1 + count) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return null;
  }
}

// Adresszeile (nur Anzeige): Host und Pfad ohne Schema, ohne abschließenden Schrägstrich und ohne index.html.
export function addressText(id, demos, base) {
  const url = id === POSTS_TAB.id ? '/blog/' : demos?.[id]?.url;
  if (!url) return '';
  try { const u = new URL(url, base); return `${u.host}${u.pathname}`.replace(/\/index\.html?$/i, '').replace(/\/$/, ''); } catch { return ''; }
}

// Breite der Demo im Browserfenster. Der Monitor zeigt die Web-Ansicht: die Seite wird in Desktopbreite (1280 px)
// gerendert, damit die Apps ihr Desktop-Layout (Seitenleiste links) wählen, und mit frameFit in die Fläche skaliert.
// Je App umstellbar über APP_DEMOS[x].browserWidth (Pixel oder 'full' = Fensterbreite ohne Skalierung).
export const DESKTOP_WIDTH = 1280;
export function frameWidth(entry) {
  const w = entry?.browserWidth;
  if (w === 'full') return 'full';
  return Number.isFinite(w) && w >= 320 ? w : DESKTOP_WIDTH;
}
// Skalierung für die Seite: nie größer als 1; die Höhe wird so gewählt, dass die skalierte Seite die Fläche füllt.
// Auf schmalen Bildschirmen (Fläche unter 800 px) wäre die Desktopseite nicht lesbar: dann Handybreite.
export function frameFit(wanted, avail) {
  const width = wanted >= 1000 && avail.w > 0 && avail.w < 800 ? 390 : wanted;
  const scale = avail.w > 0 && avail.w < width ? avail.w / width : 1;
  return {width, height: Math.ceil(avail.h / scale), scale};
}

// Maße im Raster 1280 × 720. Paket K: Fenster maximiert über der ganzen Fläche oberhalb der Leiste (52 px).
const WIN = {x: 0, y: 0, w: LAYOUT.w, h: LAYOUT.h - LAYOUT.bar};
const TAB = {w: 228, h: 62, gap: 10, top: 12, left: 18};
const ADDRESS = {top: 84, h: 54};
export const BROWSER_LAYOUT = {
  window: WIN,
  tabs: BROWSER_TABS.map((t, i) => ({x: WIN.x + TAB.left + i * (TAB.w + TAB.gap), y: WIN.y + TAB.top, w: TAB.w, h: TAB.h})),
  close: {x: WIN.x + WIN.w - 18 - 44, y: WIN.y + TAB.top + 9, w: 44, h: 44},
  address: {x: WIN.x + 18, y: WIN.y + ADDRESS.top, w: WIN.w - 36, h: ADDRESS.h},
  content: {x: WIN.x + 12, y: WIN.y + ADDRESS.top + ADDRESS.h + 12, w: WIN.w - 24, h: WIN.h - ADDRESS.top - ADDRESS.h - 24},
  player: {x: WIN.x + 12, y: WIN.y + ADDRESS.top, w: WIN.w - 24, h: WIN.h - ADDRESS.top - 12},   // Teil B: Player ohne Adresszeile
  type: {tab: 25, address: 24, preview: 44, hint: 24},
};
