// Rechter Monitor (W4, W10): eigener LoFi-Desktop mit gemaltem Alpen-Hintergrund, Randsymbolen, Leiste mit Uhr und einem
// eigenen Browserfenster, in dem jede App ihren eigenen Tab hat. Kein Nachbau eines bekannten Browsers oder Betriebssystems:
// Tabs als schlichte Pillen auf Nussholz, ein neutrales ×, keine Ampel, keine Markenzeichen.
// Raumtextur und HTML-Nahansicht teilen Maße (desktop-logic.js: LAYOUT, browser-logic.js: BROWSER_LAYOUT) und Zeichenfunktionen.
import {PROJECTS, SIDE_ITEMS, LAYOUT, clockText, minuteKey, nameLines, iconSource, rng, ridgeline} from './desktop-logic.js';
import {BEATS_TAB, POSTS_TAB, BROWSER_TABS, BROWSER_LAYOUT, initialBrowser, browserStep, tabMove, addressText, frameWidth, frameFit} from './browser-logic.js';
import {PHONE_APPS, demoTarget, demoNote} from './phone-logic.js';
import {checkDemo, demoFrame, onFrameEscape, unloadFrame, LOAD_MS} from './demo-frame.js';
import {APP_ICONS, APP_DEMOS, DEMO_ORIGINS, SIMPLE_VERSION_URL, POSTS_ENDPOINT} from './site-config.js';
import {fetchPosts, featureFirst} from './posts-client.js';
import {roundRect, drawAppIcon, drawSideIcon, iconImage} from './icons.js';
import {drawBeats, drawBeatsWave, drawBeatsIcon, createBeatsPanel, wavePoints} from './beats-view.js';

const SERIF = "'Fraunces', Georgia, serif", SANS = "'Figtree', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const C = {cream: '#FBEBD0', paper: '#FBF3E2', ink: '#2B2623', walnut: '#5A3A22', night: '#1E2440', fir: '#23463A', turq: '#2FA6A0', sun: '#F5C542', magenta: '#C9457A', wine: '#6E2233'};

// ---------- Gemalter Hintergrund ----------
function fillRidge(g, points, w, h, fill) {
  g.beginPath(); g.moveTo(0, h);
  for (const [x, y] of points) g.lineTo(x, y);
  g.lineTo(w, h); g.closePath(); g.fillStyle = fill; g.fill();
}
function mountains(g, w, h, {seed, base, amp, color, shade, snow, snowAt}) {
  const ridge = ridgeline(seed, {width: w, base, amp, steps: 72});
  fillRidge(g, ridge, w, h, color);
  g.save(); g.beginPath(); g.moveTo(0, h); for (const [x, y] of ridge) g.lineTo(x, y); g.lineTo(w, h); g.closePath(); g.clip();
  // Schattenseite: weiche Flächen rechts der Gipfel
  const r = rng(seed * 7);
  for (let i = 1; i < ridge.length - 1; i++) {
    const [x, y] = ridge[i];
    if (y < ridge[i - 1][1] && y < ridge[i + 1][1]) {
      g.fillStyle = shade; g.beginPath(); g.moveTo(x, y); g.lineTo(x + amp * (0.6 + r() * 0.5), h); g.lineTo(x + amp * 0.05, h); g.closePath(); g.fill();
    }
  }
  if (snow) {                                                            // Schnee: oberhalb einer gezackten Linie
    const line = ridgeline(seed + 1, {width: w, base: snowAt, amp: amp * 0.35, steps: 90});
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0);
    for (let i = line.length - 1; i >= 0; i--) g.lineTo(line[i][0], line[i][1]);
    g.closePath(); g.fillStyle = snow; g.fill();
  }
  g.restore();
}
function tree(g, x, y, height, color) {
  const w = height * 0.42;
  g.fillStyle = color;
  for (let t = 0; t < 3; t++) {
    const top = y - height + t * height * 0.24, bottom = y - height * 0.18 + t * height * 0.06 - (2 - t) * height * 0.16;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x - w * (0.55 + t * 0.22), bottom); g.lineTo(x + w * (0.55 + t * 0.22), bottom); g.closePath(); g.fill();
  }
  g.fillRect(x - height * 0.03, y - height * 0.2, height * 0.06, height * 0.2);
}
export function paintAlps(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#6FA3CC'); sky.addColorStop(0.55, '#A9CFE2'); sky.addColorStop(1, '#F6D9B0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const sun = g.createRadialGradient(w * 0.8, h * 0.28, 0, w * 0.8, h * 0.28, h * 0.45);
  sun.addColorStop(0, 'rgba(255,236,196,0.75)'); sun.addColorStop(1, 'rgba(255,236,196,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let c = 0; c < 5; c++) {                                          // Wolken aus weichen Kreisen
    const cx = r() * w, cy = h * (0.06 + r() * 0.18), s = h * (0.03 + r() * 0.03);
    g.fillStyle = 'rgba(251,243,226,0.45)';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(cx + (k - 2.5) * s * 0.9, cy + Math.sin(k * 1.7) * s * 0.25, s * (0.9 + r() * 0.5), s * 0.55, 0, 0, Math.PI * 2); g.fill(); }
  }
  mountains(g, w, h, {seed: 11, base: h * 0.40, amp: h * 0.16, color: '#A7B5D3', shade: 'rgba(58,36,102,0.10)', snow: 'rgba(251,243,226,0.92)', snowAt: h * 0.35});
  mountains(g, w, h, {seed: 23, base: h * 0.50, amp: h * 0.12, color: '#6E86A6', shade: 'rgba(30,36,64,0.16)', snow: 'rgba(244,240,232,0.88)', snowAt: h * 0.46});
  mountains(g, w, h, {seed: 37, base: h * 0.60, amp: h * 0.06, color: '#3F6E5A', shade: 'rgba(35,70,58,0.35)'});
  const lake = g.createLinearGradient(0, h * 0.62, 0, h * 0.84);       // türkiser See wie der Achensee-Ausblick
  lake.addColorStop(0, '#5CC4B9'); lake.addColorStop(0.45, '#19B5AA'); lake.addColorStop(1, '#1E9FA0');
  g.fillStyle = lake; g.fillRect(0, h * 0.62, w, h * 0.22);
  for (let i = 0; i < 70; i++) {                                         // Lichtstreifen auf dem Wasser
    const y = h * (0.63 + r() * 0.2), x = r() * w, len = w * (0.02 + r() * 0.06);
    g.fillStyle = `rgba(251,243,226,${0.12 + r() * 0.18})`; g.fillRect(x, y, len, Math.max(1, h * 0.003));
  }
  g.fillStyle = C.fir; g.fillRect(0, h * 0.8, w, h * 0.2);
  for (let i = 0; i < 70; i++) {                                         // Nadelwald am Ufer, hinten kleiner
    const x = r() * w, depth = r(), y = h * (0.8 + depth * 0.2), th = h * (0.08 + depth * 0.14);
    tree(g, x, y + th * 0.15, th, ['#1F4A33', '#23463A', '#2F5A48', '#2B5240'][Math.floor(r() * 4)]);
  }
  for (let i = 0; i < 2600; i++) {                                       // Pinselkorn
    const x = r() * w, y = r() * h, a = r() * 0.05;
    g.strokeStyle = r() < 0.5 ? `rgba(255,248,230,${a})` : `rgba(30,36,64,${a})`;
    g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 4); g.stroke();
  }
}

// ---------- Raumtextur ----------
function pill(g, x, y, w, h) { roundRect(g, x, y, w, h, h / 2); g.fill(); }
// Kurzer Name im Tab (Stundenaufzeichnung passt nicht in eine Pille); voller Name in Adresszeile, Vorschau und Tooltip.
const TAB_LABEL = Object.fromEntries(PHONE_APPS.map(a => [a.id, a.label]));
function fitText(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text; while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}
// Symbol „Beiträge“: Blatt mit Zeilen
function drawPostsIcon(g, x, y, s) {
  g.save();
  roundRect(g, x, y, s, s, s * 0.22); g.fillStyle = C.fir; g.fill();
  roundRect(g, x + s * 0.2, y + s * 0.16, s * 0.6, s * 0.68, s * 0.06); g.fillStyle = C.cream; g.fill();
  g.fillStyle = C.wine; g.fillRect(x + s * 0.28, y + s * 0.26, s * 0.44, s * 0.09);
  g.fillStyle = C.ink;
  for (const [k, w] of [[0, 0.44], [1, 0.44], [2, 0.3]]) g.fillRect(x + s * 0.28, y + s * (0.44 + k * 0.11), s * w, s * 0.045);
  g.restore();
}
export function drawDesktop(g, {date, background, images = {}, active = BROWSER_TABS[0].id, address = '', open = true, beats = null}) {
  const L = LAYOUT, T = L.type, B = BROWSER_LAYOUT, s = g.canvas.width / L.w;
  g.save(); g.scale(s, s);
  g.drawImage(background, 0, 0, L.w, L.h);
  // Randsymbole
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  SIDE_ITEMS.forEach((item, i) => {
    const b = L.side[i];
    drawSideIcon(g, item.kind, b.x + (b.w - b.icon) / 2, b.y, b.icon);
    g.font = `500 ${T.side}px ${SANS}`;
    nameLines(item.name).forEach((line, k) => {
      const tw = g.measureText(line).width, ly = b.y + b.icon + 30 + k * (T.side + 4);
      g.fillStyle = 'rgba(30,36,64,0.72)'; pill(g, b.x + b.w / 2 - tw / 2 - 9, ly - T.side + 2, tw + 18, T.side + 8);
      g.fillStyle = C.cream; g.fillText(line, b.x + b.w / 2, ly);
    });
  });
  // Browserfenster: Nussholz-Kopf mit Tab-Pillen, Papier darunter
  if (open) {
    const W = B.window, isBeats = active === BEATS_TAB.id;
    g.save(); g.shadowColor = 'rgba(30,36,64,0.35)'; g.shadowBlur = 28; g.shadowOffsetY = 10;
    roundRect(g, W.x, W.y, W.w, W.h, 18); g.fillStyle = C.paper; g.fill(); g.restore();
    g.save(); roundRect(g, W.x, W.y, W.w, W.h, 18); g.clip();
    g.fillStyle = C.walnut; g.fillRect(W.x, W.y, W.w, B.address.y - W.y - 6);
    g.restore();
    g.textBaseline = 'middle'; g.textAlign = 'left';
    BROWSER_TABS.forEach((tab, i) => {
      const r = B.tabs[i], on = tab.id === active, p = PROJECTS.find(x => x.id === tab.id);
      g.fillStyle = on ? C.paper : 'rgba(251,235,208,0.16)'; pill(g, r.x, r.y, r.w, r.h);
      if (p) drawAppIcon(g, p, r.x + 12, r.y + 11, r.h - 22, images[p.id]); else (tab.id === POSTS_TAB.id ? drawPostsIcon : drawBeatsIcon)(g, r.x + 12, r.y + 11, r.h - 22);
      g.font = `500 ${B.type.tab}px ${SANS}`; g.fillStyle = on ? C.ink : C.cream;
      g.fillText(fitText(g, TAB_LABEL[tab.id] ?? tab.name, r.w - r.h - 18), r.x + r.h + 4, r.y + r.h / 2 + 1);
    });
    const xb = B.close;                                                     // neutrales Schließen-Zeichen
    g.strokeStyle = C.cream; g.lineWidth = 3; roundRect(g, xb.x, xb.y, xb.w, xb.h, 10); g.stroke();
    g.lineCap = 'round'; g.beginPath(); g.moveTo(xb.x + 15, xb.y + 15); g.lineTo(xb.x + 29, xb.y + 29); g.moveTo(xb.x + 29, xb.y + 15); g.lineTo(xb.x + 15, xb.y + 29); g.stroke();
    if (isBeats) drawBeats(g, B.player, beats ?? {state: {track: 1, playing: false, error: false}});
    else if (active === POSTS_TAB.id) {
      const R = B.content, A = B.address, size = 190;
      g.fillStyle = '#EFE2C8'; pill(g, A.x, A.y + 4, A.w, A.h - 8);
      g.font = `400 ${B.type.address}px ${SANS}`; g.fillStyle = '#5A4A3B'; g.fillText(fitText(g, address, A.w - 40), A.x + 22, A.y + A.h / 2 + 1);
      g.textAlign = 'center';
      g.fillStyle = '#F4E9D3'; roundRect(g, R.x, R.y, R.w, R.h, 12); g.fill();
      drawPostsIcon(g, R.x + (R.w - size) / 2, R.y + 54, size);
      g.fillStyle = C.ink; g.font = `400 ${B.type.preview}px ${SERIF}`; g.fillText(POSTS_TAB.name, R.x + R.w / 2, R.y + 54 + size + 52);
      g.fillStyle = '#6B5A4B'; g.font = `400 ${B.type.hint}px ${SANS}`; g.fillText('Zum Lesen den Monitor anklicken', R.x + R.w / 2, R.y + 54 + size + 104);
    } else {
      // Adresszeile mit zwei Knöpfen
      const A = B.address, btnW = [150, 300], gap = 12, aw = A.w - btnW[0] - btnW[1] - 2 * gap;
      g.fillStyle = '#EFE2C8'; pill(g, A.x, A.y + 4, aw, A.h - 8);
      g.font = `400 ${B.type.address}px ${SANS}`; g.fillStyle = '#5A4A3B';
      g.fillText(fitText(g, address, aw - 40), A.x + 22, A.y + A.h / 2 + 1);
      g.textAlign = 'center'; g.font = `500 ${B.type.address - 2}px ${SANS}`;
      let bx = A.x + aw + gap;
      ['Neu laden', 'Auf dem Handy ansehen'].forEach((label, k) => {
        g.strokeStyle = C.walnut; g.lineWidth = 2; roundRect(g, bx, A.y + 4, btnW[k], A.h - 8, (A.h - 8) / 2); g.stroke();
        g.fillStyle = C.walnut; g.fillText(label, bx + btnW[k] / 2, A.y + A.h / 2 + 1); bx += btnW[k] + gap;
      });
      // Ruhige Vorschau des aktiven Tabs (ein echtes iframe lässt sich nicht in die Textur zeichnen)
      const R = B.content, size = 190, project = PROJECTS.find(p => p.id === active) ?? PROJECTS[0];
      g.fillStyle = '#F4E9D3'; roundRect(g, R.x, R.y, R.w, R.h, 12); g.fill();
      drawAppIcon(g, project, R.x + (R.w - size) / 2, R.y + 54, size, images[project.id]);
      g.fillStyle = C.ink; g.font = `400 ${B.type.preview}px ${SERIF}`; g.fillText(project.name, R.x + R.w / 2, R.y + 54 + size + 52);
      g.fillStyle = '#6B5A4B'; g.font = `400 ${B.type.hint}px ${SANS}`; g.fillText('Zum Ausprobieren den Monitor anklicken', R.x + R.w / 2, R.y + 54 + size + 104);
    }
  }
  // Leiste mit Uhr und drei dekorativen Punkten
  g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(30,36,64,0.9)'; g.fillRect(0, L.h - L.bar, L.w, L.bar);
  [C.sun, C.turq, C.magenta].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34 + i * 30, L.h - L.bar / 2, 8, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = C.cream; g.font = `500 ${T.clock}px ${SANS}`; g.textAlign = 'right';
  g.fillText(clockText(date), L.w - 32, L.h - L.bar / 2 + T.clock * 0.36);
  g.restore();
}

// ---------- Nahansicht ----------
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const attrs = (node, values) => { for (const [k, v] of Object.entries(values)) node.setAttribute(k, v); return node; };
const pct = (v, total) => `${(v / total * 100).toFixed(3)}%`;
function placeBox(node, b) { Object.assign(node.style, {left: pct(b.x, LAYOUT.w), top: pct(b.y, LAYOUT.h), width: pct(b.w, LAYOUT.w), height: pct(b.h, LAYOUT.h)}); }
export function createDesktopScreen({now = () => new Date(), openApp = () => {}, focusThing = () => {}, close = () => {}, base = location.href, dev = false, beats = null, small = false, onMusic = () => {}} = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
  const g = canvas.getContext('2d');
  const background = document.createElement('canvas'); background.width = 1280; background.height = 720;
  paintAlps(background.getContext('2d'), 1280, 720);
  const images = {}, listeners = new Set();
  let state = initialBrowser(), shownMinute = null, timeNode = null;
  function redraw(date = now()) {
    shownMinute = minuteKey(date);
    drawDesktop(g, {date, background, images, active: state.active, open: state.open, address: addressText(state.active, APP_DEMOS, base), beats: beats && {state: beats.state}});
    if (timeNode) { timeNode.textContent = clockText(date); timeNode.dateTime = date.toISOString(); }
    listeners.forEach(fn => fn());
  }
  redraw();
  // Teil B: Welle auf der Raumtextur nur im Wellenbereich neu zeichnen, höchstens 10× pro s, nur wenn sie zu sehen ist.
  const waveBuf = new Float32Array(2048);
  setInterval(() => {
    if (small || matchMedia('(prefers-reduced-motion: reduce)').matches || !beats?.state.playing || !state.open || state.active !== BEATS_TAB.id) return;
    if (!beats.wave(waveBuf)) return;
    const s = g.canvas.width / LAYOUT.w; g.save(); g.scale(s, s); drawBeatsWave(g, BROWSER_LAYOUT.player, wavePoints(waveBuf)); g.restore();
    listeners.forEach(fn => fn());
  }, 100);
  beats?.subscribe(() => redraw());
  Promise.all(['400 40px Fraunces', '500 30px Figtree', '400 24px Figtree'].map(f => document.fonts?.load(f))).then(() => redraw()).catch(() => {});
  for (const p of PROJECTS) {                                             // echte Icon-Dateien, sobald in site-config.js eingetragen
    const src = iconSource(p.id, APP_ICONS);
    if (!src) continue;
    const img = new Image(); img.onload = () => { images[p.id] = img; redraw(); }; img.src = src;
  }
  const appIcon = (p, size = 96) => {
    const src = iconSource(p.id, APP_ICONS);
    return src ? el('img', {src, alt: '', width: size, height: size}) : iconImage((c, n) => drawAppIcon(c, p, n * 0.04, n * 0.04, n * 0.92), size);
  };

  let reloadButton = null, phoneButton = null;
  let root = null, win = null, addressbar = null, projectsButton = null, tabs = [], panel = null, address = null, note = null, run = null, open = false;
  function build() {
    root = el('div', {className: 'lofi'});
    const bg = el('img', {className: 'lofi-bg', src: background.toDataURL('image/jpeg', 0.86), alt: ''});
    // Randsymbole
    const side = el('ul', {className: 'lofi-side'}); side.setAttribute('aria-label', 'Auf dem Schreibtisch');
    SIDE_ITEMS.forEach((item, i) => {
      const icon = iconImage((c, n) => drawSideIcon(c, item.kind, 0, 0, n), 128);
      const name = el('span', {className: 'lofi-label'}, ...nameLines(item.name).flatMap((t, k) => k ? [el('br'), t] : [t]));
      const node = item.link
        ? el('a', {className: 'lofi-sym', href: SIMPLE_VERSION_URL}, icon, name)
        : el('button', {className: 'lofi-sym', type: 'button'}, icon, name);
      if (item.thing) node.addEventListener('click', () => focusThing(item.thing));
      if (item.window) { projectsButton = node; node.addEventListener('click', () => step({type: 'projects'})); }
      const li = el('li', {}, node); placeBox(li, LAYOUT.side[i]); side.append(li);
    });
    // Browserfenster: Tab-Leiste (WAI-ARIA Tabs, manuelle Aktivierung: Pfeile bewegen den Fokus, Enter/Leertaste/Klick wählt)
    const list = attrs(el('div', {className: 'lofi-tabs'}), {role: 'tablist', 'aria-label': 'Apps'});
    tabs = BROWSER_TABS.map(tab => {
      const p = PROJECTS.find(x => x.id === tab.id);
      const b = attrs(el('button', {className: 'lofi-tab', type: 'button', id: `lofi-tab-${tab.id}`, title: `${tab.name}: ${tab.summary}`}, p ? appIcon(p, 64) : iconImage((c, n) => (tab.id === POSTS_TAB.id ? drawPostsIcon : drawBeatsIcon)(c, 0, 0, n), 64), el('span', {textContent: TAB_LABEL[tab.id] ?? tab.name})),
        {role: 'tab', 'aria-controls': 'lofi-panel', 'aria-label': tab.name});
      b.style.setProperty('--app', p?.color ?? '#000');
      b.addEventListener('click', () => select(tab.id));
      list.append(b);
      return b;
    });
    list.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;                    // Strg+Tab gehört dem echten Browser
      const i = tabs.indexOf(document.activeElement), next = tabMove(Math.max(0, i), e.key, tabs.length);
      if (next === null) return;
      e.preventDefault(); tabs.forEach((t, k) => { t.tabIndex = k === next ? 0 : -1; }); tabs[next].focus();
    });
    const x = attrs(el('button', {className: 'lofi-x', type: 'button', textContent: '×'}), {'aria-label': 'Browserfenster schließen'});
    x.addEventListener('click', () => (matchMedia('(max-width: 650px)').matches ? close() : step({type: 'close'})));   // Handy: keine Desktopsymbole
    address = attrs(el('output', {className: 'lofi-address'}), {'aria-label': 'Adresse'});
    const reload = reloadButton = el('button', {className: 'lofi-btn', type: 'button', textContent: 'Neu laden'});
    reload.addEventListener('click', () => load(state.active));
    const toPhone = phoneButton = el('button', {className: 'lofi-btn primary', type: 'button', textContent: 'Auf dem Handy ansehen'});
    toPhone.addEventListener('click', () => openApp(state.active));
    panel = attrs(el('div', {className: 'lofi-panel', id: 'lofi-panel'}), {role: 'tabpanel', tabindex: '-1'});
    note = el('p', {className: 'lofi-note', hidden: true});
    addressbar = el('div', {className: 'lofi-addressbar'}, address, reload, toPhone);
    win = el('section', {className: 'lofi-browser'},
      el('div', {className: 'lofi-tabbar'}, list, x),
      addressbar,
      panel, note);
    win.setAttribute('aria-label', 'Browser mit den Apps');
    placeBox(win, BROWSER_LAYOUT.window);
    // Leiste
    timeNode = el('time', {className: 'lofi-clock'});
    const dots = el('span', {className: 'lofi-dots'}, el('i'), el('i'), el('i')); dots.setAttribute('aria-hidden', 'true');
    const bar = el('div', {className: 'lofi-task'}, dots, timeNode);
    root.append(bg, side, win, bar);
    show();
    redraw();
    return root;
  }

  // Tab-Zustand in die Seite übertragen (ohne zu laden)
  function show() {
    if (!root) return;
    win.hidden = !state.open;
    addressbar.hidden = state.active === BEATS_TAB.id;
    reloadButton.hidden = phoneButton.hidden = state.active === POSTS_TAB.id;
    tabs.forEach((t, k) => {
      const on = BROWSER_TABS[k].id === state.active;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; t.classList.toggle('active', on);
    });
    address.value = addressText(state.active, APP_DEMOS, base) || 'keine Adresse';
    panel.setAttribute('aria-labelledby', `lofi-tab-${state.active}`);
  }
  // Paket K: Fenster öffnen/schließen. Geschlossen: Demo entladen, Fokus auf „Projekte“. Geöffnet: aktiven Tab laden.
  function step(action) {
    const next = browserStep(state, action);
    if (next === state) return;
    const opened = next.open && !state.open, changed = next.active !== state.active;
    state = next; show(); redraw();
    if (!state.open) { unload(); panel.replaceChildren(); setNote(null); projectsButton?.focus(); return; }
    if ((opened || changed) && open) load(state.active);   // Panel folgt dem Zustand, auch bei „Projekte“ mit LoFi im offenen Fenster
    if (opened) tabs.find(t => t.tabIndex === 0)?.focus();
  }
  function select(id) {
    const next = browserStep(state, {type: 'select', id});
    if (next === state) { tabs.find(t => t.id === `lofi-tab-${id}`)?.focus(); return; }
    state = next; show(); redraw();                                        // Raumtextur nur bei Tab-Wechsel neu
    if (open) load(id);
    tabs.find(t => t.id === `lofi-tab-${id}`)?.focus();
  }

  // Inhalt eines Tabs. Nur der aktive Tab hat ein iframe; beim Wechsel wird das vorige entladen (siehe Bericht W10).
  function unload() {
    if (!run) return;
    run.abort.abort(); clearTimeout(run.timer); run.stop?.(); unloadFrame(panel?.querySelector('iframe')); run = null;
  }
  function setNote(text) { note.hidden = !text; note.textContent = text ?? ''; }
  function placeholder(id, reason) {
    const p = PROJECTS.find(x => x.id === id), tab = BROWSER_TABS.find(t => t.id === id);
    const head = el('div', {className: 'lofi-ph-head'}, appIcon(p, 96), el('h3', {textContent: p.name}));
    head.style.setProperty('--app', p.color); head.style.setProperty('--ink', p.ink);
    panel.replaceChildren(el('div', {className: 'lofi-ph'}, head, el('div', {className: 'lofi-ph-body'},
      el('p', {className: 'lofi-ph-lead', textContent: 'Diese Demo ist hier noch nicht eingerichtet.'}), el('p', {textContent: tab.summary}))));
    panel.dataset.view = 'placeholder'; setNote(null);
    if (dev) console.info('browser: Platzhalter', id, reason);
  }
  function loading(id) {
    const p = PROJECTS.find(x => x.id === id);
    panel.replaceChildren(attrs(el('div', {className: 'lofi-loading'}, appIcon(p, 96), el('p', {textContent: 'Demo wird geladen …'})), {role: 'status'}));
    panel.dataset.view = 'loading'; setNote(null);
  }
  function failed(id) {
    const retry = el('button', {className: 'lofi-btn primary', type: 'button', textContent: 'Erneut versuchen'});
    retry.addEventListener('click', () => load(id));
    panel.replaceChildren(el('div', {className: 'lofi-ph lofi-error'}, el('div', {className: 'lofi-ph-body'},
      el('p', {className: 'lofi-ph-lead', textContent: 'Die Demo antwortet gerade nicht.'}), el('p', {textContent: 'Später noch einmal versuchen.'}), retry)));
    panel.dataset.view = 'error';
  }
  // Teil E: Liste der Blog-Einträge. Texte nur als textContent; Adressen sind in posts-client.js auf http(s) geprüft.
  async function loadPosts() {
    const mine = run = {id: POSTS_TAB.id, abort: new AbortController(), timer: 0};
    const status = line => el('p', {className: 'lofi-ph-lead', textContent: line});
    const box = (...children) => el('div', {className: 'lofi-posts'}, ...children);
    const link = (href, props, ...children) => el('a', {href, target: '_blank', rel: 'noopener noreferrer', ...props}, ...children);
    panel.replaceChildren(attrs(box(status('Beiträge werden geladen …')), {role: 'status'})); panel.dataset.view = 'posts'; setNote(null);
    const result = await fetchPosts({endpoint: POSTS_ENDPOINT, base, signal: mine.abort.signal});
    if (run !== mine) return;
    if (!result.ok) {
      const retry = el('button', {className: 'lofi-btn primary', type: 'button', textContent: 'Erneut versuchen'});
      retry.addEventListener('click', () => load(POSTS_TAB.id));
      panel.replaceChildren(box(status('Die Beiträge laden gerade nicht.'), retry, link(new URL('/blog/', base).href, {textContent: 'Zum Blog →'})));
      return;
    }
    if (!result.items.length) { panel.replaceChildren(box(status('Noch keine Beiträge.'))); return; }
    const entry = i => el('li', {}, link(i.url, i.selected ? {className: 'selected', 'aria-current': 'true'} : {},
      el('strong', {textContent: i.title}),
      el('small', {textContent: [i.date, i.source].filter(Boolean).join(' · ')}),
      ...(i.preview ? [el('span', {textContent: i.preview})] : [])));
    panel.replaceChildren(box(el('ul', {}, ...featureFirst(result.items).map(entry))));
  }

  async function load(id) {
    if (!panel) return;
    if (id === BEATS_TAB.id) {   // Teil B: Player statt Demo; die Musik läuft unabhängig vom Panel weiter
      unload(); setNote(null);
      const view = createBeatsPanel(beats, {reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, onPlay: onMusic});
      panel.replaceChildren(view.node); panel.dataset.view = 'beats';
      run = {id, abort: new AbortController(), timer: 0, stop: view.stop};
      return;
    }
    unload();
    if (id === POSTS_TAB.id) { loadPosts(); return; }
    const target = demoTarget(id, APP_DEMOS, base, DEMO_ORIGINS);
    if (target.type === 'placeholder') { placeholder(id, target.reason); return; }
    const mine = run = {id, abort: new AbortController(), timer: 0};
    loading(id);
    const ok = await checkDemo(target.url, {signal: mine.abort.signal});
    if (run !== mine) return;                                              // inzwischen gewechselt oder geschlossen
    if (!ok) { placeholder(id, 'unreachable'); return; }
    const p = PROJECTS.find(x => x.id === id), width = frameWidth(APP_DEMOS[id]);
    const frame = demoFrame({url: target.url, title: `${p.name}: Demo`, className: 'lofi-frame'});
    const stage = el('div', {className: `lofi-stage${width === 'full' ? ' full' : ''}`}, frame);
    // Desktopbreite rendern (Web-Layout der App) und in die Fläche skalieren; Klicks und Scrollen laufen im iframe normal weiter.
    const fit = () => {
      if (width === 'full') return;
      if (!stage.clientWidth || !stage.clientHeight) return;   // noch nicht angelegt: CSS-Vorgabe gilt
      const {width: w, height: h, scale} = frameFit(width, {w: stage.clientWidth, h: stage.clientHeight});
      Object.assign(frame.style, {width: `${w}px`, height: `${h}px`, transform: scale < 1 ? `scale(${scale})` : '', transformOrigin: '0 0'});
      stage.style.justifyContent = scale < 1 ? 'flex-start' : '';
    };
    if (width !== 'full' && typeof ResizeObserver === 'function') { const ro = new ResizeObserver(fit); ro.observe(stage); mine.stop = () => ro.disconnect(); }
    mine.timer = setTimeout(() => { if (run === mine) failed(id); }, LOAD_MS);
    frame.addEventListener('load', () => {
      if (run !== mine || frame.src === 'about:blank') return;
      clearTimeout(mine.timer);
      panel.querySelector('.lofi-loading')?.remove();
      panel.dataset.view = 'frame';
      setNote(demoNote(target));                                      // Mockup trägt seinen Hinweis selbst
      onFrameEscape(frame, () => tabs.find(t => t.tabIndex === 0)?.focus());   // Esc in der Demo: erst zurück zur Tab-Leiste
    });
    panel.append(stage); fit();
  }

  return {
    id: 'projects', title: 'Projekte', kicker: 'AM MONITOR', canvas, build,
    onTexture: fn => listeners.add(fn),
    enter() { open = true; state = browserStep(state, {type: 'open'}); show(); redraw(); load(state.active); },
    focusFirst: () => (state.open ? tabs.find(t => t.tabIndex === 0) : projectsButton)?.focus({preventScroll: true}),
    handleEscape: () => false,
    onClose: () => { open = false; unload(); panel?.replaceChildren(); },
    // Uhr: nur neu zeichnen, wenn sich die Minute geändert hat.
    tick(date = now()) { if (minuteKey(date) !== shownMinute) redraw(date); },
    get active() { return state.active; },
  };
}
