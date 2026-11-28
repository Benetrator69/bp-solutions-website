// node --test site/lokal/tests/bildvergleich.test.mjs
// Tests mit Chrome-Vergleich brauchen Chrome headless auf 127.0.0.1:9346 und werden sonst übersprungen.
// Die Testbilder entstehen als PNG direkt in node:zlib, ohne Zusatzpakete, in einem temporären Ordner.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync} from 'node:zlib';

const SKRIPT = fileURLToPath(new URL('../bildvergleich.mjs', import.meta.url));
const CDP = process.env.CDP || 'http://127.0.0.1:9346';
const chrome = await fetch(`${CDP}/json/version`, {signal: AbortSignal.timeout(2000)}).then(r => r.ok, () => false);
const ohneChrome = chrome ? false : `Chrome headless nicht erreichbar unter ${CDP}`;

// PNG-Encoder: 8 Bit RGB, Filter 0, CRC32 selbst berechnet
const crcTabelle = Array.from({length: 256}, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTabelle[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(typ, daten) {
  const len = Buffer.alloc(4); len.writeUInt32BE(daten.length);
  const teil = Buffer.concat([Buffer.from(typ, 'ascii'), daten]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(teil));
  return Buffer.concat([len, teil, crc]);
}
function png(w, h, farbe) { // farbe(x, y) liefert [r, g, b]
  const zeilen = [];
  for (let y = 0; y < h; y++) {
    const zeile = Buffer.alloc(1 + w * 3);
    for (let x = 0; x < w; x++) zeile.set(farbe(x, y), 1 + x * 3);
    zeilen.push(zeile);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(zeilen))), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const WEISS = png(20, 20, () => [255, 255, 255]);
const HALB_SCHWARZ = png(20, 20, x => (x < 10 ? [0, 0, 0] : [255, 255, 255]));

const tmp = mkdtempSync(join(tmpdir(), 'bildvergleich-'));
after(() => rmSync(tmp, {recursive: true, force: true}));

function ordner(name, dateien) {
  const d = join(tmp, name);
  mkdirSync(d, {recursive: true});
  for (const [f, inhalt] of Object.entries(dateien)) writeFileSync(join(d, f), inhalt);
  return d;
}
const lauf = (...args) => spawnSync(process.execPath, [SKRIPT, ...args], {encoding: 'utf8', timeout: 60000});

// Ohne Chrome erreichbar: Toleranz und leere Ordner werden vor dem Chrome-Start geprüft.
test('Toleranz keine Zahl zwischen 0 und 1 → Exit 2', () => {
  const a = ordner('tol', {'bild.png': WEISS});
  for (const t of ['abc', '1.5', '-0.1', 'NaN', 'Infinity', '']) {
    const r = lauf(a, a, t);
    assert.equal(r.status, 2, `Toleranz "${t}"`);
    assert.match(r.stderr, /Toleranz muss/);
  }
});

test('leerer oder fehlender vorher-Ordner → Exit 1 mit „Keine Bilder verglichen“', () => {
  const leer = ordner('leer', {});
  for (const vorher of [leer, join(tmp, 'gibt-es-nicht')]) {
    const r = lauf(vorher, leer);
    assert.equal(r.status, 1, vorher);
    assert.match(r.stdout, /Keine Bilder verglichen/);
  }
});

test('gleicher Ordner gegen sich selbst → Exit 0 mit ok', {skip: ohneChrome}, () => {
  const a = ordner('gleich', {'bild.png': WEISS});
  const r = lauf(a, a);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ok bild\.png 0\.00 %$/m);
});

test('gleiche Größe, Pixel verschieden → ABWEICHUNG und Exit 1', {skip: ohneChrome}, () => {
  const a = ordner('weiss', {'bild.png': WEISS});
  const b = ordner('halb', {'bild.png': HALB_SCHWARZ});
  const r = lauf(a, b);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^ABWEICHUNG bild\.png 50\.00 %$/m);
});

test('dieselbe Abweichung unter einer Toleranz von 100 % → ok, Exit 0', {skip: ohneChrome}, () => {
  const a = ordner('weiss_t', {'bild.png': WEISS});
  const b = ordner('halb_t', {'bild.png': HALB_SCHWARZ});
  const r = lauf(a, b, '1');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^ok bild\.png/m);
});

test('fehlende Nachher-Datei → FEHLT und Exit 1', {skip: ohneChrome}, () => {
  const a = ordner('fehlt_a', {'bild.png': WEISS});
  const b = ordner('fehlt_b', {});
  const r = lauf(a, b);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FEHLT bild\.png$/m);
  assert.doesNotMatch(r.stdout, /FEHLER/);
});

test('anderer Lesefehler (Nachher ist Ordner) → FEHLER statt FEHLT, Exit 1', {skip: ohneChrome}, () => {
  const a = ordner('fehler_a', {'bild.png': WEISS});
  const b = ordner('fehler_b', {});
  mkdirSync(join(b, 'bild.png'));
  const r = lauf(a, b);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FEHLER bild\.png \S/m);
  assert.doesNotMatch(r.stdout, /FEHLT/);
});
