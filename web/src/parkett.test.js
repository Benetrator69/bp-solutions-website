import test from 'node:test';
import assert from 'node:assert/strict';
import {herringbone, jointContrast, PARKETT} from './parkett.js';

const W = PARKETT.width, L = PARKETT.length;
const grid = (n, step, f) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) f(-1.3 + i * step, -2.1 + j * step); };

test('Stäbe 7 × 42 cm (Länge ein ganzes Vielfaches der Breite, sonst schließt das Fischgrät nicht)', () => {
  assert.equal(W, .07);
  assert.equal(L, .42);
  assert.ok(Math.abs(L / W - Math.round(L / W)) < 1e-9);
});

test('jeder Punkt liegt in genau einem Stab, Stabkoordinaten innerhalb des Stabs', () => {
  grid(60, .0371, (x, z) => {
    const s = herringbone(x, z);
    assert.ok(s.along >= 0 && s.along < L + 1e-9, `along ${s.along}`);
    assert.ok(s.across >= 0 && s.across < W + 1e-9, `across ${s.across}`);
    assert.ok(Number.isInteger(s.id[0]) && Number.isInteger(s.id[1]));
  });
});

test('Stabkoordinaten bilden den Ort zurück (keine Lücken, keine Überlappung)', () => {
  // Gleiche Stab-ID heißt gleicher Stab: aus Ursprung und Richtung des Stabs muss sich der Punkt ergeben.
  const origins = new Map();
  grid(70, .0293, (x, z) => {
    const s = herringbone(x, z);
    const ox = x - s.dirAlong[0] * s.along - s.dirAcross[0] * s.across;
    const oz = z - s.dirAlong[1] * s.along - s.dirAcross[1] * s.across;
    const key = `${s.vertical}|${s.id}`;
    if (!origins.has(key)) origins.set(key, [ox, oz]);
    const [px, pz] = origins.get(key);
    assert.ok(Math.hypot(px - ox, pz - oz) < 1e-6, `Stab ${key} hat zwei Ursprünge`);
  });
  // Fläche je Stab: bei feinem Raster ungefähr W·L
  const counts = new Map(), step = .004, n = 400;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const s = herringbone(i * step, j * step), key = `${s.vertical}|${s.id}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const area = (n * step) ** 2, perStick = W * L / step ** 2;
  const full = [...counts.values()].filter(c => c > perStick * .98);
  // ganze Stäbe passen höchstens so oft hinein, wie die Fläche reicht; angeschnittene am Rand kommen dazu
  assert.ok(full.length > 20 && full.length <= area / (W * L), `${full.length} ganze Stäbe`);
  assert.ok(counts.size >= area / (W * L), `${counts.size} Stäbe`);
  for (const c of full) assert.ok(c < perStick * 1.03, `Stab zu groß: ${c} statt ${perStick}`);
});

test('90-Grad-Fischgrät, diagonal zum Raum: zwei Stabrichtungen, je 45 Grad zu den Wänden', () => {
  const dirs = new Set();
  grid(30, .053, (x, z) => {
    const s = herringbone(x, z);
    const [ax, az] = s.dirAlong;
    assert.ok(Math.abs(Math.abs(ax) - Math.SQRT1_2) < 1e-9 && Math.abs(Math.abs(az) - Math.SQRT1_2) < 1e-9);
    assert.ok(Math.abs(ax * s.dirAcross[0] + az * s.dirAcross[1]) < 1e-9);
    dirs.add(`${Math.sign(ax)}${Math.sign(az)}`);
  });
  assert.equal(dirs.size, 2);
});

test('Nachbarn an einer Fuge gehören zu verschiedenen Stäben, im Stab zum selben', () => {
  const s = herringbone(.31, -.77);
  const [ax, az] = s.dirAlong, [cx, cz] = s.dirAcross;
  const inside = herringbone(.31 + ax * (L / 2 - s.along) * .5 + cx * (W / 2 - s.across) * .5, -.77 + az * (L / 2 - s.along) * .5 + cz * (W / 2 - s.across) * .5);
  assert.deepEqual([inside.vertical, ...inside.id], [s.vertical, ...s.id]);
  const across = herringbone(.31 + cx * (W - s.across + .005), -.77 + cz * (W - s.across + .005));
  assert.notDeepEqual([across.vertical, ...across.id], [s.vertical, ...s.id]);
});

test('Fugen verschwinden in der Ferne (kein Flimmern), nah voller Kontrast', () => {
  assert.equal(jointContrast(.0005), 1);              // nah: ein Pixel deckt 0,5 mm
  assert.ok(jointContrast(.004) < 1 && jointContrast(.004) > 0);
  assert.equal(jointContrast(.012), 0);               // fern: ein Pixel deckt mehr als ein Sechstel der Stabbreite
  let last = 1;
  for (let f = 0; f < .02; f += .0005) { const c = jointContrast(f); assert.ok(c <= last + 1e-12); last = c; }
});

test('Farben: Honig bis Kastanie, dunkler als die Bernstein-Tischplatte', () => {
  const lum = hex => { const v = parseInt(hex.slice(1), 16); return .2126 * (v >> 16) + .7152 * ((v >> 8) & 255) + .0722 * (v & 255); };
  assert.ok(lum(PARKETT.honey) > lum(PARKETT.chestnut));
  assert.ok(lum(PARKETT.honey) < lum('#C98A3C'));
  assert.ok(lum(PARKETT.base) <= lum(PARKETT.honey) && lum(PARKETT.base) >= lum(PARKETT.chestnut));
});
