import * as THREE from 'three';
import {CHEATSHEET, NOTE_LINE} from './desk-print.js';
import {PALETTE as P} from './surfaces.js';

// R2 Schreibtisch: im Browser gezeichnete Flächen (wie die Bildmotive in back-wall-materials.js).
// desk_mat_print: Aufdruck der Unterlage (Spickzettel), notebook_page_left: Seite mit „Schreib mir“,
// interactive_notebook_page: linierte rechte Seite (später das Formular). UVs aus Blender: u nach rechts, v nach hinten;
// mit flipY=false liegt die obere Bildkante hinten.
const INK = '#1E2440', LINE = 'rgba(96,128,178,.55)', PAPER = '#F4E6CB';
function texture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const map = new THREE.CanvasTexture(c);
  map.userData.redraw = () => { g.clearRect(0, 0, w, h); draw(g, w, h); map.needsUpdate = true; };   // nach dem Laden der Handschrift
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; return map;
}
function fit(g, text, maxW, size, font, weight = '') {   // Schriftgröße so, dass der Text in die Breite passt
  const set = s => { g.font = `${weight} ${s}px ${font}`.trim(); };
  let s = size; set(s);
  while (g.measureText(text).width > maxW && s > 8) set(--s);
  return s;
}
const SANS = '"Helvetica Neue",Arial,sans-serif', MONO = 'Menlo,"Courier New",monospace', HAND = 'Kalam,"Bradley Hand","Segoe Script","Comic Sans MS",cursive';   // W6: Kalam (SIL OFL) wird selbst ausgeliefert

function deskPrint() {
  return texture(2048, 1204, (g, w, h) => {
    g.fillStyle = '#2C4A3E'; g.fillRect(0, 0, w, h);                       // Tannengrün, etwas heller als der Rand
    g.strokeStyle = 'rgba(251,235,208,.35)'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = P.creme; g.textBaseline = 'alphabetic';
    const tx = w * .235, tw = w * .51;
    fit(g, CHEATSHEET.title, tw, 78, SANS, 'bold'); g.fillText(CHEATSHEET.title, tx, h * .085);
    g.fillStyle = 'rgba(251,235,208,.75)'; fit(g, CHEATSHEET.subtitle, tw, 30, SANS); g.fillText(CHEATSHEET.subtitle, tx + 4, h * .125);
    for (const box of CHEATSHEET.boxes) {
      const [x, y, bw, bh] = [box.rect[0] * w, box.rect[1] * h, box.rect[2] * w, box.rect[3] * h];
      g.fillStyle = 'rgba(251,235,208,.94)'; g.beginPath(); g.roundRect(x, y, bw, bh, 18); g.fill();
      g.fillStyle = box.color; g.beginPath(); g.roundRect(x, y, bw, 58, [18, 18, 0, 0]); g.fill();
      g.fillStyle = box.color === P.sonnengelb ? INK : P.creme; fit(g, box.title, bw - 36, 34, SANS, 'bold'); g.fillText(box.title, x + 18, y + 42);
      const step = Math.min(72, (bh - 70) / box.rows.length);
      box.rows.forEach(([k, v], i) => {
        const ry = y + 70 + step * (i + .62);
        g.fillStyle = INK; const size = fit(g, k, bw - 36, 30, MONO, 'bold'); g.fillText(k, x + 18, ry);
        if (v) { g.fillStyle = '#5B5348'; fit(g, v, bw - 36, Math.min(24, size), SANS); g.fillText(v, x + 18, ry + step * .38); }
        g.strokeStyle = 'rgba(30,36,64,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 14, ry + step * .5); g.lineTo(x + bw - 14, ry + step * .5); g.stroke();
      });
    }
  });
}
function lined(g, w, h, margin = true) {
  g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
  let s = 3; for (let i = 0; i < 4000; i++) { s = (s * 16807) % 2147483647; const x = s % w; s = (s * 16807) % 2147483647; g.fillStyle = i % 2 ? 'rgba(255,250,236,.35)' : 'rgba(150,120,80,.06)'; g.fillRect(x, s % h, 2, 2); }
  g.strokeStyle = LINE; g.lineWidth = 3;
  for (let y = h * .12; y < h * .96; y += h * .052) { g.beginPath(); g.moveTo(w * .04, y); g.lineTo(w * .97, y); g.stroke(); }
  if (margin) { g.strokeStyle = 'rgba(201,69,122,.35)'; g.beginPath(); g.moveTo(w * .14, 0); g.lineTo(w * .14, h); g.stroke(); }
}
function noteLeft() {
  return texture(1024, 1448, (g, w, h) => {
    lined(g, w, h);
    const lineY = k => h * .12 + k * h * .052;
    g.save(); g.translate(w * .2, lineY(6) - 10); g.rotate(-.05);
    g.fillStyle = INK; g.font = `150px ${HAND}`; g.fillText(NOTE_LINE, 0, 0);
    const tw = g.measureText(NOTE_LINE).width;
    g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-6, 34); g.bezierCurveTo(tw * .3, 52, tw * .7, 22, tw + 10, 40); g.stroke();       // Unterstreichung
    g.beginPath(); g.moveTo(tw * .55, 120); g.bezierCurveTo(tw * .75, 210, tw * .95, 200, w * .76, 160); g.stroke();   // Pfeil zur rechten Seite
    g.beginPath(); g.moveTo(w * .76 - 40, 125); g.lineTo(w * .76, 160); g.lineTo(w * .76 - 48, 190); g.stroke();
    g.restore();
  });
}
function noteRight() { return texture(1024, 1448, (g, w, h) => lined(g, w, h, false)); }

export function prepareDesk(model) {
  const painters = {desk_mat_print: deskPrint, notebook_page_left: noteLeft, interactive_notebook_page: noteRight};
  model.traverse(o => {
    const paint = o.isMesh && painters[o.name];
    if (paint) {
      const map = paint();
      o.material = new THREE.MeshStandardMaterial({name: o.name, map, roughness: .92});
      if (o.name === 'notebook_page_left') document.fonts?.load('150px Kalam', 'Schreib mir').then(() => map.userData.redraw()).catch(() => {});
    }
  });
}
