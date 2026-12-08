// Prüfung und Bilder der schlichten Version über Chrome headless (DevTools-Protokoll, ohne Zusatzpakete).
// Voraussetzung: lokaler Server (LOKAL.md) und Chrome mit --remote-debugging-port=9346.
//   node site/lokal/pruefen.mjs [Zielordner für Bilder]
// Prüft je Seite und Breite: Konsolenfehler, Anfragen an fremde Hosts, Kontrast aller Textstellen (berechnet),
// Überschriftenfolge, Alt-Texte, Tab-Reihenfolge mit sichtbarem Fokus. Exit-Code 1 bei Fehlern.
import {writeFileSync, mkdirSync} from 'node:fs';

import {verbinde, auswerten, warte, taste, bildDaten, lade as ladeUrl} from './cdp.mjs';

const BASIS = process.env.BASIS || 'http://127.0.0.1:8090';
const ZIEL = process.argv[2];
// Seiten: per SEITEN="/a/ /b/" wählbar; Standard sind alle Seiten der schlichten Version.
const SEITEN = (process.env.SEITEN || '/start/ /projekte/ /projekte/marie/ /projekte/fitwake/ /projekte/stundenaufzeichnung/ /projekte/lernapp/ /arbeitsweise/ /lebenslauf/ /leseliste/ /blog/ /blog/beispiel-artikel/ /kontakt/ /impressum/ /datenschutz/ /gibt-es-nicht/').split(/\s+/).filter(Boolean);
const BREITEN = [{w: 1280, h: 800, mobil: false}, {w: 390, h: 844, mobil: true}];
const bildName = pfad => pfad === '/gibt-es-nicht/' ? '404' : pfad.split('/').filter(Boolean).join('-') || 'start';

async function lade(s, pfad, breite) {
  await s.senden('Emulation.setEmulatedMedia', {features: [{name: 'prefers-color-scheme', value: 'light'}]});
  await ladeUrl(s, BASIS + pfad, breite, 500);
}

async function bild(s, datei, ganzeSeite = true) {
  if (!ZIEL) return;
  if (ganzeSeite) {   // träge geladene Bilder (loading=lazy) vor der Ganzseitenaufnahme anstoßen
    await auswerten(s, `(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); return true; })()`);
  }
  writeFileSync(`${ZIEL}/${datei}`, await bildDaten(s, {ganzeSeite}));
}

// Läuft in der Seite: Kontrast, Überschriften, Alt-Texte
const SEITENPRUEFUNG = `(() => {
  const rgb = t => { const m = t.match(/[\\d.]+/g).map(Number); return {r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1}; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const misch = (o, u) => ({r: o.r * o.a + u.r * (1 - o.a), g: o.g * o.a + u.g * (1 - o.a), b: o.b * o.a + u.b * (1 - o.a), a: 1});
  const grund = el => { const schichten = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.a > 0) { schichten.push(c); if (c.a === 1) break; } }
    return schichten.reverse().reduce((u, o) => misch(o, u), {r: 255, g: 255, b: 255, a: 1}); };
  const kontraste = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode; if (!n.textContent.trim()) continue;
    const el = n.parentElement; const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || el.closest('[aria-hidden="true"]') && !el.closest('.weiter') || !el.getClientRects().length) continue;
    if (el.closest('.nur-bildleser, .sprung')) continue;
    const vg = misch(rgb(st.color), grund(el)); const hg = grund(el);
    const a = lum(vg), b = lum(hg); const k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const gross = parseFloat(st.fontSize) >= 24 || parseFloat(st.fontSize) >= 18.66 && Number(st.fontWeight) >= 700;
    const schluessel = st.color + ' auf ' + 'rgb(' + [hg.r, hg.g, hg.b].map(Math.round) + ')' + (gross ? ' (groß)' : '');
    const alt = kontraste.get(schluessel); if (!alt) kontraste.set(schluessel, {k: Math.round(k * 100) / 100, gross, beispiel: n.textContent.trim().slice(0, 40)});
  }
  const ueberschriften = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => ({stufe: +h.tagName[1], text: h.textContent.trim()}));
  const spruenge = ueberschriften.filter((h, i) => i > 0 && h.stufe > ueberschriften[i - 1].stufe + 1).map(h => h.text);
  const bilder = [...document.images].map(i => ({src: i.getAttribute('src'), alt: i.getAttribute('alt')}));
  const landmarken = ['header', 'nav', 'main', 'footer'].map(t => t + ':' + document.querySelectorAll(t).length).join(' ');
  const breiteZuGross = document.documentElement.scrollWidth > innerWidth;
  const titel = document.title, beschreibung = document.querySelector('meta[name=description]')?.content || '';
  return {titel, beschreibung, lang: document.documentElement.lang, kontraste: [...kontraste].map(([farbe, w]) => ({farbe, ...w})), ueberschriften, spruenge, bilder, landmarken, breiteZuGross, h1: ueberschriften.filter(h => h.stufe === 1).length};
})()`;

const FOKUS = `(() => { const e = document.activeElement; if (!e || e === document.body) return null;
  const st = getComputedStyle(e); const karte = e.closest('.karte'); const kst = karte && getComputedStyle(karte);
  const sichtbar = st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0 || kst && kst.outlineStyle !== 'none' && parseFloat(kst.outlineWidth) > 0;
  return {text: (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 40), tag: e.tagName.toLowerCase(), href: e.getAttribute('href'), sichtbar}; })()`;

async function tabFolge(s, max = 30) {
  const folge = [];
  for (let i = 0; i < max; i++) {
    await taste(s, 'Tab', 'Tab', 9);
    const f = await auswerten(s, FOKUS);
    if (!f) break;
    if (folge.length && folge[0].text === f.text && folge[0].href === f.href) break;
    folge.push(f);
  }
  return folge;
}

const ergebnis = {seiten: [], fehler: []};
if (ZIEL) mkdirSync(ZIEL, {recursive: true});

for (const pfad of SEITEN) {
  for (const breite of BREITEN) {
    const s = await verbinde();
    const konsole = [], hosts = new Set();
    s.hoerer.push(m => {
      if (m.method === 'Runtime.exceptionThrown') konsole.push('Ausnahme: ' + m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) konsole.push(m.params.type + ': ' + m.params.args.map(a => a.value).join(' '));
      // Log-Einträge (z. B. fehlgeschlagene Ladevorgänge); die erwartete 404 der Testadresse zählt nicht
      if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level) && !(pfad === '/gibt-es-nicht/' && m.params.entry.url === BASIS + pfad)) konsole.push('log ' + m.params.entry.level + ': ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
      if (m.method === 'Network.requestWillBeSent') hosts.add(new URL(m.params.request.url).host);
    });
    for (const d of ['Page', 'Runtime', 'Log', 'Network']) await s.senden(`${d}.enable`);
    await lade(s, pfad, breite);
    const seite = await auswerten(s, SEITENPRUEFUNG);
    const name = bildName(pfad);
    await bild(s, `${name}_${breite.w}.jpg`);
    const tabs = await tabFolge(s);
    const fremd = [...hosts].filter(h => h !== new URL(BASIS).host);
    const eintrag = {pfad, breite: breite.w, konsole, fremdeHosts: fremd, ...seite, tabs};
    ergebnis.seiten.push(eintrag);

    const k = seite.kontraste.filter(x => x.k < (x.gross ? 3 : 4.5));
    if (konsole.length) ergebnis.fehler.push(`${pfad} ${breite.w}: Konsole ${konsole.join(' | ')}`);
    if (fremd.length) ergebnis.fehler.push(`${pfad} ${breite.w}: fremde Hosts ${fremd.join(', ')}`);
    if (k.length) ergebnis.fehler.push(`${pfad} ${breite.w}: Kontrast zu gering ${JSON.stringify(k)}`);
    if (seite.spruenge.length || seite.h1 !== 1) ergebnis.fehler.push(`${pfad} ${breite.w}: Überschriften ${JSON.stringify(seite.spruenge)} h1=${seite.h1}`);
    if (seite.bilder.some(b => b.alt === null)) ergebnis.fehler.push(`${pfad} ${breite.w}: Bild ohne alt`);
    if (!seite.titel || seite.beschreibung.length < 20 || seite.lang !== 'de') ergebnis.fehler.push(`${pfad} ${breite.w}: Titel/Beschreibung/Sprache fehlt`);
    if (seite.breiteZuGross) ergebnis.fehler.push(`${pfad} ${breite.w}: waagrechtes Scrollen`);
    if (tabs.some(t => !t.sichtbar)) ergebnis.fehler.push(`${pfad} ${breite.w}: Fokus unsichtbar bei ${JSON.stringify(tabs.filter(t => !t.sichtbar))}`);

    // Zusatzbilder: Handy-Menü offen, Tastaturfokus auf der ersten Projektkarte
    if (pfad === '/start/' && breite.mobil) {
      await lade(s, pfad, breite);
      await taste(s, 'Tab', 'Tab', 9); await taste(s, 'Tab', 'Tab', 9); await taste(s, 'Tab', 'Tab', 9);
      const knopf = await auswerten(s, FOKUS);
      await taste(s, 'Enter', 'Enter', 13); await warte(150);
      const offen = await auswerten(s, `document.querySelector('.menue-knopf').getAttribute('aria-expanded') + ' / ' + getComputedStyle(document.getElementById('hauptmenue')).display`);
      await taste(s, 'Tab', 'Tab', 9);
      const ersterLink = await auswerten(s, FOKUS);
      await bild(s, 'menue_390.jpg', false);
      await taste(s, 'Escape', 'Escape', 27); await warte(100);
      const zu = await auswerten(s, `document.querySelector('.menue-knopf').getAttribute('aria-expanded') + ' / Fokus: ' + document.activeElement.textContent.trim()`);
      eintrag.menue = {knopf, offen, ersterLink, nachEscape: zu};
      if (!offen.startsWith('true / block') || !zu.startsWith('false') || !zu.endsWith('Menü')) ergebnis.fehler.push('Menü: ' + JSON.stringify(eintrag.menue));
    }
    if (pfad === '/start/' && !breite.mobil) {
      await lade(s, pfad, breite);
      for (let i = 0; i < 12; i++) {
        await taste(s, 'Tab', 'Tab', 9);
        const f = await auswerten(s, FOKUS);
        if (f && f.href === '/projekte/marie/') break;
      }
      await auswerten(s, `document.activeElement.scrollIntoView({block: 'center'}), true`);
      await bild(s, 'fokus_tastatur.jpg', false);
    }
    await s.schliessen();
  }
}

console.log(JSON.stringify(ergebnis, null, 1));
process.exit(ergebnis.fehler.length ? 1 : 0);
