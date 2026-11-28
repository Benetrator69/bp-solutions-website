// Erzeugt site/lebenslauf.pdf aus web/src/cv-data.js (gleiche Quelle wie das Lebenslauf-Buch im Raum). Die Seite /lebenslauf/ hat
// ihren Inhalt seit Schlicht-CMS Teil 4 im CMS und darf abweichen; das PDF folgt ihr nicht.
// Baut eine druckfertige A4-Seite und druckt sie mit Chrome headless (Port 9346) zu PDF. Aufruf:
//   node site/lokal/lebenslauf-pdf.mjs
import {readFileSync, writeFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {CV} from '../../web/src/cv-data.js';
import {esc} from '../assets/schlicht-daten.js';
import {CDP, verbinde, auswerten, warte} from './cdp.mjs';

const PDF_TITEL = 'Lebenslauf Benedikt Pirker', PDF_AUTOR = 'Benedikt Pirker';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const schrift = datei => pathToFileURL(fileURLToPath(new URL(`../../web/public/fonts/${datei}`, import.meta.url))).href;

const CSS = `
@font-face { font-family: "Figtree"; src: url("${schrift('figtree-latin-400-normal.woff2')}") format("woff2"); font-weight: 400; }
@font-face { font-family: "Figtree"; src: url("${schrift('figtree-latin-500-normal.woff2')}") format("woff2"); font-weight: 500; }
@page { size: A4; margin: 0; }
:root { --grund: #F4F3EF; --text: #0C0C0C; --leise: #6F6D66; --linie: rgba(12, 12, 12, 0.12); }
* { box-sizing: border-box; }
html, body { margin: 0; background: var(--grund); }
body { width: 210mm; height: 296.9mm; overflow: hidden; padding: 14mm 18mm 0; color: var(--text); font: 400 9.1pt/1.4 "Figtree", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1, h2, h3 { font-family: "Times New Roman", Times, "Liberation Serif", "Tinos", serif; font-weight: 700; margin: 0; }
h1 { font-size: 24pt; line-height: 1.1; letter-spacing: 0; }
.lead { margin: 3.5mm 0 0; font-size: 10pt; color: var(--leise); max-width: 160mm; }
.kopf { padding-bottom: 4mm; border-bottom: 0.4mm solid var(--text); }
section { display: grid; grid-template-columns: 34mm 1fr; gap: 0 6mm; padding-top: 3mm; margin-top: 3mm; border-top: 0.2mm solid var(--linie); }
section:first-of-type { border-top: 0; margin-top: 0; }
strong { font-weight: 500; }
section > h2 { font-size: 11.5pt; color: var(--text); padding-top: 0.6mm; }
.eintrag { display: grid; grid-template-columns: 31mm 1fr; gap: 0 4mm; padding-bottom: 2.4mm; margin-bottom: 2.4mm; border-bottom: 0.2mm solid var(--linie); }
.eintrag:last-child { border-bottom: 0; margin-bottom: 0; padding-bottom: 0; }
.zeit { margin: 0; font-size: 8.6pt; color: var(--leise); font-variant-numeric: tabular-nums; padding-top: 0.8mm; }
h3 { font-size: 10.4pt; line-height: 1.25; }
.org { margin: 0.4mm 0 1mm; font-weight: 500; color: var(--leise); }
.eintrag p:last-child { margin: 0; }
.gruppen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
.gruppen h3 { font-size: 10.2pt; margin-bottom: 1mm; }
ul { list-style: none; margin: 0; padding: 0; }
.gruppen li { padding: 0.2mm 0; }
.kurz li { padding: 0.2mm 0; }
a { color: var(--text); text-decoration: underline; }
`;

const eintraege = liste => liste.map(e => `
    <div class="eintrag"><p class="zeit">${esc(e.period)}</p>
      <div><h3>${esc(e.title)}</h3><p class="org">${esc(e.org)}</p><p>${esc(e.text)}</p></div></div>`).join('');

export function lebenslaufSeite(cv) {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>${esc(PDF_TITEL)}</title><style>${CSS}</style></head>
<body>
  <header class="kopf"><h1>${esc(cv.name)}</h1><p class="lead">${esc(cv.profile)}</p></header>
  <section><h2>Berufserfahrung</h2><div>${eintraege(cv.experience)}</div></section>
  <section><h2>Ausbildung</h2><div>${eintraege(cv.education)}</div></section>
  <section><h2>Kenntnisse</h2><div class="gruppen">${cv.skills.map(g => `
    <div><h3>${esc(g.group)}</h3><ul>${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div></section>
  <section><h2>Sprachen</h2><ul class="kurz">${cv.languages.map(l => `<li><strong>${esc(l.name)}</strong> · ${esc(l.level)}</li>`).join('')}</ul></section>
  <section><h2>Kontakt</h2><ul class="kurz"><li>E-Mail: <a href="mailto:${esc(cv.contact.mail)}">${esc(cv.contact.mail)}</a></li><li>${esc(cv.contact.place)}</li></ul></section>
</body></html>`;
}

// Setzt Titel und Autor per inkrementellem Update; Producer, Creator und Daten von Chrome entfallen.
export function metadatenSetzen(buf) {
  const text = buf.toString('latin1');
  const start = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(text)[1]);
  const trailer = text.slice(text.lastIndexOf('trailer'));
  const root = /\/Root (\d+) 0 R/.exec(trailer)[1], size = Number(/\/Size (\d+)/.exec(trailer)[1]);
  const info = /\/Info (\d+) 0 R/.exec(trailer)?.[1] ?? String(size);
  const utf16 = s => '<FEFF' + Buffer.from(s, 'utf16le').swap16().toString('hex').toUpperCase() + '>';
  const obj = `${info} 0 obj\n<< /Title ${utf16(PDF_TITEL)} /Author ${utf16(PDF_AUTOR)} >>\nendobj\n`;
  const pos = buf.length + 1;
  const nr = String(pos).padStart(10, '0');
  const xref = `xref\n${info} 1\n${nr} 00000 n \ntrailer\n<< /Size ${Math.max(size, Number(info) + 1)} /Root ${root} 0 R /Info ${info} 0 R /Prev ${start} >>\nstartxref\n${pos + obj.length}\n%%EOF\n`;
  return Buffer.concat([buf, Buffer.from('\n' + obj + xref, 'latin1')]);
}

async function chromeBereit() {
  try { await fetch(`${CDP}/json/version`); return null; } catch {}
  const profil = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9346', `--user-data-dir=${profil}`, '--no-first-run', '--disable-gpu', 'about:blank'], {stdio: 'ignore'});
  for (let i = 0; i < 50; i++) { try { await fetch(`${CDP}/json/version`); return {p, profil}; } catch { await warte(200); } }
  p.kill(); throw new Error('Chrome startet nicht');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ordner = mkdtempSync(join(tmpdir(), 'cv-seite-'));
  const seite = join(ordner, 'lebenslauf.html');
  writeFileSync(seite, lebenslaufSeite(CV));
  const eigener = await chromeBereit();
  try {
    const s = await verbinde();
    await s.senden('Page.enable');
    const geladen = new Promise(ok => s.hoerer.push(m => { if (m.method === 'Page.loadEventFired') ok(); }));
    await s.senden('Page.navigate', {url: pathToFileURL(seite).href});
    await geladen;
    await auswerten(s, 'document.fonts.ready.then(() => true)');
    const inhaltHoehe = await auswerten(s, 'document.querySelector("section:last-of-type").getBoundingClientRect().bottom / (96/25.4)');
    if (inhaltHoehe > 285) throw new Error(`Inhalt passt nicht auf eine Seite (${inhaltHoehe.toFixed(1)} mm)`);
    const r = await s.senden('Page.printToPDF', {paperWidth: 8.2677, paperHeight: 11.6929, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, printBackground: true, preferCSSPageSize: true});
    await s.schliessen();
    let pdf = Buffer.from(r.data, 'base64');
    const seiten = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    if (seiten !== 1) throw new Error(`PDF hat ${seiten} Seiten`);
    pdf = metadatenSetzen(pdf);
    writeFileSync(fileURLToPath(new URL('../lebenslauf.pdf', import.meta.url)), pdf);
    console.log(`geschrieben: site/lebenslauf.pdf (${pdf.length} Bytes, 1 Seite, Inhalt bis ${inhaltHoehe.toFixed(1)} mm)`);
  } finally {
    rmSync(ordner, {recursive: true, force: true});
    if (eigener) { const aus = new Promise(ok => eigener.p.once('exit', ok)); eigener.p.kill(); await aus; rmSync(eigener.profil, {recursive: true, force: true, maxRetries: 10, retryDelay: 200}); }
  }
}
