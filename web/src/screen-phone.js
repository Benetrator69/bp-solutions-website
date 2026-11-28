// Handy auf dem Schreibtisch (W5): iPhone-ähnlicher Simulator ohne Apple-Elemente (kein Logo, keine Systemsymbole,
// Schrift Figtree). Raumtextur: Sperrbildschirm mit Uhr und Datum. Nahansicht: Gerät als HTML (Sperre -> Start -> App).
// Apps laufen als iframe mit festen Einbettungsregeln: 390 × 844, kein sandbox,
// erst beim Öffnen laden, beim Schließen entladen; fehlt eine Demo, zeigt das Handy eine Platzhalterseite.
import {PROJECTS, clockText, minuteKey, rng, ridgeline, iconSource} from './desktop-logic.js';
import {PHONE_APPS, MINIS, HOME_LAYOUT, initialPhone, phoneStep, deviceScale, DEVICE, demoTarget, demoNote, germanDate, homeMove, weatherText} from './phone-logic.js';
import {checkDemo, demoFrame, onFrameEscape, unloadFrame, LOAD_MS} from './demo-frame.js';
import {appSummary} from './browser-logic.js';
import {drawAppIcon, iconImage, roundRect} from './icons.js';
import {APP_ICONS, APP_DEMOS, DEMO_ORIGINS, SIMPLE_VERSION_URL} from './site-config.js';
import {roomTime} from './time.js';

const SANS = "'Figtree', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const attrs = (node, map) => { for (const [k, v] of Object.entries(map)) node.setAttribute(k, v); return node; };

// ---------- Gemalter Hintergrund: Abendhimmel über Bergen ----------
export function paintEvening(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.66);
  sky.addColorStop(0, '#1E2440'); sky.addColorStop(0.35, '#3A2466'); sky.addColorStop(0.68, '#C9457A'); sky.addColorStop(1, '#FFB45E');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rng(19);
  for (let i = 0; i < 70; i++) {                                         // ein paar Sterne oben
    const y = r() * h * 0.3;
    g.fillStyle = `rgba(251,235,208,${0.25 + r() * 0.5 * (1 - y / (h * 0.3))})`;
    g.beginPath(); g.arc(r() * w, y, w * (0.002 + r() * 0.003), 0, Math.PI * 2); g.fill();
  }
  const sun = g.createRadialGradient(w * 0.62, h * 0.6, 0, w * 0.62, h * 0.6, w * 0.6);
  sun.addColorStop(0, 'rgba(255,215,150,0.75)'); sun.addColorStop(1, 'rgba(255,215,150,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  const ridge = (seed, base, amp, color) => {
    const pts = ridgeline(seed, {width: w, base, amp, steps: 48});
    g.beginPath(); g.moveTo(0, h); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(w, h); g.closePath(); g.fillStyle = color; g.fill();
    return pts;
  };
  const far = ridge(41, h * 0.6, h * 0.1, '#8C5A8E');
  g.strokeStyle = 'rgba(255,200,150,0.5)'; g.lineWidth = Math.max(1, w * 0.004);       // Abendlicht auf den Graten
  g.beginPath(); far.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  ridge(43, h * 0.67, h * 0.07, '#5A3A6E');
  ridge(47, h * 0.74, h * 0.05, '#3A2466');
  const lake = g.createLinearGradient(0, h * 0.78, 0, h);
  lake.addColorStop(0, '#D9772B'); lake.addColorStop(0.25, '#7A3E6A'); lake.addColorStop(1, '#1E2440');
  g.fillStyle = lake; g.fillRect(0, h * 0.78, w, h * 0.22);
  for (let i = 0; i < 40; i++) {                                         // Spiegelung
    g.fillStyle = `rgba(255,200,140,${0.1 + r() * 0.25})`;
    g.fillRect(w * (0.35 + (r() - 0.5) * 0.6), h * (0.79 + r() * 0.16), w * (0.04 + r() * 0.12), Math.max(1, h * 0.002));
  }
  for (let i = 0; i < 1400; i++) {                                       // Pinselkorn
    const x = r() * w, y = r() * h;
    g.strokeStyle = r() < 0.5 ? `rgba(255,240,220,${r() * 0.05})` : `rgba(20,16,40,${r() * 0.06})`;
    g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 12, y + (r() - 0.5) * 3); g.stroke();
  }
}

// Statusleiste: eigene einfache Zeichen (Balken, Akku). Maße relativ zur Bildbreite.
function drawStatus(g, w, date, ink = '#FBEBD0') {
  const u = w / 390;
  g.fillStyle = ink; g.font = `500 ${15 * u}px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(clockText(date), 30 * u, 24 * u);
  for (let i = 0; i < 4; i++) { roundRect(g, (300 + i * 6) * u, (29 - 3 - i * 2.5) * u, 4 * u, (6 + i * 2.5) * u, 1 * u); g.fill(); }
  g.strokeStyle = ink; g.lineWidth = 1.4 * u; roundRect(g, 332 * u, 18 * u, 24 * u, 12 * u, 3.5 * u); g.stroke();
  roundRect(g, 334.5 * u, 20.5 * u, 15 * u, 7 * u, 2 * u); g.fill();
  roundRect(g, 357.5 * u, 22 * u, 2 * u, 4 * u, 1 * u); g.fill();
}

export function drawLockTexture(g, w, h, date, wallpaper) {
  g.drawImage(wallpaper, 0, 0, w, h);
  const shade = g.createLinearGradient(0, 0, 0, h * 0.45);
  shade.addColorStop(0, 'rgba(20,16,40,0.45)'); shade.addColorStop(1, 'rgba(20,16,40,0)');
  g.fillStyle = shade; g.fillRect(0, 0, w, h);
  drawStatus(g, w, date);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#FBEBD0';
  g.shadowColor = 'rgba(20,16,40,0.5)'; g.shadowBlur = w * 0.02;
  g.font = `500 ${w * 0.066}px ${SANS}`; g.fillText(germanDate(date), w / 2, h * 0.16);
  g.font = `500 ${w * 0.29}px ${SANS}`; g.fillText(clockText(date), w / 2, h * 0.33);
  g.shadowBlur = 0;
  g.font = `400 ${w * 0.04}px ${SANS}`; g.fillStyle = 'rgba(251,235,208,0.85)';
  g.fillText('Nach oben wischen zum Entsperren', w / 2, h * 0.93);
  g.fillStyle = 'rgba(251,235,208,0.9)'; roundRect(g, w * 0.33, h * 0.968, w * 0.34, h * 0.006, h * 0.003); g.fill();
}

// Kleine SVG-Zeichen für die HTML-Statusleiste (eigene Formen).
const STATUS_SVG = '<svg viewBox="0 0 64 14" width="64" height="14" aria-hidden="true"><g fill="currentColor"><rect x="0" y="9" width="4" height="5" rx="1"/><rect x="6" y="6.5" width="4" height="7.5" rx="1"/><rect x="12" y="4" width="4" height="10" rx="1"/><rect x="18" y="1.5" width="4" height="12.5" rx="1"/><rect x="34" y="3.5" width="15" height="7" rx="2"/><rect x="58" y="5" width="2" height="4" rx="1"/></g><rect x="31.7" y="1.2" width="24" height="11.6" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

const NOTE_LINES = ['Pflanzen gießen', 'Kaffee nachkaufen', 'Am Wochenende an den See'];

export function createPhoneScreen({now = () => new Date(), close = () => {}, base = location.href, dev = false} = {}) {
  // Raumtextur (Seitenverhältnis wie das Display, 390 : 844)
  const canvas = document.createElement('canvas'); canvas.width = 540; canvas.height = 1168;
  const g = canvas.getContext('2d');
  const wallpaper = document.createElement('canvas'); wallpaper.width = 540; wallpaper.height = 1168;
  paintEvening(wallpaper.getContext('2d'), 540, 1168);
  const listeners = new Set();
  let shownMinute = null;
  function redraw(date = now()) {
    shownMinute = minuteKey(date);
    drawLockTexture(g, canvas.width, canvas.height, date, wallpaper);
    listeners.forEach(fn => fn());
    if (root) updateClocks(date);
  }
  const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => reduceQuery.matches;

  let root = null, nodes = {}, state = initialPhone(), current = 0, appRun = null, wallUrl = null, lastIcon = null;
  const items = HOME_LAYOUT.flat();
  redraw();
  document.fonts?.load(`500 40px Figtree`).then(() => redraw()).catch(() => {});

  function icon(id) {
    const app = PROJECTS.find(p => p.id === id), mini = MINIS.find(m => m.id === id);
    const src = app && iconSource(id, APP_ICONS);
    if (src) return el('img', {src, alt: '', width: 120, height: 120});
    return iconImage((c, n) => drawAppIcon(c, app ?? mini, n * 0.04, n * 0.03, n * 0.92), 160);
  }

  function build() {
    wallUrl ??= wallpaper.toDataURL('image/jpeg', 0.85);
    root = el('div', {className: 'phone'});
    const screen = el('div', {className: 'ph-screen'});
    const wall = el('img', {className: 'ph-wall', src: wallUrl, alt: ''});
    const status = el('div', {className: 'ph-status'}); status.setAttribute('aria-hidden', 'true');
    const statusTime = el('span', {className: 'ph-status-time'});
    status.append(statusTime, el('span', {className: 'ph-cam'}));
    status.insertAdjacentHTML('beforeend', STATUS_SVG);

    // Sperrbildschirm: ein großer Knopf (Klick, Enter, Leertaste) und Wischen nach oben
    const lockDate = el('p', {className: 'ph-lock-date'}), lockTime = el('p', {className: 'ph-lock-time'});
    const unlock = el('button', {className: 'ph-unlock', type: 'button'}, lockDate, lockTime, el('span', {className: 'ph-lock-hint', textContent: 'Nach oben wischen oder Enter zum Entsperren'}));
    unlock.setAttribute('aria-label', 'Handy entsperren');
    const lock = el('section', {className: 'ph-lock'}, unlock);
    let swipe = null;
    unlock.addEventListener('pointerdown', e => { swipe = {y: e.clientY, dy: 0, id: e.pointerId}; try { unlock.setPointerCapture(e.pointerId); } catch { /* egal */ } });
    unlock.addEventListener('pointermove', e => {
      if (!swipe || e.pointerId !== swipe.id) return;
      swipe.dy = Math.min(0, e.clientY - swipe.y);
      lock.style.transform = `translateY(${swipe.dy / scale}px)`;
    });
    unlock.addEventListener('pointerup', () => { if (swipe && swipe.dy < -8) { swipe.swiped = true; } lock.style.transform = ''; setTimeout(() => { swipe = null; }); });
    unlock.addEventListener('click', () => { dispatch({type: 'unlock'}); });

    // Startbildschirm
    const grid = el('ul', {className: 'ph-grid'}), dock = el('ul', {className: 'ph-dock'});
    grid.setAttribute('aria-label', 'Apps'); dock.setAttribute('aria-label', 'Dock');
    const buttons = items.map((id, i) => {
      const app = PHONE_APPS.find(a => a.id === id), mini = MINIS.find(m => m.id === id);
      const inDock = i >= HOME_LAYOUT[0].length + HOME_LAYOUT[1].length;
      const b = el('button', {className: 'ph-icon', type: 'button', tabIndex: i === 0 ? 0 : -1}, icon(id), el('span', {textContent: (app ?? mini).label}));
      b.setAttribute('aria-label', app ? `${app.name} öffnen${inDock ? ' (Dock)' : ''}` : `${mini.label} anzeigen`);
      b.addEventListener('click', () => { lastIcon = b; current = i; dispatch({type: 'open', id}); });
      b.addEventListener('focus', () => setCurrent(i, false));
      (inDock ? dock : grid).append(el('li', {}, b));
      return b;
    });
    const home = el('section', {className: 'ph-home', hidden: true}, grid, el('div', {className: 'ph-dots'}), dock);
    home.setAttribute('aria-label', 'Startbildschirm');
    home.addEventListener('keydown', e => {
      const next = homeMove(current, e.key);
      if (next === null) return;
      e.preventDefault(); setCurrent(next, true);
    });

    const mini = el('section', {className: 'ph-mini', hidden: true}); attrs(mini, {role: 'dialog', 'aria-modal': 'false'});
    const app = el('section', {className: 'ph-app', hidden: true});
    const homebar = el('button', {className: 'ph-homebar', type: 'button'}); homebar.setAttribute('aria-label', 'Zum Startbildschirm');
    homebar.addEventListener('click', () => dispatch({type: 'home'}));
    screen.append(wall, status, lock, home, mini, app, homebar);

    // Leiste unter dem Gerät bzw. unten auf dem Handy: immer erreichbar, außerhalb des iframes
    const toHome = el('button', {className: 'ph-btn', type: 'button', textContent: 'Zum Startbildschirm'});
    toHome.addEventListener('click', () => dispatch({type: 'home'}));
    const toRoom = el('button', {className: 'ph-btn ph-to-room', type: 'button', textContent: '← Zurück zum Raum'});
    toRoom.addEventListener('click', () => close());
    const note = el('p', {className: 'ph-note', hidden: true});
    // Auf dem Handy (bildschirmfüllend) ersetzt dieser Link die Pille oben rechts, die sonst über der App läge.
    const simple = el('a', {className: 'ph-simple', href: SIMPLE_VERSION_URL, textContent: 'Schlichte Version →'});
    const below = el('div', {className: 'ph-below'}, el('div', {className: 'ph-below-row'}, toHome, toRoom, simple), note);

    const device = el('div', {className: 'ph-device'}, screen);
    const stage = el('div', {className: 'ph-stage'}, device);
    root.append(stage, below);
    nodes = {screen, status, statusTime, lock, unlock, lockDate, lockTime, home, buttons, mini, app, homebar, toHome, toRoom, note, below, device, stage};
    window.addEventListener('resize', layout);
    layout(); updateClocks(now()); render();
    return root;
  }

  let scale = 1;
  function layout() {
    if (!root) return;
    const {full, scale: s} = deviceScale({vw: innerWidth, vh: innerHeight});
    scale = s;
    root.classList.toggle('full', full);
    nodes.device.style.transform = full ? '' : `scale(${s})`;
    nodes.stage.style.width = full ? '' : `${DEVICE.w * s}px`;
    nodes.stage.style.height = full ? '' : `${DEVICE.h * s}px`;
    root.classList.toggle('wide', !full && innerWidth >= DEVICE.wide);
  }

  function updateClocks(date) {
    if (!root) return;
    nodes.statusTime.textContent = clockText(date);
    nodes.lockTime.textContent = clockText(date);
    nodes.lockDate.textContent = germanDate(date);
    const big = nodes.mini.querySelector('.ph-bigclock');
    if (big) big.textContent = clockText(date);
  }

  function setCurrent(i, focus) {
    current = i;
    nodes.buttons.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1; });
    if (focus) nodes.buttons[i].focus();
  }

  // ---------- Zustand und Darstellung ----------
  function dispatch(action) {
    const before = state;
    const {state: next, close: shouldClose} = phoneStep(state, action);
    if (shouldClose) { close(); return true; }
    if (next === before) return false;
    state = next;
    if (before.screen === 'app' && (next.screen !== 'app' || next.app !== before.app)) unloadApp();
    render(before);
    return true;
  }

  function render(before = state) {
    if (!root) return;
    const s = state.screen;
    root.dataset.state = s;
    const leavingLock = before.screen === 'locked' && s !== 'locked';
    if (leavingLock && !reduced()) {
      nodes.home.hidden = s !== 'home';
      nodes.lock.classList.add('leaving');
      setTimeout(() => { nodes.lock.classList.remove('leaving'); nodes.lock.hidden = state.screen !== 'locked'; }, 360);
    } else nodes.lock.hidden = s !== 'locked';
    nodes.home.hidden = !(s === 'home' || s === 'mini');
    nodes.mini.hidden = s !== 'mini';
    nodes.app.hidden = s !== 'app';
    nodes.status.hidden = s === 'app';
    nodes.homebar.hidden = s === 'locked';
    nodes.toHome.hidden = !(s === 'app' || s === 'mini');
    nodes.toRoom.hidden = s === 'app' || s === 'mini';
    if (s !== 'app') { nodes.note.hidden = true; nodes.note.textContent = ''; }
    if (s === 'mini') showMini(state.mini);
    if (s === 'app' && (before.screen !== 'app' || before.app !== state.app)) openApp(state.app);
    focusFor();
  }

  function focusFor() {
    const s = state.screen;
    if (s === 'locked') nodes.unlock.focus({preventScroll: true});
    else if (s === 'home') nodes.buttons[current].focus({preventScroll: true});
    else if (s === 'mini') nodes.mini.querySelector('button')?.focus({preventScroll: true});
    else if (s === 'app') nodes.toHome.focus({preventScroll: true});
  }

  function grow(section) {                                               // Öffnen aus dem Symbol heraus
    if (reduced() || !lastIcon || !section.animate) return;
    const sr = nodes.screen.getBoundingClientRect(), ir = lastIcon.querySelector('img, canvas')?.getBoundingClientRect() ?? lastIcon.getBoundingClientRect();
    if (!sr.width) return;
    section.animate([
      {transformOrigin: '0 0', transform: `translate(${(ir.left - sr.left) / sr.width * 100}%, ${(ir.top - sr.top) / sr.height * 100}%) scale(${ir.width / sr.width}, ${ir.height / sr.height})`, opacity: 0.3, borderRadius: '60px'},
      {transformOrigin: '0 0', transform: 'none', opacity: 1, borderRadius: '0px'},
    ], {duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }

  // ---------- Mini-Ansichten ----------
  function showMini(id) {
    const m = MINIS.find(x => x.id === id), date = now();
    const done = el('button', {className: 'ph-btn', type: 'button', textContent: 'Fertig'});
    done.addEventListener('click', () => dispatch({type: 'home'}));
    const title = el('h3', {id: 'ph-mini-title', textContent: m.label});
    let body;
    if (id === 'wetter') {
      const w = weatherText(roomTime(date).label);
      body = el('div', {className: 'ph-weather'}, icon('wetter'), el('p', {className: 'ph-mini-kicker', textContent: 'So ist es draußen'}), el('p', {className: 'ph-mini-big', textContent: w.title}), el('p', {textContent: w.line}));
    } else if (id === 'uhr') {
      body = el('div', {className: 'ph-clock'}, el('p', {className: 'ph-bigclock', textContent: clockText(date)}), el('p', {textContent: germanDate(date)}), el('p', {className: 'ph-mini-kicker', textContent: 'Ortszeit'}));
    } else {
      body = el('div', {className: 'ph-paper'}, el('ul', {}, ...NOTE_LINES.map(t => el('li', {textContent: t}))));
    }
    const card = el('div', {className: `ph-card ph-card-${id}`}, title, body, done);
    nodes.mini.replaceChildren(card);
    nodes.mini.setAttribute('aria-labelledby', title.id);
    grow(nodes.mini);
  }

  // ---------- Apps ----------
  function unloadApp() {
    if (!appRun) return;
    appRun.abort.abort(); clearTimeout(appRun.timer);
    unloadFrame(nodes.app.querySelector('iframe'));
    nodes.app.replaceChildren(); delete nodes.app.dataset.view;
    appRun = null;
  }
  function placeholder(id, reason) {
    const p = PROJECTS.find(x => x.id === id), lines = appSummary(p);
    const back = el('button', {className: 'ph-btn', type: 'button', textContent: 'Zum Startbildschirm'});
    back.addEventListener('click', () => dispatch({type: 'home'}));
    const head = el('div', {className: 'ph-ph-head'}, icon(id), el('h3', {textContent: p.name}));
    head.style.setProperty('--app', p.color); head.style.setProperty('--ink', p.ink);
    nodes.app.replaceChildren(el('div', {className: 'ph-placeholder'}, head,
      el('div', {className: 'ph-ph-body'}, el('p', {className: 'ph-ph-lead', textContent: 'Diese Demo ist hier noch nicht eingerichtet.'}), el('p', {textContent: lines}), back)));
    nodes.app.dataset.view = 'placeholder';
    if (dev) console.info('phone: Platzhalter', id, reason);
  }
  function loading(id, text = 'Demo wird geladen …') {
    const p = PROJECTS.find(x => x.id === id);
    const box = el('div', {className: 'ph-loading'}, icon(id), el('p', {textContent: text}), el('span', {className: 'ph-spinner'}));
    box.setAttribute('role', 'status'); box.style.setProperty('--app', p.color);
    nodes.app.replaceChildren(box);
    nodes.app.dataset.view = 'loading';
  }
  function failed(id) {
    const retry = el('button', {className: 'ph-btn', type: 'button', textContent: 'Erneut versuchen'});
    retry.addEventListener('click', () => { unloadApp(); openApp(id); });
    const back = el('button', {className: 'ph-btn ph-btn-quiet', type: 'button', textContent: 'Zum Startbildschirm'});
    back.addEventListener('click', () => dispatch({type: 'home'}));
    nodes.app.replaceChildren(el('div', {className: 'ph-placeholder ph-error'}, el('div', {className: 'ph-ph-body'},
      el('p', {className: 'ph-ph-lead', textContent: 'Die Demo antwortet gerade nicht.'}), el('p', {textContent: 'Später noch einmal versuchen.'}), retry, back)));
    nodes.app.dataset.view = 'error';
  }

  async function openApp(id) {
    const target = demoTarget(id, APP_DEMOS, base, DEMO_ORIGINS);
    grow(nodes.app);
    if (target.type === 'placeholder') { placeholder(id, target.reason); return; }
    const run = appRun = {id, abort: new AbortController(), timer: 0};
    loading(id);
    // Vorabprüfung auf derselben Herkunft (ohne Cookies): echte Seite oder nur der Rückfall auf die Startseite?
    const ok = await checkDemo(target.url, {signal: run.abort.signal});
    if (appRun !== run) return;                                            // inzwischen geschlossen oder gewechselt
    if (!ok) { placeholder(id, 'unreachable'); return; }
    const p = PROJECTS.find(x => x.id === id);
    const frame = demoFrame({url: target.url, title: `${p.name}: Demo`, width: '390', height: '844', className: 'ph-frame'});
    run.timer = setTimeout(() => { if (appRun === run) failed(id); }, LOAD_MS);
    frame.addEventListener('load', () => {
      if (appRun !== run || frame.src === 'about:blank') return;
      clearTimeout(run.timer);
      nodes.app.querySelector('.ph-loading')?.remove();
      nodes.app.dataset.view = 'frame';
      const text = demoNote(target);
      nodes.note.hidden = !text; nodes.note.textContent = text ?? '';
      // Esc in der Demo (nur bei gleicher Herkunft möglich): zurück zum Startbildschirm, wenn die Demo Esc nicht selbst nutzt
      onFrameEscape(frame, () => dispatch({type: 'home'}));
    });
    nodes.app.append(frame);
  }

  return {
    id: 'phone', title: 'Handy', kicker: 'AM HANDY', device: true, canvas, build,
    onTexture: fn => listeners.add(fn),
    // Beim Öffnen: mit appId direkt in die App (Sperre übersprungen), sonst Sperrbildschirm.
    enter({appId} = {}) {
      if (appId) dispatch({type: 'direct', id: appId});
      else if (state.screen === 'app' || state.screen === 'mini') dispatch({type: 'home'});
      layout(); render();
    },
    focusFirst: () => focusFor(),
    handleEscape: () => (state.screen === 'app' || state.screen === 'mini' ? dispatch({type: 'back'}) : false),
    onClose() { unloadApp(); state = initialPhone(); current = 0; if (root) render(); },
    tick(date = now()) { if (minuteKey(date) !== shownMinute) redraw(date); },
    redraw,
    get state() { return state; },
  };
}
