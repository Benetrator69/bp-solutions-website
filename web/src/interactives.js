// Anklickbare Dinge (W3): Register und reine Logik. Die Anbindung an Szene und Seite steht in interactives-runtime.js.
//
// Eintrag: {id, name, label, kind}
//   id     Kennung der Aktion; W4 bis W7 hängen mit interactives.on(id, funktion) ein
//   name   Objektname in der Szene (Elternteil mit Präfix interactive_, ohne Blender-Zähler)
//   label  kurzes, neutrales Etikett (bei Eggs bewusst vage)
//   kind   'haupt' Hauptweg mit Dauer-Glimmen, 'egg' nur Hover, 'info' nur Hover (Leseliste)
export const REGISTRY = [
  {id: 'chat', name: 'interactive_monitor_screen_left', label: 'Chat', kind: 'haupt'},
  {id: 'projects', name: 'interactive_monitor_screen_right', label: 'Projekte', kind: 'haupt'},
  {id: 'apps', name: 'interactive_phone_screen', label: 'Apps', kind: 'haupt'},
  {id: 'contact', name: 'interactive_notebook_page', label: 'Kontakt', kind: 'haupt'},
  {id: 'cv', name: 'interactive_cv_book', label: 'Lebenslauf', kind: 'haupt', boost: 2.4},
  {id: 'simple', name: 'interactive_door', label: 'Schlichte Version', kind: 'haupt'},
  {id: 'bull_bear', name: 'interactive_bull_bear', label: 'Hm.', kind: 'egg', aria: 'Bulle und Bär: Kurskarte öffnen'},
  {id: 'football', name: 'interactive_football', label: 'Hoppla', kind: 'egg', aria: 'Fußball: anstoßen'},
  {id: 'climbing_shoes', name: 'interactive_climbing_shoes', label: 'Aha', kind: 'egg', aria: 'Kletterschuhe: Zitat anzeigen'},
  {id: 'gamepad', name: 'interactive_gamepad', label: 'Los?', kind: 'egg', aria: 'Spielecontroller: Pong im Chat spielen'},
  {id: 'globe', name: 'interactive_globe', label: 'Wohin?', kind: 'egg', aria: 'Globus: drehen'},
  {id: 'fairy_lights', name: 'interactive_fairy_lights', label: 'Ooh', kind: 'egg', aria: 'Lichterkette: Farbe wechseln'},
  {id: 'headphones', name: 'interactive_headphones', label: 'Ton?', kind: 'egg', aria: 'Kopfhörer: Musik an oder aus'},
  // W9: LFC-Schal (Elternobjekt kommt mit dem nächsten Blender-Stand; bis dahin überspringt das Register ihn still)
  {id: 'scarf', name: 'interactive_scarf', label: 'Tipp?', kind: 'egg', aria: 'Schal: Tipp fürs nächste Spiel'},
  {id: 'reading_list', name: 'interactive_reading_list', label: 'Leseliste', kind: 'info'},
];

// Blender hängt bei doppelten Namen .001, .002 an.
export const baseName = name => String(name).replace(/\.\d{3}$/, '');

// Von einem getroffenen Knoten (Mesh) nach oben zum nächsten interactive_-Elternteil; Knoten = {name, parent}.
export function nearestInteractive(node) {
  for (let n = node; n; n = n.parent) if (typeof n.name === 'string' && baseName(n.name).startsWith('interactive_')) return {...n, name: baseName(n.name)};
  return null;
}

export function resolveRegistry(registry, names) {
  const have = new Set(names.map(baseName));
  return {present: registry.filter(e => have.has(e.name)), missing: registry.filter(e => !have.has(e.name)).map(e => e.name)};
}

const ORDER = {haupt: 0, info: 1, egg: 2};
export const tabOrder = entries => entries.map((e, i) => [e, i]).sort((a, b) => ORDER[a[0].kind] - ORDER[b[0].kind] || a[1] - b[1]).map(p => p[0]);

// Stärke der Aufhellung (Deckkraft eines additiven Überzugs). Hauptwege atmen sehr langsam (Periode 7 s), Hover hellt jede Art auf.
export const GLOW_BASE = 0.035, GLOW_BREATH = 0.03, GLOW_STILL = 0.05, GLOW_HOVER = 0.17, BREATH_PERIOD = 7;
export function glowLevel({kind, time = 0, hover = false, reduced = false, boost = 1}) {
  let level = 0;   // boost: je Eintrag verstärktes Ruheglimmen (nur Hauptwege), z. B. für das Lebenslauf-Buch im Regal
  if (kind === 'haupt') level = boost * (reduced ? GLOW_STILL : GLOW_BASE + GLOW_BREATH * (0.5 + 0.5 * Math.sin(2 * Math.PI * time / BREATH_PERIOD)));
  return hover ? level + GLOW_HOVER : level;
}

export const shouldRaycast = ({pointerMoved, cameraMoved, hasPointer, locked}) => Boolean((hasPointer || locked) && (pointerMoved || cameraMoved));

export function aimNdc({locked, clientX, clientY, rect}) {
  if (locked) return {x: 0, y: 0};
  return {x: (clientX - rect.left) / rect.width * 2 - 1, y: -((clientY - rect.top) / rect.height * 2 - 1)};
}

// Aktion zu einem Eintrag: eingehängte Funktion oder der Platzhalter („Kommt bald“).
const soon = () => 'soon'; soon.soon = true;
export const handlerFor = (entry, handlers) => handlers[entry.id] ?? soon;

// Etikett neben einen Punkt setzen (Zeiger, Fadenkreuz oder Objektmitte), immer vollständig im Bild.
// avoid (optional, Pixelrechteck {left, top, right, bottom}): Bildschirmfläche eines Monitors. Läge das Etikett darauf,
// rückt es über die Fläche (sonst darunter), damit es den Bildschirminhalt nicht verdeckt (Befund I, 2026-11-24).
export function placeLabel({x, y, w, h, vw, vh, margin = 8, dx = 14, dy = 18, avoid = null}) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
  let left = x + dx, top = y + dy;
  if (left + w > vw - margin) left = x - dx - w;
  if (top + h > vh - margin) top = y - dy - h;
  left = clamp(left, margin, vw - w - margin); top = clamp(top, margin, vh - h - margin);
  if (avoid && left < avoid.right && left + w > avoid.left && top < avoid.bottom && top + h > avoid.top) {
    const gap = 6;
    if (avoid.top - gap - h >= margin) top = avoid.top - gap - h;
    else if (avoid.bottom + gap + h <= vh - margin) top = avoid.bottom + gap;
  }
  return {left, top};
}
