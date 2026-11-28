// W7: Die sieben Eggs. Jedes hängt über das Register (interactives.on) seine Aktion ein; Logik steht in den Modulen daneben.
import * as THREE from 'three';
import {createEggCard} from './egg-card.js';
import {BULL_BEAR, SKETCH_CAPTION, sketchSeries, sketchPath} from './bull-bear.js';
import {ballArc, BALL_DURATION} from './football.js';
import {globeAngle, GLOBE_SECONDS, LABEL_TEXT, LABEL_SECONDS} from './globe.js';
import {MODES, nextMode, bulbColor, modeName} from './fairy-lights.js';
import {createPongMode} from './pong-view.js';
import {createDiscoView} from './disco-view.js';
import {parseTipsResponse, scarfView, loadingView, visitorZone} from './scarf-tip.js';
import {fetchTips} from './scarf-client.js';
import {LFC_TIP_ENDPOINT, LFC_TIP_ORIGINS} from '../site-config.js';

export const EGG_IDS = ['bull_bear', 'football', 'climbing_shoes', 'gamepad', 'globe', 'fairy_lights', 'headphones', 'scarf'];

const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const svg = (tag, attrs = {}) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

export function installEggs({model, screens, interactives}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const card = createEggCard();
  const at = d => (d.via === 'pointer' ? {x: d.x, y: d.y} : interactives.screenPoint(d.entry.id));
  const animations = new Set();   // Funktionen (dt) => true, solange sie laufen

  // 1. Bulle und Bär: Skizze und ein Satz
  interactives.on('bull_bear', d => {
    const chart = svg('svg', {viewBox: '0 0 200 80', width: '200', height: '80', role: 'img', 'aria-label': 'Skizze einer Kurve mit erfundenen Werten'});
    chart.append(svg('path', {d: sketchPath(sketchSeries(7, 40), 200, 80, 6), fill: 'none', stroke: '#1E2440', 'stroke-width': '2.2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}));
    // W9: Knopf schließt die Karte und öffnet das Notizbuch-Kontaktformular (Handler 'contact' im Register)
    const write = el('button', {type: 'button', className: 'egg-action', textContent: BULL_BEAR.button});
    write.addEventListener('click', () => { card.hide({restore: false}); interactives.run('contact'); });
    card.show({label: 'Bulle und Bär', at: at(d), focus: d.via === 'keyboard', node: el('div', {className: 'egg-paper'},
      el('h2', {className: 'egg-head', textContent: BULL_BEAR.heading}), chart,
      el('p', {className: 'egg-text', textContent: BULL_BEAR.text}), el('p', {className: 'egg-caption', textContent: SKETCH_CAPTION}), write)});
  });

  // 3. Kletterschuhe: Zitat in Handschrift
  interactives.on('climbing_shoes', d => card.show({label: 'Kletterschuhe', at: at(d), focus: d.via === 'keyboard', node: el('div', {className: 'egg-paper'}, el('p', {className: 'egg-quote', textContent: 'Apparently, I like climbing.'}))}));

  // 2. Fußball: kleiner Sprung und zurück an den Platz
  const ball = interactives.object('football');
  if (ball) {
    const base = {x: ball.position.x, y: ball.position.y, z: ball.position.z, rz: ball.rotation.z};
    interactives.on('football', () => {
      if (reduce.matches) { interactives.pulse('football', 700); return; }
      if (ball.userData.hopping) return; ball.userData.hopping = true;
      let t = 0;
      animations.add(dt => {
        t += dt / BALL_DURATION; const a = ballArc(Math.min(t, 1));
        ball.position.set(base.x + a.dx, base.y + a.y, base.z + a.dz); ball.rotation.z = base.rz + a.spin;
        if (t >= 1) { ball.position.set(base.x, base.y, base.z); ball.rotation.z = base.rz; ball.userData.hopping = false; return false; }
        return true;
      });
    });
  }

  // 5. Globus: Kugel samt Landmassen drehen sich um die Mittelachse
  const globe = interactives.object('globe');
  if (globe) {
    const ballMesh = globe.getObjectByName('bw_globe_ball');
    const pivot = new THREE.Group(); pivot.name = 'globe_pivot';
    if (ballMesh) {
      pivot.position.copy(ballMesh.position); globe.add(pivot); pivot.updateMatrixWorld(true);
      for (const child of globe.children.filter(c => /^bw_globe_(ball|land)/.test(c.name))) pivot.attach(child);
    }
    interactives.on('globe', d => {
      const tag = el('p', {className: 'egg-tag'}, el('span', {className: 'egg-dot'}), LABEL_TEXT);
      const showTag = () => { const p = interactives.screenPoint('globe'); card.show({label: LABEL_TEXT, at: {x: p.x - 30, y: p.y + 28}, variant: 'tag', seconds: LABEL_SECONDS, node: tag}); };
      if (reduce.matches || !ballMesh) { showTag(); return; }
      if (pivot.userData.spinning) return; pivot.userData.spinning = true;
      let t = 0;
      animations.add(dt => {
        t += dt / GLOBE_SECONDS; pivot.rotation.y = globeAngle(Math.min(t, 1));
        if (t >= 1) { pivot.rotation.y = 0; pivot.userData.spinning = false; showTag(); return false; }
        return true;
      });
    });
  }

  // 6. Lichterkette: Farbe der Birnen reihum; Stufe 0 = ursprünglicher Zustand
  const lights = interactives.object('fairy_lights');
  if (lights) {
    const bulbs = []; lights.traverse(o => { if (o.isMesh && /^bulb/.test(o.name)) bulbs.push(o); });
    const own = bulbs.map(mesh => {
      const orig = mesh.material, m = orig.clone(); m.onBeforeCompile = orig.onBeforeCompile; m.customProgramCacheKey = orig.customProgramCacheKey;
      mesh.material = m;
      return {mesh, orig, m, emissive: m.emissive?.clone(), color: m.color?.clone(), intensity: m.emissiveIntensity};
    });
    let mode = 0;
    const paint = () => own.forEach((b, i) => {
      if (mode === 0) { b.emissive && b.m.emissive.copy(b.emissive); b.color && b.m.color.copy(b.color); if (b.intensity !== undefined) b.m.emissiveIntensity = b.intensity; return; }
      const hex = bulbColor(MODES[mode].id, i);
      // Farbige Stufen mit geringerer Leuchtstärke: bei 2,5 fach würde die Tonwertabbildung jede Farbe zu Weiß ausbleichen.
      if (b.m.emissive) { b.m.emissive.set(hex); b.m.emissiveIntensity = 1.1; }
      b.m.color.set(hex);
    });
    interactives.on('fairy_lights', d => { mode = nextMode(mode); paint(); announce(`Lichterkette: ${modeName(mode)}`); interactives.lightsMode = mode; });
    interactives.lightsReset = () => { mode = 0; paint(); };
    interactives.bulbCount = bulbs.length;
  }

  // 4. Gamepad: Pong im linken Monitor (Modus „game“ des Chats)
  screens.chat.registerMode('game', ctx => createPongMode(ctx));
  interactives.on('gamepad', () => { screens.open(0); screens.chat.setMode('game'); });

  // 7. Kopfhörer: Diskomodus
  const disco = createDiscoView({isDialogOpen: () => screens.isOpen(), reduced: () => reduce.matches});
  interactives.on('headphones', () => disco.toggle());

  // 8. LFC-Schal (W9, W11): nächstes Liverpool-Spiel groß, darunter aufklappbar alle kommenden Spiele. Daten vom eigenen
  // Vermittler (api/public/tips/), der die Tipps-API serverseitig fragt und 300 s cacht. Im DEV-Bau zeigt ?tipp=demo
  // klar gekennzeichnete Beispielwerte (scarf-demo.js wird im Produktionsbau nicht mitgeliefert).
  let tipCache = null;   // {at, result}: der Vermittler cacht ohnehin, das hier spart nur Wiederholungen im selben Besuch
  async function loadTips() {
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('tipp') === 'demo') {
      const {demoResponse, DEMO_NOTE} = await import('./scarf-demo.js');
      return {...parseTipsResponse(demoResponse()), demo: DEMO_NOTE};
    }
    if (tipCache && performance.now() - tipCache.at < 60e3) return tipCache.result;
    const result = await fetchTips({endpoint: LFC_TIP_ENDPOINT, origins: LFC_TIP_ORIGINS, base: location.href});
    if (result.ok) tipCache = {at: performance.now(), result};
    return result;
  }
  const probBars = probs => {
    const list = el('ul', {className: 'egg-probs'});
    list.setAttribute('aria-label', 'Wahrscheinlichkeiten');
    for (const p of probs) { const bar = el('i'); bar.style.width = `${p.value}%`; list.append(el('li', {}, el('span', {textContent: `${p.label} ${p.value} %`}), el('b', {}, bar))); }
    return list;
  };
  const cell = (label, text) => { const td = el('td', {className: 'num', textContent: text}); td.dataset.label = label; return td; };
  function allGames(view) {
    const head = el('tr', {}, ...['Spiel', 'Anpfiff', 'Heim', 'Remis', 'Gast', 'Tipp'].map(t => { const th = el('th', {textContent: t}); th.scope = 'col'; return th; }));
    const body = el('tbody', {}, ...view.rows.map(r => el('tr', {className: r.lfc ? 'lfc' : ''},
      el('td', {className: 'game', textContent: r.match}), el('td', {className: 'when', textContent: r.whenShort, title: r.when}),
      ...r.probs.map(p => cell(p.label, `${p.value} %`)), cell('Tipp', r.pick))));
    const table = el('table', {className: 'egg-games'}, el('caption', {className: 'sr-only', textContent: `Alle kommenden Spiele, Anpfiff in ${view.zone}`}), el('thead', {}, head), body);
    return el('details', {className: 'egg-all'}, el('summary', {textContent: `Alle kommenden Spiele (${view.rows.length})`}),
      el('div', {className: 'egg-table-wrap'}, table), el('p', {className: 'egg-caption', textContent: `Anpfiff in ${view.zone}. Tipp „–“: kein Ergebnis-Tipp.`}));
  }
  function renderScarf(box, view, demo) {
    const parts = [el('h2', {className: 'egg-head', textContent: view.title})];
    if (demo) parts.push(el('p', {className: 'egg-demo', textContent: demo}));
    if (view.state === 'loading') parts.push(el('p', {className: 'egg-text egg-loading', textContent: view.text}), el('span', {className: 'egg-skeleton'}), el('span', {className: 'egg-skeleton short'}));
    else if (view.state !== 'tip') parts.push(el('p', {className: 'egg-text', textContent: view.text}));
    else {
      if (view.staleNote) parts.push(el('p', {className: 'egg-stale', textContent: view.staleNote}));
      if (view.next) {
        const n = view.next;
        parts.push(el('p', {className: 'egg-match', textContent: n.match}), el('p', {className: 'egg-when', textContent: `${n.when} · ${view.zone}`}),
          probBars(n.probs), el('p', {className: 'egg-pick', textContent: `Tipp: ${n.pick}`}), el('p', {className: 'egg-caption', textContent: `Stand: ${n.stand}`}));
      } else parts.push(el('p', {className: 'egg-text', textContent: view.nextText}));
      parts.push(allGames(view));
    }
    if (view.footer) parts.push(el('p', {className: 'egg-caption', textContent: view.footer}));
    box.setAttribute('aria-busy', String(view.state === 'loading'));
    box.replaceChildren(...parts);
    box.querySelector('details')?.addEventListener('toggle', () => card.place());
    card.place();
  }
  const showScarf = async d => {
    const box = el('div', {className: 'egg-paper egg-scarf'});
    renderScarf(box, loadingView());
    card.show({label: 'Schal: Tipp fürs nächste Spiel', at: at(d), focus: d.via === 'keyboard', node: box, variant: 'card'});
    const result = await loadTips().catch(() => ({ok: false}));
    if (!box.isConnected) return;                                       // Karte inzwischen geschlossen
    const zone = visitorZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    renderScarf(box, scarfView(result, new Date(), zone), result.demo);
  };
  interactives.on('scarf', showScarf);

  const live = document.querySelector('#egg-live');
  function announce(text) { if (live) live.textContent = text; }

  let last = performance.now();
  const api = {
    card, disco, tick() {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      for (const fn of [...animations]) if (!fn(dt)) animations.delete(fn);
    },
  };
  if (import.meta.env.DEV) { api.showScarf = showScarf; api.resetTips = () => { tipCache = null; }; window.__eggs = api; }   // Prüfung, solange interactive_scarf im GLB fehlt
  return api;
}
