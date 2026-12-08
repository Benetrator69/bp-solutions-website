import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {APP_ICONS} from './site-config.js';
import {PROJECTS, SIDE_ITEMS, LAYOUT, clockText, minuteKey, nameLines, iconSource, rng, ridgeline, inside} from './desktop-logic.js';

test('vier Projekte in fester Reihenfolge, je Farbe aus der Palette, Zeichen und 2 bis 3 neutrale Sätze', () => {
  assert.deepEqual(PROJECTS.map(p => p.name), ['Marie', 'FitWake', 'Stundenaufzeichnung', 'LernApp']);
    for (const p of PROJECTS) {
    assert.match(p.id, /^[a-z]+$/);
    assert.ok(p.glyph);
    const sentences = p.info.split(/(?<=\.)\s+/).filter(Boolean);
    assert.ok(sentences.length >= 2 && sentences.length <= 3, p.name);
    assert.doesNotMatch(p.info, /\b(du|dich|dir|Sie|Ihnen)\b/);          // neutral, nur der Chat duzt
  }
  assert.match(PROJECTS[0].info, /Einnahmen-Ausgaben-Rechnung/);
  assert.equal(PROJECTS[0].status, 'Erhältlich');
});

test('Randsymbole: Lebenslauf, Leseliste und Kontakt zielen auf Register-IDs, schlichte Version ist ein Link, Projekte öffnet das Fenster', () => {
  assert.deepEqual(SIDE_ITEMS.map(s => s.name), ['Lebenslauf', 'Leseliste', 'Kontakt', 'Schlichte Version', 'Projekte']);
  assert.deepEqual(SIDE_ITEMS.map(s => s.thing), ['cv', 'reading_list', 'contact', undefined, undefined]);
  assert.equal(SIDE_ITEMS[3].link, 'simple');
  assert.equal(SIDE_ITEMS[4].window, true);
});

test('Anordnung: Randsymbole liegen im Bild über der Leiste (Browserfenster: browser-logic.test.js)', () => {
  const screen = {x: 0, y: 0, w: LAYOUT.w, h: LAYOUT.h - LAYOUT.bar};
  for (const s of LAYOUT.side) assert.ok(inside(s, screen));
  // Symbole überlappen nicht und haben Platz für zwei Zeilen Beschriftung (screen-desktop.js: erste Grundlinie icon + 30)
  LAYOUT.side.forEach((s, i) => {
    if (i) assert.ok(s.y >= LAYOUT.side[i - 1].y + LAYOUT.side[i - 1].h, `Symbol ${i} überlappt`);
    assert.ok(s.icon + 30 + LAYOUT.type.side + 4 + 6 <= s.h, `Symbol ${i}: Beschriftung passt nicht`);
  });
});

test('Uhr: Stunden und Minuten zweistellig; Minutenschlüssel ändert sich nur mit der Minute', () => {
  assert.equal(clockText(new Date(2026, 10, 18, 9, 5, 59)), '09:05');
  assert.equal(minuteKey(new Date(2026, 10, 18, 9, 5, 1)), minuteKey(new Date(2026, 10, 18, 9, 5, 59)));
  assert.notEqual(minuteKey(new Date(2026, 10, 18, 9, 5)), minuteKey(new Date(2026, 10, 18, 9, 6)));
});

test('nameLines: lange Namen umbrechen wie im Dateifenster, kurze bleiben einzeilig', () => {
  assert.deepEqual(nameLines('Marie'), ['Marie']);
  assert.deepEqual(nameLines('Stundenaufzeichnung'), ['Stunden-', 'aufzeichnung']);
  assert.deepEqual(nameLines('Schlichte Version'), ['Schlichte', 'Version']);
});

test('iconSource: Pfad aus der Konfiguration, sonst Platzhalter (null)', () => {
  assert.equal(iconSource('marie', {marie: '/icons/marie.png'}), '/icons/marie.png');
  assert.equal(iconSource('fitwake', {marie: '/icons/marie.png'}), null);
  assert.equal(iconSource('lernapp', undefined), null);
});

test('rng und ridgeline: gleich bei gleichem Startwert, Grat bleibt im Band', () => {
  const a = rng(7), b = rng(7);
  assert.equal(a(), b());
  const line = ridgeline(3, {width: 1280, base: 300, amp: 80, steps: 64});
  assert.equal(line.length, 65);
  assert.equal(line[0][0], 0);
  assert.equal(line.at(-1)[0], 1280);
  assert.ok(line.every(([, y]) => y >= 220 && y <= 380));
  assert.deepEqual(line, ridgeline(3, {width: 1280, base: 300, amp: 80, steps: 64}));
});

// Echte App-Icons und Farben daraus (Marie petrol, FitWake orange, Stunden messing, LernApp blau)
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const hue = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1;
  const k = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return k * 60; };

test('jede App hat ein echtes Icon (192 und 384 px WebP in web/public und site/assets), Pfad in APP_ICONS', () => {
  for (const p of PROJECTS) {
    const src = APP_ICONS[p.id];
    assert.match(src, /^\/app-icons\/[a-z]+-192\.webp$/, p.id);
    for (const dir of ['../public', '../../site/assets']) {
      for (const size of [192, 384]) {
        const file = new URL(`${dir}${src.replace('192', size)}`, import.meta.url);
        assert.ok(fs.existsSync(file) && fs.statSync(file).size > 500, `${p.id} ${size} in ${dir}`);
      }
    }
  }
});

test('Appfarben stammen aus den Icons: Farbton passt, Text auf der Farbe hat mindestens 4,5:1', () => {
  const range = {marie: [170, 210], fitwake: [15, 35], stunden: [30, 45], lernapp: [210, 225]};
  for (const p of PROJECTS) {
    const [lo, hi] = range[p.id], h = hue(p.color);
    assert.ok(h >= lo && h <= hi, `${p.id} Farbton ${Math.round(h)}`);
    assert.ok(contrast(p.color, p.ink) >= 4.5, `${p.id} Kontrast ${contrast(p.color, p.ink).toFixed(2)}`);
  }
});
