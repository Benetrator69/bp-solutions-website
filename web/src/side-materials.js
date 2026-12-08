import * as THREE from 'three';
import {SPINE_COLORS, spineText, spineBooks} from './reading-list.js';
import {readingStore} from './reading-store.js';

// R3 Seitenwände: im Browser gezeichnete Flächen (wie die Bildmotive). UVs aus Blender (0..1, flipY=false: obere
// Bildkante = UV v 1). cv_book_spine_label / cv_book_cover_label: goldene Prägung „LEBENSLAUF“ auf Weinrot;
// reading_spine_<i>: Rücken der Leseliste (Text quer, lesbar bei liegendem Buch; Titel der ersten fünf Bücher kommen zur Laufzeit aus reading-store.js, bis dahin und ohne Buch ein Rücken ohne Text); shelf_photo_art: Bergmotiv im Regal.
const GOLD = '#D9B45A', WINE = '#6E2233', SERIF = 'Georgia,"Times New Roman",serif';
function texture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; return map;
}
function linen(g, w, h, color) {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(255,255,255,${y % 6 ? .025 : .05})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,0,${x % 6 ? .03 : .05})`; g.fillRect(x, 0, 1, h); }
}
function fitFont(g, text, maxW, size, style = 'bold') {
  let s = size; const set = () => { g.font = `${style} ${s}px ${SERIF}`; }; set();
  while (g.measureText(text).width > maxW && s > 8) { s--; set(); } return s;
}
// Rücken stehend: Text von unten nach oben (gedreht), oben und unten goldene Balken.
const cvSpine = () => texture(256, 1024, (g, w, h) => {
  linen(g, w, h, WINE); g.fillStyle = GOLD;
  for (const y of [40, 64, h - 72, h - 48]) g.fillRect(24, y, w - 48, 8);
  g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(40, 150, w - 80, h - 300);
  g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
  fitFont(g, 'LEBENSLAUF', h - 380, 120); g.fillText('LEBENSLAUF', 0, 0); g.restore();
});
const cvCover = () => texture(768, 1024, (g, w, h) => {
  linen(g, w, h, WINE); g.strokeStyle = GOLD; g.lineWidth = 8; g.strokeRect(48, 48, w - 96, h - 96);
  g.lineWidth = 3; g.strokeRect(70, 70, w - 140, h - 140);
  g.fillStyle = GOLD; g.textAlign = 'center'; fitFont(g, 'LEBENSLAUF', w - 220, 92); g.fillText('LEBENSLAUF', w / 2, h * .42);
  g.fillRect(w / 2 - 90, h * .47, 180, 5);
});
// Rücken der Leseliste: eine Zeichenfläche je Rücken, die der Speicher später neu beschriftet (draw(book) mit book = null: ohne Text).
function readingSpine(color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
  const draw = book => {
    const w = c.width, h = c.height;
    linen(g, w, h, color); g.fillStyle = '#F2DFB8'; g.fillRect(18, 14, 6, h - 28); g.fillRect(w - 24, 14, 6, h - 28);
    if (book) { g.textBaseline = 'middle'; fitFont(g, spineText(book), w - 90, 64, '600'); g.fillText(spineText(book), 48, h / 2 + 3); }
    map.needsUpdate = true;
  };
  draw(null);
  return {map, draw};
}
const photo = () => texture(512, 640, (g, w, h) => {
  g.fillStyle = '#EAD9B6'; g.fillRect(0, 0, w, h);
  const sky = g.createLinearGradient(0, 40, 0, h * .7); sky.addColorStop(0, '#F5C542'); sky.addColorStop(1, '#F6D9B0'); g.fillStyle = sky; g.fillRect(40, 40, w - 80, h - 80);
  for (const [col, y0, amp] of [['#8A5229', .52, .16], ['#5E7B33', .66, .1], ['#23463A', .78, .07]]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(40, h - 40);
    for (let x = 40; x <= w - 40; x += 8) g.lineTo(x, h * y0 - Math.abs(Math.sin(x / 61 + y0 * 9)) * h * amp);
    g.lineTo(w - 40, h - 40); g.fill();
  }
});

export function prepareSide(model) {
  const cache = new Map();
  const get = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  const spines = [];   // Beschriftung je Rücken, Stelle = Nummer im Stapel
  model.traverse(o => {
    if (!o.isMesh) return;
    let map = null;
    if (o.name === 'cv_book_spine_label') map = get('spine', cvSpine);
    else if (o.name === 'cv_book_cover_label') map = get('cover', cvCover);
    else if (o.name === 'shelf_photo_art') map = get('photo', photo);
    else { const m = /^reading_spine_(\d)$/.exec(o.name); if (m && SPINE_COLORS[+m[1]]) { const spine = get(o.name, () => readingSpine(SPINE_COLORS[+m[1]])); spines[+m[1]] = spine.draw; map = spine.map; } }
    if (map) o.material = new THREE.MeshStandardMaterial({name: o.name, map, roughness: .85});
  });
  readingStore.subscribe(state => { const books = spineBooks(state.entries); spines.forEach((draw, i) => draw(books[i] ?? null)); });
  readingStore.load();   // eine kleine GET-Anfrage an den eigenen Endpunkt; ohne Antwort bleiben die Rücken ohne Text
}
