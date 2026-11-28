// Vergleicht gleichnamige Bilder zweier Ordner pixelweise in Chrome headless (Canvas, keine Zusatzpakete).
//   node site/lokal/bildvergleich.mjs <vorher> <nachher> [toleranz]
// Ein Pixel gilt als abweichend, wenn ein Farbkanal um mehr als 24 abweicht (JPEG-Rauschen fällt darunter).
// Exit 1, wenn bei einem Bildpaar der Anteil abweichender Pixel die Toleranz (Standard 0,5 %) übersteigt
// oder sich die Bildgröße unterscheidet.
import {readFileSync, readdirSync} from 'node:fs';
import {join, extname} from 'node:path';
import {verbinde, auswerten} from './cdp.mjs';

const [vorher, nachher, tol = '0.005'] = process.argv.slice(2);
if (!vorher || !nachher) { console.error('Aufruf: node site/lokal/bildvergleich.mjs <vorher> <nachher> [toleranz]'); process.exit(2); }
const TOLERANZ = tol.trim() === '' ? NaN : Number(tol);
if (!Number.isFinite(TOLERANZ) || TOLERANZ < 0 || TOLERANZ > 1) { console.error(`Toleranz muss eine Zahl zwischen 0 und 1 sein, erhalten: "${tol}"`); process.exit(2); }
const MIME = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png'};
const daten = p => `data:${MIME[extname(p).toLowerCase()]};base64,${readFileSync(p).toString('base64')}`;

const VERGLEICH = (a, b) => `(async () => {
  const lade = src => new Promise((ok, f) => { const i = new Image(); i.onload = () => ok(i); i.onerror = f; i.src = src; });
  const [x, y] = await Promise.all([lade(${JSON.stringify(a)}), lade(${JSON.stringify(b)})]);
  if (x.width !== y.width || x.height !== y.height) return {groesse: [x.width, x.height, y.width, y.height]};
  const pix = i => { const c = new OffscreenCanvas(i.width, i.height); const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const p = pix(x), q = pix(y); let n = 0;
  for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) > 24 || Math.abs(p[k + 1] - q[k + 1]) > 24 || Math.abs(p[k + 2] - q[k + 2]) > 24) n++;
  return {anteil: n / (p.length / 4)};
})()`;

let bilder = [];
try { bilder = readdirSync(vorher).filter(d => MIME[extname(d).toLowerCase()]).sort(); }
catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e; }
if (!bilder.length) { console.log('Keine Bilder verglichen'); process.exit(1); }

const s = await verbinde();
let fehler = 0, verglichen = 0;
try {
  for (const datei of bilder) {
    let r;
    try { r = await auswerten(s, VERGLEICH(daten(join(vorher, datei)), daten(join(nachher, datei)))); }
    catch (e) {
      if (e.code === 'ENOENT') console.log(`FEHLT ${datei}`);
      else console.log(`FEHLER ${datei} ${e.message}`);
      fehler++; continue;
    }
    verglichen++;
    if (r.groesse) { console.log(`GRÖSSE ${datei} ${r.groesse.join(' ')}`); fehler++; }
    else if (r.anteil > TOLERANZ) { console.log(`ABWEICHUNG ${datei} ${(r.anteil * 100).toFixed(2)} %`); fehler++; }
    else console.log(`ok ${datei} ${(r.anteil * 100).toFixed(2)} %`);
  }
  if (!verglichen) { console.log('Keine Bilder verglichen'); fehler++; }
} finally {
  await s.schliessen();
}
process.exit(fehler ? 1 : 0);
