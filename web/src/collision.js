// N1: Gehen ohne Wege durch Möbel und Wände. Hindernisse sind Grundriss-Rechtecke (x/z) aus den Bounding-Boxes der
// Objekte im GLB (nach Namen, beim Laden berechnet), um den Kamera-Radius vergrößert. Bewegung in kleinen Teilschritten
// (kein Durchtunneln), bei Kontakt Gleiten entlang der Kante (erst x und z getrennt, sonst stehen bleiben).
export const CAMERA_RADIUS = 0.22;
// Namen im GLB (Rechteckraum, Stand R4): Schreibtisch, Stuhl, Regal links (Korpus, Kiste), Schubladenschrank rechts, Bank der
// Leseecke, große Monstera. Die Wände begrenzen über boundsFromWalls.
export const OBSTACLE_NAMES = ['desk', 'chair', 'shelf_body', 'shelf_box', 'drawers', 'reading_bench', 'plant_monstera'];
const STEP = 0.04;   // Meter je Teilschritt

/** @typedef {{minX:number, maxX:number, minZ:number, maxZ:number}} Rect */
const r9 = v => Math.round(v * 1e9) / 1e9;
export const inflate = (r, by) => ({minX: r9(r.minX - by), maxX: r9(r.maxX + by), minZ: r9(r.minZ - by), maxZ: r9(r.maxZ + by)});
export const insideAny = (p, rects) => rects.some(r => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const inBounds = (p, b) => ({x: clamp(p.x, b.minX, b.maxX), z: clamp(p.z, b.minZ, b.maxZ)});

// Raum: innere Wandflächen minus Abstand.
export function boundsFromWalls({left, right, back, front}, margin) {
  const r = v => Math.round(v * 1e6) / 1e6;
  return {minX: r(left.maxX + margin), maxX: r(right.minX - margin), minZ: r(back.maxZ + margin), maxZ: r(front.minZ - margin)};
}

/** @param {{x:number,z:number}} from @param {{x:number,z:number}} to @param {Rect[]} rects (schon vergrößert) @param {Rect} bounds */
export function moveWithSlide(from, to, all, bounds) {
  let p = inBounds(from, bounds);
  // Steckt der Startpunkt schon in einem Hindernis (fester Standpunkt), darf er nur hinaus: Bewegungen, die tiefer führen, zählen
  // als blockiert (gemessen am Abstand zur nächsten Kante).
  const stuck = all.filter(r => insideAny(p, [r]));
  const rects = all.filter(r => !stuck.includes(r));
  const depth = q => Math.max(0, ...stuck.map(r => Math.min(q.x - r.minX, r.maxX - q.x, q.z - r.minZ, r.maxZ - q.z)));
  const blocked = (q, from) => insideAny(q, rects) || depth(q) > depth(from) + 1e-12;
  const target = inBounds(to, bounds);
  const dist = Math.hypot(target.x - p.x, target.z - p.z);
  const n = Math.max(1, Math.ceil(dist / STEP));
  const sx = (target.x - p.x) / n, sz = (target.z - p.z) / n;
  for (let i = 0; i < n; i++) {
    const both = {x: p.x + sx, z: p.z + sz};
    if (!blocked(both, p)) { p = both; continue; }
    const onlyX = {x: p.x + sx, z: p.z};
    if (sx && !blocked(onlyX, p)) { p = onlyX; continue; }
    const onlyZ = {x: p.x, z: p.z + sz};
    if (sz && !blocked(onlyZ, p)) { p = onlyZ; continue; }
  }
  return snap(p, to, bounds);
}
// Ohne Hindernis auf dem Weg: genau das Ziel (keine Rundungsreste aus den Teilschritten).
function snap(p, to, bounds) {
  const t = inBounds(to, bounds);
  return Math.abs(p.x - t.x) < 1e-9 && Math.abs(p.z - t.z) < 1e-9 ? t : {x: +p.x.toFixed(9), z: +p.z.toFixed(9)};
}
