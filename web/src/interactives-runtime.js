import * as THREE from 'three';
import {decideClick, pressMoved} from './click-logic.js';
import {REGISTRY, baseName, nearestInteractive, resolveRegistry, tabOrder, glowLevel, shouldRaycast, aimNdc, handlerFor, placeLabel} from './interactives.js';

// Anbindung des Registers (interactives.js) an Szene und Seite: Treffen, Aufhellen, Etikett, Tastaturliste, „Kommt bald“.
// Aufhellen ohne die gebackenen Materialien anzufassen: jedes getroffene Netz bekommt ein Kind mit additivem, unsichtbarem Überzug.
export function createInteractives({model, camera, canvas, navigate, screens, handlers = {}}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const found = new Map();                                   // Name -> Objekt der Szene
  model.traverse(o => { const n = baseName(o.name); if (n.startsWith('interactive_') && !found.has(n)) found.set(n, o); });
  const {present, missing} = resolveRegistry(REGISTRY, [...found.keys()]);
  if (import.meta.env.DEV && missing.length) console.info('interactives: fehlende Objekte (übersprungen)', missing);

  const items = new Map();                                   // Name -> {entry, object, overlays, mat, level}
  const byMesh = new Map(), pickables = [];
  for (const entry of present) {
    const object = found.get(entry.name);
    const mat = new THREE.MeshBasicMaterial({color: 0xffd9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    const item = {entry, object, mat, overlays: [], level: -1};
    const meshes = []; object.traverse(o => { if (o.isMesh) meshes.push(o); });   // erst sammeln: der Überzug ist selbst ein Mesh
    for (const mesh of meshes) {
      const overlay = new THREE.Mesh(mesh.geometry, mat);
      overlay.raycast = () => {}; overlay.visible = false; overlay.name = 'hover_overlay'; mesh.add(overlay);
      item.overlays.push(overlay); pickables.push(mesh); byMesh.set(mesh, item);
    }
    items.set(entry.name, item);
  }

  // Zustand
  let hovered = null, focused = null, hasPointer = false, pointerMoved = false, last = {clientX: 0, clientY: 0}, down = null;
  const cam = {x: NaN, y: NaN, z: NaN, rx: NaN, ry: NaN, fov: NaN};
  const ray = new THREE.Raycaster(), tmp = new THREE.Vector3(), box = new THREE.Box3();
  const label = document.querySelector('#thing-label'), note = document.querySelector('#soon-note');
  const locked = () => document.pointerLockElement === canvas;
  const current = () => focused ?? hovered;

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const {x, y} = aimNdc({locked: locked(), clientX, clientY, rect});
    camera.updateMatrixWorld();
    ray.setFromCamera({x, y}, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    if (!hit) return null;
    const name = nearestInteractive(hit.object)?.name;
    return items.get(name) ?? byMesh.get(hit.object) ?? null;
  }

  function actionFor(item, detail = {}) {
    const fn = handlerFor(item.entry, handlers);
    if (fn.soon) showNote(item); else fn({...detail, entry: item.entry, screens, navigate});
  }

  function centerOf(item) { box.setFromObject(item.object); return box.getCenter(tmp); }
  // Pixelrechteck der Bildfläche eines Monitors (Ecken aus userData.half), sonst null: dort weicht das Etikett aus.
  const corner = new THREE.Vector3();
  function screenRect(item) {
    const half = item?.object?.userData?.half;
    if (!half || !item.entry.name.startsWith('interactive_monitor_screen')) return null;
    item.object.updateMatrixWorld(); camera.updateMatrixWorld();
    const xs = [], ys = [];
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      corner.set(sx * half[0], sy * half[1], 0); item.object.localToWorld(corner).project(camera);
      if (corner.z > 1) return null;   // hinter der Kamera
      xs.push((corner.x + 1) / 2 * innerWidth); ys.push((1 - corner.y) / 2 * innerHeight);
    }
    return {left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)};
  }
  function placeAt(x, y, item) {
    const w = label.offsetWidth, h = label.offsetHeight;
    const p = placeLabel({x, y, w, h, vw: innerWidth, vh: innerHeight, avoid: screenRect(item)});
    label.style.transform = `translate(${Math.round(p.left)}px,${Math.round(p.top)}px)`;
  }
  function anchor(item) {                                    // Bildpunkt des Objekts (Tastatur) oder Zeiger/Fadenkreuz
    if (focused === item || locked() || !hasPointer) {
      if (locked()) return {x: innerWidth / 2, y: innerHeight / 2};
      const c = centerOf(item).project(camera);
      return {x: (c.x + 1) / 2 * innerWidth, y: (1 - c.y) / 2 * innerHeight};
    }
    return {x: last.clientX, y: last.clientY};
  }
  function refreshLabel() {
    const item = current();
    if (!item) { label.hidden = true; return; }
    if (label.dataset.id !== item.entry.id) { label.textContent = item.entry.label; label.dataset.id = item.entry.id; }
    label.classList.toggle('focused', focused === item);
    label.hidden = false;
    const a = anchor(item); placeAt(a.x, a.y, item);
  }
  function showNote(item) {                                  // item: Eintrag der Szene oder {entry} ohne Objekt (fehlt noch)
    note.querySelector('span').textContent = `${item.entry.label}: Kommt bald`;
    note.hidden = false; clearTimeout(showNote.timer); showNote.timer = setTimeout(hideNote, 5000);
    const a = item.object ? anchor(item) : {x: innerWidth / 2, y: innerHeight / 2 - 60};
    const w = note.offsetWidth, h = note.offsetHeight, p = placeLabel({x: a.x, y: a.y + 30, w, h, vw: innerWidth, vh: innerHeight});
    note.style.transform = `translate(${Math.round(p.left)}px,${Math.round(p.top)}px)`;
  }
  function hideNote() { note.hidden = true; clearTimeout(showNote.timer); }
  note.querySelector('button').addEventListener('click', () => { hideNote(); canvas.focus(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !note.hidden) hideNote(); });

  function setHover(item) {
    if (item === hovered) return;
    hovered = item;
    canvas.style.cursor = item ? 'pointer' : 'grab';
    document.body.classList.toggle('aim-hit', Boolean(item));
  }

  // Zeigerereignisse
  canvas.addEventListener('pointermove', e => { last = e; hasPointer = true; pointerMoved = true; });
  canvas.addEventListener('pointerleave', () => { hasPointer = false; canvas.style.cursor = ''; setHover(null); });
  // W9: Klick-Entscheidung an einer Stelle (click-logic.js). Treffer beim Drücken und beim Loslassen müssen übereinstimmen;
  // freie Maus trifft unter dem Zeiger, gefangene Maus unter dem Fadenkreuz. Ein Druck, der eine Karte schließt, tut sonst nichts.
  const card = document.querySelector('#egg-card');
  let cardOpenAtDown = false;
  document.addEventListener('pointerdown', () => { cardOpenAtDown = Boolean(card && !card.hidden); }, true);   // vor dem Schließen der Karte
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) { down = null; return; }
    if (e.pointerType !== 'mouse') { hasPointer = true; last = e; }
    down = {x: e.clientX, y: e.clientY, id: e.pointerId, travel: 0, dismissed: cardOpenAtDown, hit: screens.isOpen() ? null : pick(e.clientX, e.clientY)?.entry.id ?? null};
  });
  document.addEventListener('pointermove', e => { if (down && e.pointerId === down.id && locked()) down.travel += Math.abs(e.movementX ?? 0) + Math.abs(e.movementY ?? 0); });
  canvas.addEventListener('pointerup', e => {
    if (!down || e.pointerId !== down.id) return;
    const press = down; down = null;
    const dialogOpen = screens.isOpen();
    const item = dialogOpen ? null : pick(e.clientX, e.clientY);
    const decision = decideClick({pointerType: e.pointerType || 'mouse', locked: locked(), dialogOpen, moved: pressMoved(press, {x: e.clientX, y: e.clientY}, press.travel),
      downHit: press.hit, upHit: item?.entry.id ?? null, dismissed: press.dismissed, canCapture: navigate.canCapture?.() ?? false});
    if (import.meta.env.DEV) window.__lastClick = decision;
    if (decision === 'close') screens.close();
    else if (decision === 'capture') navigate.capture();
    else if (decision === 'release') navigate.release?.();
    else if (decision === 'activate') {
      navigate.release?.();   // Fenster, Karten und Links brauchen den Mauszeiger
      if (e.pointerType !== 'mouse') { last = e; setHover(item); }
      actionFor(item, {via: 'pointer', x: e.clientX, y: e.clientY});
    }
  });
  canvas.addEventListener('pointercancel', () => { down = null; });

  // Tastatur und Bildleser: Liste echter Knöpfe, Fokus dreht den Blick zum Ding
  const list = document.querySelector('#things ul');
  const buttons = new Map();
  for (const entry of tabOrder(present)) {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = entry.label; b.dataset.thing = entry.id;
    if (entry.aria) b.setAttribute('aria-label', entry.aria);   // Eggs: sprechender Name für Bildleser, das Etikett bleibt neugierig
    b.addEventListener('focus', () => {
      const item = items.get(entry.name);
      if (screens.isOpen()) return;
      focused = item; navigate.lookAt(centerOf(item).clone()); refreshLabel();
    });
    b.addEventListener('blur', () => { if (focused && focused.entry === entry) { focused = null; refreshLabel(); } });
    b.addEventListener('click', () => actionFor(items.get(entry.name), {via: 'keyboard'}));
    li.append(b); list.append(li); buttons.set(entry.id, b);
  }

  // Pro Bild: Raycast nur bei Zeiger- oder Kamerabewegung, Aufhellung nur bei Änderung
  function tick(seconds = performance.now() / 1000) {
    const moved = cam.x !== camera.position.x || cam.y !== camera.position.y || cam.z !== camera.position.z || cam.rx !== camera.rotation.x || cam.ry !== camera.rotation.y || cam.fov !== camera.fov;
    if (moved) Object.assign(cam, {x: camera.position.x, y: camera.position.y, z: camera.position.z, rx: camera.rotation.x, ry: camera.rotation.y, fov: camera.fov});
    if (screens.isOpen()) { setHover(null); }
    else if (shouldRaycast({pointerMoved, cameraMoved: moved, hasPointer, locked: locked()})) setHover(pick(last.clientX, last.clientY));
    pointerMoved = false;
    for (const item of items.values()) {
      const level = glowLevel({kind: item.entry.kind, boost: item.entry.boost, time: seconds, hover: (current() === item && !screens.isOpen()) || performance.now() < (item.pulseUntil ?? 0), reduced: reduce.matches});
      const q = Math.round(level * 1000) / 1000;
      if (q === item.level) continue;
      item.level = q; item.mat.opacity = q;
      for (const o of item.overlays) o.visible = q > 0.001;
    }
    if (screens.isOpen() || (card && !card.hidden)) label.hidden = true; else refreshLabel();   // W9: Etikett nicht über einer offenen Egg-Karte
  }

  const api = {
    tick, items, present, missing, buttons,
    on(id, fn) { handlers[id] = fn; },
    // Aktion auslösen; detail geht an den Handler (z. B. {appId} für 'apps', W4 -> W5).
    run(id, detail = {}) { const item = [...items.values()].find(i => i.entry.id === id); if (item) actionFor(item, detail); return Boolean(item); },
    // Blick zum Ding lenken und seine Aktion auslösen (Desktop-Symbole „Lebenslauf“, „Kontakt“).
    // Fehlt das Objekt noch in der Szene (z. B. Lebenslauf-Buch vor R3), erscheint „<Etikett>: Kommt bald“.
    show(id, detail = {}) {
      const item = [...items.values()].find(i => i.entry.id === id);
      if (item) { navigate.lookAt(centerOf(item).clone()); actionFor(item, detail); return; }
      const entry = REGISTRY.find(e => e.id === id);
      if (entry) showNote({entry});
    },
    pick: (x, y) => pick(x, y)?.entry.id ?? null,
    // Egg-Schnittstelle (W7): Objekt, Bildpunkt und kurzes Aufhellen (bei reduzierter Bewegung statt einer Bewegung).
    object: id => [...items.values()].find(i => i.entry.id === id)?.object ?? null,
    screenPoint(id) {
      const item = [...items.values()].find(i => i.entry.id === id); if (!item) return {x: innerWidth / 2, y: innerHeight / 2};
      camera.updateMatrixWorld(); const w = centerOf(item).clone(), behind = w.clone().applyMatrix4(camera.matrixWorldInverse).z > 0, c = w.project(camera);
      return {x: (c.x + 1) / 2 * innerWidth, y: (1 - c.y) / 2 * innerHeight, behind};
    },
    pulse(id, ms = 600) { const item = [...items.values()].find(i => i.entry.id === id); if (item) item.pulseUntil = performance.now() + ms; },
  };
  if (import.meta.env.DEV) window.__interactives = api;
  return api;
}
