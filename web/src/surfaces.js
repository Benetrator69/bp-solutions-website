import * as THREE from 'three';
import {PARKETT, PARKETT_GLSL} from './parkett.js';
import {albedoFor, displayColor, hexToLinear, linearToHex, luminance} from './lit-color.js';

// Designprobe A3 (?flaechen=3): Farbwelt Abendgold und gemalte Oberflächen mit
// Gebrauchsspuren. Alles wird im Browser gezeichnet; Farben werden je Objekt- und Materialname überschrieben.
// Texturen werden im Weltkoordinatensystem projiziert (triplanar), weil die Möbel skalierte Quader mit
// Einheits-UVs sind. Die Lightmap (zweite UV-Ebene) bleibt unberührt: der Shader hängt sich hinter den
// gebackenen onBeforeCompile und ändert nur die Grundfarbe (und die Rauheit an abgegriffenen Stellen).
// Stufe 1: nur Farbwelt und Glanz, einfarbig. Stufe 2: dazu gemalte Maserung, Gewebe, Putz, Papier. Stufe 3: dazu Gebrauchsspuren.
// Standard seit W1: Stufe 3. ?flaechen=0 schaltet die Oberflächen ab (zusammen mit dem gebackenen Licht), 1 und 2 bleiben möglich.
export const surfaceLevel = (search = location.search) => { const v = new URLSearchParams(search).get('flaechen'); return ['0', '1', '2'].includes(v) ? +v : 3; };
export const surfacesRequested = (search = location.search) => surfaceLevel(search) > 0;

export const PALETTE = {
  gebranntesOrange: '#D9772B', pfirsich: '#F6D9B0', creme: '#FBEBD0', bernstein: '#C98A3C', kastanie: '#8A5229',
  oliv: '#5E7B33', sonnengelb: '#F5C542', tuerkis: '#2FA6A0', magenta: '#C9457A',
  rostbraun: '#96502F', nussholz: '#5A3A22', espresso: '#2E1D14', anthrazit: '#2B2623', tannengruen: '#23463A', weinrot: '#6E2233',
  violett: '#3A2466', nachtblau: '#1E2440',
};
const P = PALETTE;
// L1: Rückwand. Unter dem warmen gebackenen Licht (G/R 0,63) und mit ACES erschien Rostbraun als Rot (Bild 118/31/7 statt
// Farbton 150/80/47). Ursache und Rechnung in lit-color.js. Die Grundfarbe wird so gewählt, dass um 13 Uhr der Farbton von
// Rostbraun erscheint; die Helligkeit liegt BACK_WALL_BRIGHTEN über der bisherigen (die Wand wirkte zu dunkel-satt).
// BACK_WALL_LIGHT: Lichtwert an freien Wandstellen um 13 Uhr (L1-Lightmap), aus Pixeln zurückgerechnet (Grundfarbe 0,05 grau,
// Bericht L1). Nach neuem Backen neu messen.
export const BACK_WALL_LIGHT = [0.403, 0.262, 0.130];
const BACK_WALL_BRIGHTEN = 1.5, DAY_EXPOSURE = 2 ** 0.7;
export const BACK_WALL_COLOR = linearToHex(albedoFor(P.rostbraun, BACK_WALL_LIGHT, DAY_EXPOSURE,
  luminance(displayColor(hexToLinear(P.rostbraun), BACK_WALL_LIGHT, DAY_EXPOSURE, true)) * BACK_WALL_BRIGHTEN));
// Block B Nachbesserung (Wunsch des Nutzers): Fanschal in kräftigem Rot statt Palettenton; helle Blattspitzen der Hängepflanzen.
export const SCARF_RED = '#B8232E';
export const LEAF_LIGHT = '#93A845';
export const LEAF_DEEP = '#3E6634';   // dunkelster Ton der Hängepflanzen (Tannengrün wäre vor Rostbraun zu dunkel)
const BRASS = '#BF9959';
const LCD = '#B5BE9C';     // Taschenrechner-Anzeige (graugrün, klein)   // Messing wie bisher (linear 0.52/0.32/0.10), jetzt auch für Griffe

// Oberflächenarten: Textur, Kachelgröße in Metern (entlang Maserung, quer), Stärke, großflächige Unruhe.
const SURFACES = {
  plaster: {tex: 'plaster', size: [1.7, 1.7], strength: 1.5, macro: .10},
  amber: {tex: 'amber', size: [1.5, .75], strength: 1, macro: .05},
  chestnut: {tex: 'chestnut', size: [1.6, .8], strength: 1, macro: .05},
  planks: {tex: 'chestnut', size: [1.6, .8], strength: 1, macro: .07},
  walnut: {tex: 'walnut', size: [.9, .45], strength: 1, macro: .04},
  fabric: {tex: 'weave', size: [.3, .3], strength: 1.3, macro: .06},
  curtain: {tex: 'weave', size: [.34, .34], strength: 1.2, macro: .08},
  rug: {tex: 'weave', size: [.55, .55], strength: 1.6, macro: .08},
  wool: {tex: 'wool', size: [.24, .24], strength: 1.5, macro: .1},   // R1 (G2): dicke Wolle mit Noppen
  paper: {tex: 'paper', size: [.16, .16], strength: 1, macro: .03},
};
const OILED = {rough: .62}, MATTE = {rough: .95}, CLOTH = {rough: .97};
const CERAMIC = {rough: .26, metal: 0}, METAL = {rough: .34, metal: .55}, TECH = {rough: .5, metal: .15};

const wood = (color, surface, finish = OILED) => ({color, surface, ...finish});
// Objektregeln zuerst (Name ohne .001-Endung, optional nur bei einem Material), dann Materialregeln.
const OBJECT_RULES = [
  [/^floor$/, null, {color: PARKETT.base, surface: 'planks', rough: .58, decal: 'floor'}],   // R1: Fischgrät (parkett.js)
  [/^wall_back$/, null, {color: BACK_WALL_COLOR, surface: 'plaster', ...MATTE}],
  [/^(wall_front|w_above|w_back|w_below|w_front)$/, null, {color: P.pfirsich, surface: 'plaster', ...MATTE}],
  [/^(ceiling|cornice)$/, null, {color: P.creme, surface: 'plaster', ...MATTE}],
  // Tischplatte ist Naturholz ohne Lackschimmer (Entscheidung A3 vom 16.11.2026).
  [/^desk_top$/, null, {...wood(P.bernstein, 'amber', {rough: .82}), decal: 'desk'}],
  [/^(shelf_top|sill|bw_pegboard|bw_dried_stem)$/, null, wood(P.bernstein, 'amber')],
  [/^keycap$/, 'wood', {color: P.bernstein}],
  [/^(side_top|side_leg|bench_frame|bench_leg)$/, null, wood(P.kastanie, 'chestnut')],
  [/^(shelf_body|skirting|lean_frame|drawers|clock_body|frame_(bar|bottom|l|r|top|mullion)|bw_frame_edge|bw_shelf_lip|bw_board_frame|bw_top_shelf|bw_supply_shelf|bw_panel|pole)$/, null, wood(P.nussholz, 'walnut')],
  [/^(bw_dado|bw_frame_back|bw_panel_back|cubby)$/, null, wood(P.espresso, 'walnut')],
  // R1 Hülle: Deckenbalken, Tür (Blatt, Zarge, Bekleidung, Anschlag) in Nussholz; Beschläge laufen über das Material brass.
  [/^(ceiling_beam|door_(casing|jamb|stop)|interactive_door)$/, null, wood(P.nussholz, 'walnut')],
  // R1 Dinge am Boden (G4): generischer Fußball, Kletterschuhe ohne Marke
  [/^interactive_football$/, null, {color: P.creme, rough: .55}],
  [/^football_patches$/, null, {color: P.anthrazit, rough: .55}],
  [/^interactive_climbing_shoes$/, null, {color: P.tuerkis, surface: 'fabric', ...CLOTH}],
  // R2 Schreibtisch
  [/^(wrist_rest|phone_stand)$/, null, wood(P.nussholz, 'walnut')],
  [/^ruler$/, null, wood(P.bernstein, 'amber')],
  [/^(ch_arm|ch_spine|ch_mech|ch_caster)$/, null, {color: P.anthrazit, ...TECH, rough: .38, metal: .35}],
  [/^(ch_armpad|ch_seam)$/, null, {color: P.anthrazit, surface: 'fabric', ...CLOTH}],
  [/^notebook_block$/, null, {color: P.creme, surface: 'paper', ...MATTE}],
  // R3 Seitenwände: Regal, Lebenslauf-Buch, Pflanzen, Schubladenschrank, Leseecke
  [/^shelf_back$/, null, wood(P.espresso, 'walnut')],
  [/^(drawer_front|drawer_foot|shelf_photo_frame)$/, null, wood(P.nussholz, 'walnut')],
  [/^shelf_box$/, null, wood(P.bernstein, 'amber')],
  [/^(book_pages|open_book_pages)$/, null, {color: P.creme, surface: 'paper', ...MATTE}],
  [/^(interactive_cv_book|cv_book_cover)$/, 'cv_linen', {color: P.weinrot, surface: 'fabric', rough: .85}],
  [/^(book_end|reading_glasses)$/, null, {color: P.anthrazit, ...TECH, rough: .38, metal: .35}],
  [/^plant_/, 'leaf_dark', {color: LEAF_DEEP, rough: .9}], [/^plant_/, 'leaf', {color: P.oliv, rough: .9}],
  [/^plant_/, 'bw_leaf_light', {color: LEAF_LIGHT, rough: .9}],
  [/^(desk_leg|desk_foot|ch_leg|ch_post|bar|bar_stand)$/, null, {color: P.anthrazit, ...TECH, rough: .38, metal: .35}],
  [/^handle$/, null, {color: BRASS, ...METAL}],
  [/^(ch_back|ch_seat)$/, null, {color: P.anthrazit, surface: 'fabric', ...CLOTH}],
  [/^bench_cushion$/, null, {color: P.weinrot, surface: 'fabric', ...CLOTH}],
  [/^linen_pillow$/, null, {color: P.sonnengelb, surface: 'fabric', ...CLOTH}],
  [/^blanket$/, null, {color: P.creme, surface: 'fabric', ...CLOTH}],
  [/^coat_rack$/, null, wood(P.bernstein, 'amber')],   // C1: Hakenleiste
  // Vorhänge Tannengrün statt Weinrot: Gegengewicht zur orangen Rückwand (Regel 4 der Farbwelt).
  [/^curtain_fold$/, null, {color: P.tannengruen, surface: 'curtain', ...CLOTH}],
  [/^woven_rug$/, null, {color: P.pfirsich, surface: 'wool', ...CLOTH, decal: 'rug'}],
  [/^(rug_pattern|rug_border)$/, null, {color: P.tannengruen, surface: 'wool', ...CLOTH, decal: 'rug'}],
  [/^rug_tassel$/, null, {color: P.creme, ...CLOTH}],
  [/^notebook_line$/, null, {color: P.nachtblau}],
  [/^(red_mug)$/, null, {color: P.magenta, ...CERAMIC}],
  [/^pen$/, 'red', {color: P.magenta}],
  [/^(bw_plant_pot|bw_pot_rim)$/, null, {color: P.tuerkis, ...CERAMIC}],
  [/^bw_pin$/, 'bw_clay', {color: P.magenta, ...CERAMIC}],
  [/^bw_vase(_neck)?$/, null, {color: P.creme, ...CERAMIC}],
  [/^(bw_pages|bw_paper_edge|bw_flat_pages|bw_mat)$/, null, {color: P.creme, surface: 'paper', ...MATTE}],
  [/^coffee_surface$/, null, {color: P.espresso, rough: .15}],
  // Block B Hängepflanzen (foliage.py): Blätter matt, sonst wirken sie unter dem Glanzlicht silbrig.
  [/^bw_(ivy|bloom)/, 'leaf_dark', {color: LEAF_DEEP, rough: .9}], [/^bw_(ivy|bloom)/, 'leaf', {color: P.oliv, rough: .9}],
  [/^bw_(ivy|bloom)/, 'bw_leaf_light', {color: LEAF_LIGHT, rough: .9}],
];
const MATERIAL_RULES = {
  wood_dark: {color: P.nussholz}, charcoal: {color: P.anthrazit}, black: {color: P.anthrazit, ...TECH},
  linen: {color: P.creme}, white: {color: P.creme}, cream: {color: P.creme},
  paper: {color: P.creme, surface: 'paper', ...MATTE},
  c_blue: {color: P.nachtblau}, c_green: {color: P.tuerkis}, c_amber: {color: P.sonnengelb}, c_orange: {color: P.magenta},
  c_magenta: {color: P.magenta}, terracotta: {color: P.gebranntesOrange}, red: {color: P.weinrot},
  mug: {color: P.tuerkis, ...CERAMIC}, pot_grey: {color: P.tannengruen, ...CERAMIC}, pot_white: {color: P.creme, ...CERAMIC},
  pot_yellow: {color: P.sonnengelb, ...CERAMIC}, leaf: {color: P.oliv}, leaf_dark: {color: P.tannengruen},
  brass: {...METAL}, bw_olive: {color: P.tannengruen}, bw_clay: {color: P.gebranntesOrange}, bw_blue: {color: P.nachtblau},
  bw_mustard: {color: P.sonnengelb}, bw_burgundy: {color: P.weinrot}, bw_cream: {color: P.creme}, bw_ink: {color: P.anthrazit},
  bw_oak: wood(P.nussholz, 'walnut'), bw_walnut: wood(P.nussholz, 'walnut'),
  // Block B (Rückwand): Schal, Globus, Modellauto, Kappe, Medaillenband
  bw_scarf_a: {color: SCARF_RED, ...CLOTH}, bw_scarf_b: {color: P.creme, ...CLOTH}, bw_globe_sea: {color: P.tuerkis, ...CERAMIC},
  bw_car: {color: P.weinrot, rough: .3, metal: .1}, bw_leaf_light: {color: LEAF_LIGHT}, bw_bloom_orange: {color: P.gebranntesOrange}, bw_bloom_magenta: {color: P.magenta},
  bw_bloom_yellow: {color: P.sonnengelb}, bw_cap: {color: P.sonnengelb, ...CLOTH}, bw_glass: {color: P.creme, rough: .08}, bw_ribbon: {color: P.magenta, ...CLOTH},
  shoe_strap: {color: P.sonnengelb, ...CLOTH}, shoe_rubber: {color: P.anthrazit, rough: .8},
  // R2 Schreibtisch
  key_amber: {color: P.bernstein, rough: .45}, key_magenta: {color: P.magenta, rough: .45}, phone_case: {color: P.nachtblau, rough: .55},
  notebook_cover: {color: P.weinrot, surface: 'fabric', rough: .8}, notebook_ribbon: {color: P.sonnengelb, ...CLOTH},
  desk_mat: {color: P.tannengruen, surface: 'fabric', ...CLOTH}, plate: {color: P.creme, ...CERAMIC},
  cookie: {color: P.bernstein, rough: .9}, cookie_chip: {color: P.espresso, rough: .9}, cable: {color: P.creme, rough: .5},
  calc_display: {color: LCD, rough: .3}, phone_lens: {color: P.anthrazit, ...CERAMIC},
  // R3
  cv_gold: {color: '#C9A24A', ...METAL}, file_box: {color: P.tannengruen, rough: .8}, coaster: {color: P.tannengruen, surface: 'fabric', ...CLOTH},
  open_book_cover: {color: P.nachtblau, surface: 'fabric', rough: .8}, reading_cover: {color: P.creme, rough: .8},
  // C1 Garderobe: Jacke gedecktes Grün (Wollstoff), Bündchen dunkler, Umhängetasche Leder
  coat_wool: {color: '#58665A', surface: 'fabric', ...CLOTH}, coat_trim: {color: P.tannengruen, surface: 'fabric', ...CLOTH},
  coat_leather: {color: P.kastanie, rough: .55},
};

// Übersprungen werden nur die Bildschirmflächen, die screens.js im Browser mit eigenem Material belegt
// (interactive_monitor_screen, interactive_phone_screen). Alle anklickbaren Dinge aus Blender (Tür, Easter Eggs,
// Notizbuchseite) bekommen Farbe und Maserung über ihre Regeln wie jedes andere Objekt.
export const skipsSurface = objectName => /^interactive_.*screen$/.test(objectName.replace(/\.?\d{3}$/, ''));

export function surfaceRule(objectName, materialName, {hasMap = false} = {}) {
  const name = objectName.replace(/\.?\d{3}$/, '');   // GLTFLoader macht aus keycap.004 keycap004
  for (const [pattern, material, spec] of OBJECT_RULES)
    if (pattern.test(name) && (!material || material === materialName)) return {key: `${pattern.source}@${material}`, ...spec};
  if (hasMap) return null;                       // Bilder, Buchetiketten: gemalt, bleiben wie sie sind
  const spec = MATERIAL_RULES[materialName];
  return spec ? {key: `mat:${materialName}`, ...spec} : null;
}

// ---------- Zeichnen (alles deterministisch) ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Modulationstexturen: 128 = Faktor 1. Dunkler wird zugleich wärmer (Blau fällt schneller), wie Lasur.
const tone = (f, a, warm = 1) => { const c = e => Math.max(0, Math.min(255, Math.round(128 * f ** (1 + (e - 1) * warm)))); return `rgba(${c(1)},${c(1.12)},${c(1.3)},${a})`; };
const neutral = (f, a) => tone(f, a, 0);   // Putz: hell/dunkel ohne Farbverschiebung (sonst wird Orange noch satter)
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function dataTexture(c, {repeat = true} = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 8;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t;
}
// Zeichnet eine Form so oft versetzt, dass die Kachel nahtlos ist.
function wrapped(w, h, x, y, r, draw) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h])
    if (x + ox + r > 0 && x + ox - r < w && y + oy + r > 0 && y + oy - r < h) draw(x + ox, y + oy);
}

// Holz: Maserung entlang der Breite, breite Lasurbahnen plus feine Linien, alles leicht weichgezeichnet.
function paintWood(w, h, {seed, bands, lines, dark, light, wobble, streaks}) {
  const [c, g] = canvas(w, h), R = rng(seed);
  g.fillStyle = tone(1, 1); g.fillRect(0, 0, w, h);
  const wave = (y, k, amp, phase, k2, amp2) => x => y + amp * Math.sin(2 * Math.PI * k * x / w + phase) + amp2 * Math.sin(2 * Math.PI * k2 * x / w + phase * 1.7);
  const strokeWave = (f, alpha, width, y) => {
    const k = 1 + Math.floor(R() * 3), k2 = 3 + Math.floor(R() * 5), amp = R() * wobble, amp2 = R() * wobble * .25, ph = R() * 6.3;
    for (const oy of [-h, 0, h]) {
      const yy = wave(y + oy, k, amp, ph, k2, amp2);
      g.strokeStyle = tone(f, alpha); g.lineWidth = width; g.beginPath();
      for (let x = 0; x <= w; x += 8) x ? g.lineTo(x, yy(x)) : g.moveTo(x, yy(x));
      g.stroke();
    }
  };
  g.filter = 'blur(3px)';
  for (let i = 0; i < bands; i++) strokeWave(R() < .55 ? 1 - dark * (.3 + .7 * R()) : 1 + light * (.3 + .7 * R()), .35 + .4 * R(), 6 + R() * h * .08, R() * h);
  g.filter = 'blur(.6px)';
  for (let i = 0; i < lines; i++) strokeWave(1 - dark * (.6 + .9 * R()), .25 + .45 * R(), .7 + R() * 1.6, R() * h);
  g.filter = 'blur(1.5px)';
  for (let i = 0; i < streaks; i++) {          // kurze Pinselzüge entlang der Maserung
    const x = R() * w, y = R() * h, len = 40 + R() * 220, f = R() < .5 ? 1 + light * .8 : 1 - dark * .6;
    wrapped(w, h, x + len / 2, y, len, (xx, yy) => { g.strokeStyle = tone(f, .12 + .12 * R()); g.lineWidth = 2 + R() * 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(xx - len / 2, yy); g.quadraticCurveTo(xx, yy + (R() - .5) * 6, xx + len / 2, yy + (R() - .5) * 4); g.stroke(); });
  }
  g.filter = 'none';
  return c;
}
// Putz: weiche Wolken und breite, kaum sichtbare Spachtelzüge.
function paintPlaster(w, h) {
  const [c, g] = canvas(w, h), R = rng(11);
  g.fillStyle = neutral(1, 1); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h, r = 40 + R() * 220, f = R() < .5 ? .9 + R() * .05 : 1.05 + R() * .05;
    wrapped(w, h, x, y, r, (xx, yy) => { const gr = g.createRadialGradient(xx, yy, 0, xx, yy, r); gr.addColorStop(0, neutral(f, .22)); gr.addColorStop(1, neutral(f, 0)); g.fillStyle = gr; g.fillRect(xx - r, yy - r, 2 * r, 2 * r); });
  }
  g.filter = 'blur(4px)';
  for (let i = 0; i < 140; i++) {
    const x = R() * w, y = R() * h, len = 80 + R() * 260, ang = R() * Math.PI, f = R() < .5 ? .95 : 1.05, width = 18 + R() * 50;
    wrapped(w, h, x, y, len, (xx, yy) => { g.strokeStyle = neutral(f, .12 + .1 * R()); g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2; g.moveTo(xx - dx, yy - dy); g.quadraticCurveTo(xx + dy * .2, yy - dx * .2, xx + dx, yy + dy); g.stroke(); });
  }
  g.filter = 'none';
  for (let i = 0; i < 4000; i++) { g.fillStyle = neutral(R() < .5 ? .9 : 1.08, .1); g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  return c;
}
// Gewebe: Leinwandbindung mit ungleichmäßigen Fäden und einzelnen dicken Stellen.
function paintWeave(w, h) {
  const [c, g] = canvas(w, h), R = rng(23), n = 48, s = w / n;
  const rows = Array.from({length: n}, () => .94 + R() * .12), cols = Array.from({length: n}, () => .94 + R() * .12);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const over = (i + j) % 2 === 0, f = over ? cols[i] * 1.04 : rows[j] * .97;
    g.fillStyle = tone(f, 1); g.fillRect(i * s, j * s, s + .5, s + .5);
    g.fillStyle = tone(.86, .45);   // Fadenrand
    if (over) { g.fillRect(i * s, j * s, s * .14, s); g.fillRect(i * s + s * .86, j * s, s * .14, s); } else { g.fillRect(i * s, j * s, s, s * .14); g.fillRect(i * s, j * s + s * .86, s, s * .14); }
  }
  g.filter = 'blur(1.2px)';
  for (let i = 0; i < 70; i++) {    // Noppen im Garn
    const y = Math.floor(R() * n) * s + s / 2, x = R() * w, len = s * (4 + R() * 12);
    wrapped(w, h, x, y, len, (xx, yy) => { g.strokeStyle = tone(R() < .5 ? 1.12 : .88, .45); g.lineWidth = s * .8; g.lineCap = 'round'; g.beginPath(); g.moveTo(xx - len / 2, yy); g.lineTo(xx + len / 2, yy); g.stroke(); });
  }
  g.filter = 'blur(.7px)'; g.drawImage(c, 0, 0); g.filter = 'none';
  return c;
}
// Wolle (R1, Teppich): dichte, weiche Noppen in leicht versetzten Reihen, dazwischen dunklere Täler; wirkt dick und flauschig.
function paintWool(w, h) {
  const [c, g] = canvas(w, h), R = rng(61), rows = 26, cols = 26, sy = h / rows, sx = w / cols;
  g.fillStyle = tone(.8, 1); g.fillRect(0, 0, w, h);
  g.filter = 'blur(1.4px)';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i + (j % 2) * .5 + (R() - .5) * .3) * sx, y = (j + (R() - .5) * .3) * sy, rx = sx * (.46 + R() * .12), ry = sy * (.5 + R() * .14);
    const f = .98 + R() * .14;
    wrapped(w, h, x, y, Math.max(rx, ry), (xx, yy) => {
      const gr = g.createRadialGradient(xx - rx * .2, yy - ry * .25, 0, xx, yy, Math.max(rx, ry));
      gr.addColorStop(0, tone(f * 1.1, 1)); gr.addColorStop(.65, tone(f * .98, 1)); gr.addColorStop(1, tone(.82, 0));
      g.fillStyle = gr; g.beginPath(); g.ellipse(xx, yy, rx, ry, (R() - .5) * .5, 0, 6.283); g.fill();
    });
  }
  g.filter = 'blur(.6px)';
  for (let i = 0; i < 900; i++) {   // einzelne Fasern
    const x = R() * w, y = R() * h, len = 3 + R() * 8, a = R() * 6.3;
    wrapped(w, h, x, y, len, (xx, yy) => { g.strokeStyle = tone(R() < .5 ? 1.12 : .86, .3); g.lineWidth = .6 + R() * .6; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + Math.cos(a) * len, yy + Math.sin(a) * len); g.stroke(); });
  }
  g.filter = 'none';
  return c;
}
// Papier: leichte Wolken und kurze Fasern.
function paintPaper(w, h) {
  const [c, g] = canvas(w, h), R = rng(31);
  g.fillStyle = tone(1, 1); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    const x = R() * w, y = R() * h, r = 20 + R() * 90, f = R() < .5 ? .96 : 1.04;
    wrapped(w, h, x, y, r, (xx, yy) => { const gr = g.createRadialGradient(xx, yy, 0, xx, yy, r); gr.addColorStop(0, tone(f, .3)); gr.addColorStop(1, tone(f, 0)); g.fillStyle = gr; g.fillRect(xx - r, yy - r, 2 * r, 2 * r); });
  }
  for (let i = 0; i < 2600; i++) {
    const x = R() * w, y = R() * h, len = 4 + R() * 22, a = R() * 6.3, f = R() < .6 ? .9 : 1.07;
    wrapped(w, h, x, y, len, (xx, yy) => { g.strokeStyle = tone(f, .14 + .12 * R()); g.lineWidth = .5 + R() * .7; g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + Math.cos(a + 1) * len * .5, yy + Math.sin(a + 1) * len * .5, xx + Math.cos(a) * len, yy + Math.sin(a) * len); g.stroke(); });
  }
  return c;
}
// Großflächige, glatte Unruhe gegen sichtbare Wiederholung (kachelbares Wertrauschen).
function paintMacro(size) {
  const [c, g] = canvas(size, size), R = rng(47), img = g.createImageData(size, size);
  const octave = (n, amp) => { const v = Array.from({length: n * n}, () => R()); return (x, y) => {
    const fx = x / size * n, fy = y / size * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const at = (i, j) => v[((j % n + n) % n) * n + ((i % n + n) % n)], s = t => t * t * (3 - 2 * t);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * s(tx), b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * s(tx);
    return (a + (b - a) * s(ty) - .5) * amp; }; };
  const layers = [octave(3, 1), octave(6, .5), octave(12, .25)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = 128 + 120 * layers.reduce((sum, f) => sum + f(x, y), 0), i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v)); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

// ---------- Gebrauchsspuren an festen Stellen (Weltkoordinaten, von oben projiziert) ----------
// Kanal R: heller/abgegriffen (auch matter), Kanal G: dunkler (nur auf Oberseiten).
function decalCanvas(rect, pxPerMeter) {
  const w = Math.round(rect.size.x * pxPerMeter), h = Math.round(rect.size.y * pxPerMeter), [c, g] = canvas(w, h);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const at = (x, z) => [(x - rect.min.x) * pxPerMeter, (z - rect.min.y) * pxPerMeter];
  return {c, g, w, h, at, k: pxPerMeter};
}
function deskDecal(rect, free, kbx = .02, mousex = .52) {
  const d = decalCanvas(rect, 512), {g, w, h, at, k} = d, R = rng(5);
  const img = g.getImageData(0, 0, w, h);
  const [, front] = at(0, rect.min.y + rect.size.y - .01);   // Vorderkante der Platte (Rechteck ist 1 cm größer)
  const arms = x => Math.exp(-(((x - kbx) / .42) ** 2)) * .85 + Math.exp(-(((x - mousex) / .16) ** 2)) * .45;   // Tastatur, Maus
  for (let y = Math.max(0, Math.floor(front - .045 * k)); y < h; y++) for (let x = 0; x < w; x++) {
    const wx = rect.min.x + x / k, dist = Math.max(0, front - y) / k;   // Meter bis zur Kante
    const edge = Math.exp(-dist / .012) * .8 + Math.exp(-dist / .03) * .2;
    const noise = .65 + .35 * Math.sin(wx * 61 + Math.sin(wx * 23) * 2) * Math.sin(wx * 17.3 + 1.1);
    const v = Math.min(1, (.25 + arms(wx)) * edge * noise);
    img.data[(y * w + x) * 4] = Math.round(255 * v);
  }
  // Tassenränder: ein ganzer, ein halber; ungleichmäßig dick, innen ein Hauch.
  const rings = [[free[0].x, free[0].z, .041, 6.3, .9], [free[1].x, free[1].z, .039, 3.4, .6]];
  for (const [cx, cz, r, arc, amount] of rings) {
    const [px, py] = at(cx, cz), rp = r * k, start = R() * 6.3;
    for (let y = Math.floor(py - rp - 6); y < py + rp + 6; y++) for (let x = Math.floor(px - rp - 6); x < px + rp + 6; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const dx = x - px, dy = y - py, dist = Math.hypot(dx, dy), ang = (Math.atan2(dy, dx) - start + 12.6) % 6.283;
      const along = ang < arc ? Math.min(1, ang / .4, (arc - ang) / .4) : 0;
      const thick = 1.8 + .9 * Math.sin(ang * 2 + 1), line = Math.exp(-(((dist - rp) / thick) ** 2));
      const v = (line * (.55 + .45 * Math.sin(ang * 3)) + (dist < rp ? .06 : 0)) * along * amount;
      const i = (y * w + x) * 4 + 1; img.data[i] = Math.min(255, img.data[i] + Math.round(255 * v));
    }
  }
  g.putImageData(img, 0, 0);
  return d.c;
}
function floorDecal(rect, chair) {
  const d = decalCanvas(rect, 340), {g, at, k} = d, R = rng(9);
  g.globalCompositeOperation = 'lighter';
  // Laufspur: weicher, fleckiger Bereich, wo man vor dem Tisch steht und der Stuhl rollt.
  for (let i = 0; i < 260; i++) {
    const x = chair.x + (R() - .5) * 1.2, z = chair.z - .02 + (R() - .6) * .4, [px, py] = at(x, z), r = (.04 + R() * .12) * k;
    const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(255,0,0,.11)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  // Feine Kratzer der Stuhlrollen: kurze Bögen um den Sitzplatz.
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const r = .18 + R() * .4, a0 = R() * 6.3, len = .15 + R() * .5, [cx, cy] = at(chair.x - .3 + R() * .6, chair.z + .1 + R() * .2);
    g.strokeStyle = `rgba(255,0,0,${.25 + R() * .35})`; g.lineWidth = .7 + R() * .6;
    g.beginPath(); g.arc(cx, cy, r * k, a0, a0 + len); g.stroke();
  }
  return d.c;
}
function rugDecal(rect, chair) {
  const d = decalCanvas(rect, 200), {g, at, k} = d, R = rng(13);
  g.globalCompositeOperation = 'lighter';
  const spots = [[chair.x, rect.min.y + .3, .4, .22, 160], [0, rect.min.y + .25, .55, .2, 90], [rect.min.x + rect.size.x * .6, rect.min.y + rect.size.y * .6, .5, .3, 60]];
  for (const [cx, cz, rx, rz, count] of spots) for (let i = 0; i < count; i++) {
    const [px, py] = at(cx + (R() - .5) * 2 * rx, cz + (R() - .5) * 2 * rz), r = (.03 + R() * .09) * k;
    const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(255,0,0,.08)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  return d.c;
}

// Zettel an der Pinnwand: vergilbt, einer mit Eselsohr (Ecke ausgeschnitten, Lasche umgeklappt).
function agePaper(map, {dogEar, seed}) {
  const src = map.image, [c, g] = canvas(src.width, src.height), w = c.width, h = c.height, R = rng(seed);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'multiply';
  const edge = g.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .75);
  edge.addColorStop(0, 'rgba(240,222,176,.4)'); edge.addColorStop(1, 'rgba(204,162,92,.7)');
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) { const x = R() * w, y = R() * h, r = 8 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(190,140,70,.35)'); gr.addColorStop(1, 'rgba(190,140,70,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.globalCompositeOperation = 'source-over';
  if (dogEar) {
    const s = w * .2, [x0, y0, sx, sy] = dogEar === 'tr' ? [w, 0, -1, 1] : [w, h, -1, -1];
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + sx * s, y0); g.lineTo(x0, y0 + sy * s); g.fill(); g.restore();
    g.fillStyle = 'rgba(70,45,20,.25)'; g.beginPath(); g.moveTo(x0 + sx * s, y0); g.lineTo(x0 + sx * s * 1.06, y0 + sy * s * 1.06); g.lineTo(x0, y0 + sy * s); g.fill();   // Schatten
    g.fillStyle = '#d9c39a'; g.beginPath(); g.moveTo(x0 + sx * s, y0); g.lineTo(x0 + sx * s, y0 + sy * s); g.lineTo(x0, y0 + sy * s); g.fill();          // Rückseite der Lasche
    g.strokeStyle = 'rgba(120,90,50,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + sx * s, y0); g.lineTo(x0, y0 + sy * s); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = map.flipY; t.anisotropy = 8; return t;
}

// ---------- Shader ----------
const SURF_PARS = /* glsl */`
varying vec3 vSurfPos; varying vec3 vSurfNrm;
uniform sampler2D surfMap, surfMacro; uniform vec2 surfScale; uniform float surfStrength, surfMacroAmount;
#ifdef SURF_DECAL
uniform sampler2D surfDecal; uniform vec4 surfDecalRect; uniform vec3 surfDecalAmount;
#endif
float surfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 surfTex(vec2 uv) { return texture2D(surfMap, uv * surfScale).rgb * 2.0; }
#ifdef SURF_PLANKS
${PARKETT_GLSL}
// R1 (G1): Fischgrät-Parkett statt Dielen. Jeder Stab nimmt einen eigenen Ausschnitt der Maserung (entlang des Stabs),
// eigenen Ton zwischen Honig und Kastanie; feine dunkle Fugen, deren Kontrast mit der Pixelgröße ausblendet (fwidth).
vec3 surfPlanks(vec3 p) {
  float vertical;
  vec4 s = pkHerringbone(p.xz, vertical);
  vec2 id = s.zw + vec2(vertical * 37.0, 0.0);
  float h1 = surfHash(id + 0.31), h2 = surfHash(id.yx + 7.7), h3 = surfHash(id * 1.37 + 3.3);
  vec3 c = texture2D(surfMap, vec2(s.x * surfScale.x * 1.6 + h1 * 5.17, (s.y + h2 * 3.0) * surfScale.y * 1.6)).rgb * 2.0;
  float px = max(fwidth(p.x), fwidth(p.z));
  float near = pkJointContrast(px);
  // Ton je Stab: Honig (hell, gelber) bis Kastanie (dunkler, röter); in der Ferne gemittelt, damit nichts flimmert.
  float tone = mix(0.5, h3, near * 0.85 + 0.15);
  c *= mix(vec3(0.90, 0.88, 0.86), vec3(1.10, 1.12, 1.13), tone);
  float side = min(s.y, PK_W - s.y), end = min(s.x, PK_W * PK_N - s.x);
  float w = 0.0011 + px * 0.5;
  float joint = max(1.0 - smoothstep(0.0, w, side), (1.0 - smoothstep(0.0, w, end)) * 0.9);
  // leichte Fase: Stabkante etwas dunkler als die Mitte (nah sichtbar, fern weg)
  float bevel = (1.0 - smoothstep(0.0, 0.006, min(side, end))) * 0.06;
  c *= 1.0 - (joint * 0.55 + bevel) * near;
  return c;
}
#endif
`;
const SURF_FRAGMENT = /* glsl */`
float surfWear = 0.0;
{
  vec3 p = vSurfPos, sn = normalize(vSurfNrm);
  vec3 bw = pow(abs(sn), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
#if defined(SURF_GRAIN_Y)
  vec2 ux = p.yz, uy = p.xz, uz = p.yx;
#elif defined(SURF_GRAIN_Z)
  vec2 ux = p.zy, uy = p.zx, uz = p.xy;
#else
  vec2 ux = p.zy, uy = p.xz, uz = p.xy;
#endif
#ifdef SURF_PLANKS
  vec3 m = surfPlanks(p);
#else
  vec3 m = surfTex(ux) * bw.x + surfTex(uy) * bw.y + surfTex(uz) * bw.z;
#endif
  float macro = texture2D(surfMacro, ux * 0.23).r * bw.x + texture2D(surfMacro, uy * 0.23).r * bw.y + texture2D(surfMacro, uz * 0.23).r * bw.z;
  diffuseColor.rgb *= mix(vec3(1.0), m, surfStrength) * (1.0 + (macro - 0.5) * 2.0 * surfMacroAmount);
#ifdef SURF_DECAL
  vec2 duv = (p.xz - surfDecalRect.xy) / surfDecalRect.zw;
  if (all(greaterThan(duv, vec2(0.0))) && all(lessThan(duv, vec2(1.0)))) {
    vec4 d = texture2D(surfDecal, duv);
    float lighten = d.r * surfDecalAmount.x, darken = d.g * surfDecalAmount.y * bw.y * step(0.0, sn.y);
    vec3 worn = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.3) * 1.45 + 0.02;
    diffuseColor.rgb = mix(diffuseColor.rgb, worn, lighten) * (1.0 - darken);
    surfWear = lighten * surfDecalAmount.z;
  }
#endif
}
`;
function surfShader(shader, cfg) {
  Object.assign(shader.uniforms, cfg.uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSurfPos; varying vec3 vSurfNrm;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvSurfPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vSurfNrm = mat3(modelMatrix) * objectNormal;');
  shader.fragmentShader = cfg.defines + shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SURF_PARS}`)
    .replace('#include <map_fragment>', `#include <map_fragment>\n${SURF_FRAGMENT}`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, surfWear);');
}

const worldBox = o => new THREE.Box3().setFromObject(o);
// Tassenränder dort, wo auf der Platte Platz ist (gemessen): rechts neben der Uhr und vorne zwischen Tastatur und Uhr.
// R2: vorne zwischen Unterlage und Uhr ist es jetzt eng; der zweite Rand liegt vorne rechts neben der Unterlage.
function ringSpots(desk, mug) {
  return [{x: Math.min(desk.max.x - .1, mug.x + .25), z: mug.z + .3}, {x: mug.x - .09, z: desk.max.z - .06}];
}
function decalRect(box, pad) { return {min: new THREE.Vector2(box.min.x - pad, box.min.z - pad), size: new THREE.Vector2(box.max.x - box.min.x + 2 * pad, box.max.z - box.min.z + 2 * pad)}; }

// Wendet Farben, Oberflächen, Spuren und Glanz (Rauheit/Metallwert) an. Muss nach createBakedLight laufen (hängt sich an dessen Shader).
export function applySurfaces(model, level = 3) {
  const t0 = performance.now();
  model.updateMatrixWorld(true);
  const get = name => model.getObjectByName(name);
  const desk = worldBox(get('desk_top')), mug = worldBox(get('mug')).getCenter(new THREE.Vector3());
  // Sitzplatz = vor der Tastatur (der Stuhl steht gerade zur Seite gerollt); dort entstehen Lauf- und Rollspuren.
  const rug = worldBox(get('woven_rug')), seat = {x: worldBox(get('keyboard')).getCenter(new THREE.Vector3()).x, z: desk.max.z};
  const textures = {
    plaster: dataTexture(paintPlaster(1024, 1024)),
    amber: dataTexture(paintWood(1024, 512, {seed: 1, bands: 34, lines: 70, dark: .16, light: .1, wobble: 9, streaks: 90})),
    chestnut: dataTexture(paintWood(1024, 512, {seed: 2, bands: 40, lines: 150, dark: .22, light: .1, wobble: 6, streaks: 120})),
    walnut: dataTexture(paintWood(512, 512, {seed: 3, bands: 30, lines: 110, dark: .3, light: .16, wobble: 12, streaks: 60})),
    weave: dataTexture(paintWeave(512, 512)),
    wool: dataTexture(paintWool(512, 512)),
    paper: dataTexture(paintPaper(512, 512)),
  };
  const macro = dataTexture(paintMacro(256));
  const deskRect = decalRect(desk, .01), floorRect = {min: new THREE.Vector2(-1.6, -2.8), size: new THREE.Vector2(3.2, 1.6)}, rugRect = decalRect(rug, .005);
  const decals = {
    desk: {rect: deskRect, map: dataTexture(deskDecal(deskRect, ringSpots(desk, mug), seat.x, worldBox(get('mouse')).getCenter(new THREE.Vector3()).x), {repeat: false}), amount: [.7, .5, .9]},
    floor: {rect: floorRect, map: dataTexture(floorDecal(floorRect, seat), {repeat: false}), amount: [.6, 0, .6]},
    rug: {rect: rugRect, map: dataTexture(rugDecal(rugRect, seat), {repeat: false}), amount: [.5, 0, 0]},
  };
  const tPaint = performance.now() - t0;

  // Farbprobe Rückwand: ?wand=B5622E überschreibt den Ton nur zum Vergleichen.
  const wandParam = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wand');
  const wallTest = /^[0-9a-fA-F]{6}$/.test(wandParam || '') ? `#${wandParam}` : null;
  const cache = new Map(), unmatched = new Set();
  const axis = o => { const s = worldBox(o).getSize(new THREE.Vector3()); return s.y >= s.x && s.y >= s.z ? 'Y' : s.z > s.x ? 'Z' : 'X'; };
  model.traverse(o => {
    if (!o.isMesh || !o.material?.isMeshStandardMaterial || skipsSurface(o.name)) return;
    const base = o.material, rule = surfaceRule(o.name, base.name, {hasMap: !!base.map});
    if (!rule) { if (!base.map && !base.emissiveMap && !/glow|fairy|lamp_shade|sconce_shade|globe|screen|term_text|clock_face|alps|lake|pine|shore/.test(base.name)) unmatched.add(base.name); return; }
    const surface = level >= 2 && rule.surface && SURFACES[rule.surface], grain = surface && /amber|chestnut|walnut/.test(rule.surface) ? axis(o) : '';
    const key = `${base.uuid}|${rule.key}|${grain}`;
    if (!cache.has(key)) {
      const m = base.clone();
      if (rule.color) { m.color.set(rule.color); m.map = null; }
      if (wallTest && /^wall_back$/.test(o.name)) m.color.set(wallTest);
      if (rule.rough !== undefined) m.roughness = rule.rough;
      if (rule.metal !== undefined) m.metalness = rule.metal;
      if (surface) {
        const decal = level >= 3 && rule.decal && decals[rule.decal];
        const defines = [`#define SURF_GRAIN_${grain || 'X'}`, rule.surface === 'planks' && '#define SURF_PLANKS', decal && '#define SURF_DECAL'].filter(Boolean).join('\n') + '\n';
        const uniforms = {surfMap: {value: textures[surface.tex]}, surfMacro: {value: macro}, surfScale: {value: new THREE.Vector2(1 / surface.size[0], 1 / surface.size[1])},
          surfStrength: {value: surface.strength}, surfMacroAmount: {value: surface.macro}};
        if (decal) Object.assign(uniforms, {surfDecal: {value: decal.map}, surfDecalRect: {value: new THREE.Vector4(decal.rect.min.x, decal.rect.min.y, decal.rect.size.x, decal.rect.size.y)}, surfDecalAmount: {value: new THREE.Vector3(...decal.amount)}});
        const prev = base.onBeforeCompile, prevKey = base.customProgramCacheKey();
        const cfg = {uniforms, defines};
        m.onBeforeCompile = (shader, renderer) => { prev.call(m, shader, renderer); surfShader(shader, cfg); };
        m.customProgramCacheKey = () => `${prevKey}|surf|${defines}`;
      } else if (base.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
        const prev = base.onBeforeCompile, prevKey = base.customProgramCacheKey();
        m.onBeforeCompile = prev; m.customProgramCacheKey = () => prevKey;
      }
      cache.set(key, m);
    }
    o.material = cache.get(key);
  });

  // Zettel an der Pinnwand vergilben; Notizzettel mit Eselsohr.
  const aged = new Map();
  if (level >= 3) for (const [name, dogEar, seed] of [['bw_art_notes', 'tr', 1], ['bw_art_memo', null, 2], ['bw_art_ticket', 'br', 3]]) {
    const o = get(name); if (!o?.material?.map) continue;
    if (!aged.has(o.material)) {
      const m = o.material.clone(); m.map = agePaper(o.material.map, {dogEar, seed}); if (dogEar) m.alphaTest = .5;
      if (o.material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) { const prevKey = o.material.customProgramCacheKey(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = () => prevKey; }
      aged.set(o.material, m);
    }
    o.material = aged.get(o.material);
  }

  const list = [...Object.values(textures), macro, ...Object.values(decals).map(d => d.map)];
  const bytes = list.reduce((sum, t) => sum + t.image.width * t.image.height * 4 * 4 / 3, 0);
  const info = {ms: Math.round(performance.now() - t0), paintMs: Math.round(tPaint), textures: list.map(t => `${t.image.width}x${t.image.height}`), gpuMB: +(bytes / 2 ** 20).toFixed(1), materials: cache.size, unmatched: [...unmatched]};
  return info;
}
