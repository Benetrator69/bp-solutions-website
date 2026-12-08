import * as THREE from 'three';
import {phoneViewpoint} from './phone-view.js';
import {createPhoneScreen} from './screen-phone.js';
import {createChatScreen} from './screen-chat.js';
import {createDesktopScreen} from './screen-desktop.js';
import {PROJECTS} from './desktop-logic.js';
import {createNotebookScreen} from './screen-notebook.js';
import {createCvScreen} from './screen-cv.js';
import {createReadingScreen} from './screen-reading.js';
import {objectViewpoint, bookPose, stepProgress, OBJECT_VIEWS} from './object-view.js';
import {fitDistance, availableBox, cycleFocus, cornersToPixels, panelSize, homography, cssMatrix3d, cornerError, screenPlane, faceCorners} from './screen-layout.js';

// Gemeinsame Hülle der Bildschirme: Bildflächen im Raum, Nahansicht (Kamerafahrt, HTML-Fläche genau über dem Monitor,
// Fokusfalle, Esc, Zurück). Inhalte: screen-chat.js (links), screen-desktop.js (rechts), screen-phone.js (Handy, W5).
// Schnittstelle zum Anklick-System unverändert: {open(index), close(), isOpen()}; neu: tick(), chat (Modus-Schnittstelle für W7).
// Die Monitore liegen als HTML-Fläche genau über dem projizierten Bild; das Handy erscheint als Gerät in der Bildmitte
// (bzw. bildschirmfüllend auf schmalen Fenstern), weil es dafür viel kleiner als nötig wäre.
//
// open(2, {appId}) öffnet das Handy direkt in der App (Sperre übersprungen). Vorher feuert auf window das abbrechbare
// Ereignis 'room:open-app' (detail: {appId, name}); ruft ein Zuhörer event.preventDefault() auf, übernimmt er die Anzeige.
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea,select,iframe,[tabindex]:not([tabindex="-1"])';

export function createScreens(model, camera, canvas, navigate, {now = () => new Date(), openApp = () => {}, focusThing = () => {}, beats = null, small = false, onMusic = () => {}} = {}) {
  const dev = Boolean(import.meta.env?.DEV);
  const chat = createChatScreen({dev, search: location.search, base: location.href});
  const desktop = createDesktopScreen({now, openApp: id => openApp(id), focusThing: id => focusThing(id), close: () => close(), base: location.href, dev, beats, small, onMusic});
  const phone = createPhoneScreen({now, close: () => close(), base: location.href, dev});
  const notebook = createNotebookScreen({dev, search: location.search, base: location.href, close: () => close()});
  const cv = createCvScreen({base: location.href, close: () => close()});
  const reading = createReadingScreen({close: () => close()});
  const contents = [chat, desktop, phone, notebook, cv, reading];
  // Lebenslauf-Buch und Leseliste (Paket K): gleiten beim Öffnen heraus und drehen sich zum Betrachter, beim Schließen zurück.
  const slides = [[4, 'interactive_cv_book'], [5, 'interactive_reading_list']].map(([index, name]) => {
    const object = model.getObjectByName(name);
    return object && {index, object, base: {x: object.position.x, z: object.position.z, ry: object.rotation.y}, progress: 0, target: 0, dir: [0, 1]};
  }).filter(Boolean);
  let lastTick = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const monitors = [];
  model.traverse(o => { if (o.name.startsWith('monitor') && o.type === 'Object3D') monitors.push(o); });
  monitors.sort((a, b) => a.getWorldPosition(new THREE.Vector3()).x - b.getWorldPosition(new THREE.Vector3()).x);
  if (monitors.length !== 2) throw new Error('Zwei Monitore wurden erwartet.');
  const screens = monitors.map((monitor, index) => {
    const face = monitor.children.find(o => o.name.startsWith('m_screen'));
    if (!face) throw new Error('Monitorbild fehlt.');
    // Bündig und mitgedreht (Befund 2026-11-24): lokale Geometrie-Box × Weltmatrix von m_screen, nicht die achsparallele Hülle
    face.updateWorldMatrix(true, false); face.geometry.computeBoundingBox();
    const local = face.geometry.boundingBox;
    const plane = screenPlane({min: local.min.toArray(), max: local.max.toArray(), matrix: face.matrixWorld.elements});
    face.visible = false;
    monitor.children.filter(o => o.name.startsWith('t_line') || o.name.startsWith('p_card')).forEach(o => { o.visible = false; });
    const map = new THREE.CanvasTexture(contents[index].canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    contents[index].onTexture(() => { map.needsUpdate = true; });
    const display = new THREE.Mesh(new THREE.PlaneGeometry(plane.width, plane.height), new THREE.MeshBasicMaterial({map, toneMapped: false, side: THREE.DoubleSide}));
    display.name = index === 0 ? 'interactive_monitor_screen_left' : 'interactive_monitor_screen_right';
    display.userData.half = plane.half; display.userData.lift = plane.lift;
    display.userData.normal = new THREE.Vector3(...plane.normal);   // Monitor-Normale (Welt), für die Nahansicht
    display.position.set(...plane.position);   // bündig auf der Vorderseite der Blender-Bildschirmfläche, 1 mm davor
    display.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...plane.xAxis), new THREE.Vector3(...plane.yAxis), display.userData.normal));
    model.attach(display);   // Weltlage bleibt erhalten, auch falls die Szene selbst verschoben wäre
    return display;
  });
  // R2: Das Handy steht schräg im Ständer; die Displayfläche kommt fertig aus Blender (interactive_phone_screen, UV 0..1).
  // Ältere Stände ohne diese Fläche: liegendes Handy, Fläche wie bisher aus dem Umriss von 'phone'.
  let phoneDisplay = model.getObjectByName('interactive_phone_screen');
  const standing = !!phoneDisplay?.isMesh;
  const phoneMap = new THREE.CanvasTexture(phone.canvas);
  phoneMap.colorSpace = THREE.SRGBColorSpace; phoneMap.anisotropy = 8;
  phone.onTexture(() => { phoneMap.needsUpdate = true; });
  if (standing) {
    phoneMap.flipY = false;
    phoneDisplay.material = new THREE.MeshBasicMaterial({map: phoneMap, toneMapped: false});
  } else {
    const phone = model.getObjectByName('phone');
    if (!phone) throw new Error('Das Handy fehlt in der Szene.');
    const phoneBox = new THREE.Box3().setFromObject(phone);
    const phoneCenter = phoneBox.getCenter(new THREE.Vector3()), phoneSize = phoneBox.getSize(new THREE.Vector3());
    phoneDisplay = new THREE.Mesh(new THREE.PlaneGeometry(phoneSize.x * .78, phoneSize.z * .84),
      new THREE.MeshBasicMaterial({map: phoneMap, side: THREE.DoubleSide, toneMapped: false}));
    phoneDisplay.name = 'interactive_phone_screen';
    phoneDisplay.position.copy(phoneCenter); phoneDisplay.position.y = phoneBox.max.y + .006;
    phoneDisplay.rotation.x = -Math.PI / 2;
    model.add(phoneDisplay);
  }
  screens.push(phoneDisplay);

  const dialog = document.querySelector('#screen-dialog'), frame = dialog.querySelector('.screen-frame');
  const hud = dialog.querySelector('#monitor-hud'), title = hud.querySelector('strong'), kicker = hud.querySelector('span'), note = hud.querySelector('.hud-note');
  const back = hud.querySelector('button');
  const built = new Map();
  let openIndex = -1, trigger = null, ready = false, openedAt = 0;

  function cameraFor(index) {
    const view = OBJECT_VIEWS[index];
    if (view) {
      const object = model.getObjectByName(view.name);
      const center = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
      return [new THREE.Vector3(...objectViewpoint({center: center.toArray(), toward: view.toward, distance: view.distance, lift: view.lift})), center];
    }
    const face = screens[index], center = face.getWorldPosition(new THREE.Vector3());
    if (index === 2 && standing) {
      face.updateMatrixWorld(); face.geometry.computeBoundingBox();
      const mid = face.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(face.matrixWorld);
      const normal = new THREE.Vector3().fromBufferAttribute(face.geometry.attributes.normal, 0).transformDirection(face.matrixWorld);
      return [new THREE.Vector3(...phoneViewpoint(mid.toArray(), normal.toArray(), innerWidth < 650)), mid];
    }
    if (index === 2) return [center.clone().add(new THREE.Vector3(0, innerWidth < 650 ? .46 : .34, .22)), center];
    // Weltnormale des (gedrehten) Monitors: die Kamera steht frontal davor, das Bild sitzt mit gleichmäßigem Rand im Gehäuse
    const normal = face.userData.normal.clone();
    const [hw, hh] = face.userData.half, box = availableBox({vw: innerWidth, vh: innerHeight});
    const d = fitDistance({width: hw * 2, height: hh * 2, fovDeg: innerWidth < 650 ? 78 : 62, aspect: innerWidth / innerHeight, fx: box.full ? .96 : box.fx, fy: box.full ? .6 : box.fy});
    return [center.clone().addScaledVector(normal, d), center];
  }

  function show(index, {appId} = {}) {
    const content = contents[index];
    for (const [i, node] of built) node.hidden = i !== index;
    if (content && !built.has(index)) { const node = content.build(); built.set(index, node); frame.append(node); }
    frame.hidden = !content; frame.dataset.screen = content?.id ?? '';
    frame.classList.toggle('device', Boolean(content?.device));
    if (content?.device) frame.removeAttribute('style');
    corners = null; ready = false; openedAt = performance.now(); frame.classList.remove('ready');
    if (content?.device) {   // delay: Zeit für die Bewegung im Raum (Lebenslauf-Buch gleitet heraus), bevor die Seite erscheint
      const wait = content.delay && !reduceMotion.matches ? content.delay : 0;
      setTimeout(() => { if (openIndex === index) frame.classList.add('ready'); }, wait);
    }
    title.textContent = content?.title ?? 'Handy';
    kicker.textContent = content?.kicker ?? 'AM HANDY';
    note.hidden = true; note.textContent = '';
    dialog.dataset.screen = content?.id ?? 'phone';
    if (index === 2 && appId) {
      const name = PROJECTS.find(p => p.id === appId)?.name ?? appId;
      return window.dispatchEvent(new CustomEvent('room:open-app', {detail: {appId, name}, cancelable: true}));
    }
    return true;
  }

  function open(index, options = {}) {
    if (openIndex === index && !options.appId) return;
    if (openIndex < 0) {
      const active = document.activeElement;
      trigger = active && active !== document.body && !dialog.contains(active) ? active : null;
    } else contents[openIndex]?.onClose?.();
    const [position, target] = cameraFor(index);
    navigate.focusTo(position, target);
    for (const s of slides) {
      if (s.index === index) { const dx = position.x - s.base.x, dz = position.z - s.base.z, len = Math.hypot(dx, dz) || 1; s.dir = [dx / len, dz / len]; }
      s.target = s.index === index ? 1 : 0;
    }
    if (document.pointerLockElement === canvas) document.exitPointerLock();   // in der Nahansicht braucht man den Mauszeiger
    openIndex = index;
    const builtIn = show(index, options);
    dialog.hidden = false; document.body.classList.add('monitor-focused');
    syncViewport();
    contents[index]?.enter?.(builtIn ? options : {});
    (contents[index]?.focusFirst ?? (() => back.focus()))();
    if (document.activeElement === document.body || !dialog.contains(document.activeElement)) back.focus();
  }
  function close() {
    if (openIndex < 0) return;
    contents[openIndex]?.onClose?.();
    for (const s of slides) s.target = 0; openIndex = -1; dialog.hidden = true; document.body.classList.remove('monitor-focused');
    navigate.restore();
    const to = trigger?.isConnected ? trigger : canvas; trigger = null;
    to.focus({preventScroll: true});
  }
  back.addEventListener('click', close);

  document.addEventListener('keydown', event => {
    if (openIndex < 0) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!contents[openIndex]?.handleEscape?.()) close();
      return;
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey) return;   // Strg+Tab gehört dem echten Browser
    const items = [...dialog.querySelectorAll(FOCUSABLE)].filter(n => !n.closest('[hidden]') && n.getClientRects().length);
    const to = cycleFocus(items.indexOf(document.activeElement), items.length, event.shiftKey);
    if (to !== null) { event.preventDefault(); items[to].focus(); }
  });

  // Virtuelle Tastatur (Handy): Dialog auf den sichtbaren Bereich begrenzen, damit das Eingabefeld frei bleibt.
  function syncViewport() {
    const vv = window.visualViewport;
    dialog.style.setProperty('--vvh', `${vv ? vv.height : innerHeight}px`);
    dialog.style.setProperty('--vvt', `${vv ? vv.offsetTop : 0}px`);
  }
  window.visualViewport?.addEventListener('resize', syncViewport);
  window.visualViewport?.addEventListener('scroll', syncViewport);
  window.addEventListener('resize', () => { syncViewport(); if (openIndex >= 0 && openIndex < 2) { const [p, t] = cameraFor(openIndex); navigate.focusTo(p, t); } });

  // Pro Bild (nach der Kamera): HTML-Fläche genau IN die Bildschirmfläche legen (W13). Die vier Ecken des Displays werden
  // projiziert; die Fläche bekommt die Größe der mittleren Kantenlängen und per CSS matrix3d (Homographie) genau diese
  // Ecken. Sie folgt so der Kamerafahrt und ist nie größer als der Bildschirm. Sichtbar, sobald die Fahrt ruht (oder 0,9 s).
  const corner = new THREE.Vector3();
  let corners = null;
  function tick() {
    const nowMs = performance.now(), dt = Math.min(.1, (nowMs - lastTick) / 1000); lastTick = nowMs;
    for (const s of slides) if (s.progress !== s.target) {   // gleiten heraus und drehen sich zum Betrachter, beim Schließen zurück
      s.progress = stepProgress(s.progress, s.target, dt, .9, reduceMotion.matches);
      const pose = bookPose(s.progress);
      s.object.position.x = s.base.x + s.dir[0] * pose.pull; s.object.position.z = s.base.z + s.dir[1] * pose.pull;
      s.object.rotation.y = s.base.ry + pose.turn;
    }
    if (openIndex < 0 || openIndex > 1) return;
    if (innerWidth < 650) {
      if (!frame.classList.contains('full')) { frame.classList.add('full'); frame.style.transform = ''; frame.style.width = frame.style.height = ''; corners = null; }
      if (!ready) { ready = true; frame.classList.add('ready'); }
      return;
    }
    frame.classList.remove('full');
    const next = projectedCorners(openIndex);
    if (!corners || cornerError(corners, next) > .05) placePanel(next);
    if (!ready) { ready = true; frame.classList.add('ready'); }   // liegt ab dem ersten Bild genau im Display: sofort zeigen, kein Überblenden
    corners = next;
  }
  // Ecken der Bildschirmfläche in Pixeln: oben links, oben rechts, unten links, unten rechts.
  function projectedCorners(index) {
    const face = screens[index];
    face.updateMatrixWorld(); camera.updateMatrixWorld();
    const ndc = faceCorners(face.userData).map(([x, y, z]) => { corner.set(x, y, z); face.localToWorld(corner).project(camera); return {x: corner.x, y: corner.y}; });
    return cornersToPixels(ndc, innerWidth, innerHeight);
  }
  function placePanel(points) {
    const {w, h} = panelSize(points);
    const H = homography([{x: 0, y: 0}, {x: w, y: 0}, {x: 0, y: h}, {x: w, y: h}], points);
    Object.assign(frame.style, {left: '0px', top: '0px', width: `${w}px`, height: `${h}px`, transformOrigin: '0 0', transform: cssMatrix3d(H)});
  }
  // Prüfschnittstelle (DEV): projizierte Display-Ecken in Pixeln (die Ecken der Fläche misst das Prüfskript selbst)
  if (dev) window.__displayCorners = () => (openIndex >= 0 && openIndex <= 1 && innerWidth >= 650 ? projectedCorners(openIndex) : null);

  // Uhren von Desktop und Handy: höchstens einmal pro Minute neu zeichnen (tick prüft die Minute).
  setInterval(() => { const date = now(); desktop.tick(date); phone.tick(date); }, 10000);

  // W13: Displayflächen für Glas, Helligkeit und Lichtschein im Raum (display-glass.js)
  const displays = [{mesh: screens[0], base: monitors[0], tint: '#66FF8C'}, {mesh: screens[1], base: monitors[1], tint: '#CFE3F2'}, {mesh: phoneDisplay, base: null, tint: null}];
  return {open, close, isOpen: () => openIndex >= 0, tick, chat, desktop, phone, notebook, cv, reading, displays, get current() { return openIndex; }};
}
