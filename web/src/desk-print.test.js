import test from 'node:test';
import assert from 'node:assert/strict';
import {CHEATSHEET, NOTE_LINE} from './desk-print.js';

test('Spickzettel: eigener Titel und alle verlangten Funktionsgruppen', () => {
  assert.equal(CHEATSHEET.title, 'EXCEL SPICKZETTEL');
  const all = CHEATSHEET.boxes.flatMap(b => b.rows.map(r => r[0])).join(' ');
  for (const f of ['SUMME', 'MITTELWERT', 'ANZAHL', 'WENN', 'SVERWEIS', 'XVERWEIS', 'INDEX', 'VERGLEICH', 'LINKS', 'RECHTS', 'VERKETTEN', 'HEUTE', 'DATEDIF', 'Strg+C', 'Strg+V', 'Strg+Z', 'Strg+Shift+L'])
    assert.ok(all.includes(f), f);
  assert.ok(CHEATSHEET.boxes.some(b => /Pivot/i.test(b.title)));
});

test('Spickzettel: jede Gruppe hat Überschrift, Farbe aus der Palette und kurze Zeilen', () => {
  for (const b of CHEATSHEET.boxes) {
    assert.ok(b.title.length > 2 && b.title.length <= 18, b.title);
    assert.match(b.color, /^#[0-9A-F]{6}$/);
    for (const [k, v] of b.rows) assert.ok((k + v).length <= 44, k + v);
  }
  // Kästen liegen im Druckbereich und überlappen nicht
  const boxes = CHEATSHEET.boxes.map(b => b.rect);
  for (const [x, y, w, h] of boxes) assert.ok(x >= 0 && y >= 0 && x + w <= 1 && y + h <= 1);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, b] = [boxes[i], boxes[j]];
    assert.ok(a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1], `${i}/${j}`);
  }
});

test('Notizbuch: kurze neutrale Zeile', () => {
  assert.equal(NOTE_LINE, 'Schreib mir');
});
