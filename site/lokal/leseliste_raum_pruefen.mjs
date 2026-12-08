// Prüft die Leseliste (Bücher und Artikel) im laufenden Raum mit Chrome headless (DevTools-Protokoll, Port 9346 wie pruefen.mjs):
//   RAUM=http://127.0.0.1:5199/ node site/lokal/leseliste_raum_pruefen.mjs [Zielordner für Bilder]
// Voraussetzung: Vite-Entwicklungsserver des Raums (cd web && READING_PROXY=http://127.0.0.1:8090 npx vite --host 127.0.0.1 --port 5199 --strictPort),
// der /api/public/leseliste/ an den lokalen PHP-Server reicht. Ohne READING_PROXY antwortet der Entwicklungsserver nicht mit JSON:
// dann gilt der Rückfall (Zettel „Die Leseliste folgt.“, Rücken ohne Text). Erwartet wird, was der Endpunkt gerade liefert:
// Rücken für die ersten fünf BÜCHER, Zettel mit Gruppen „Bücher“ und „Artikel“, Links nur https im neuen Tab. Der HTTP-Cache des Prüf-Chromes
// ist abgeschaltet (der Endpunkt sagt max-age=60; sonst sähe ein zweiter Lauf binnen einer Minute den alten Stand).
// Exit 1 bei Fehlern.
import {writeFileSync} from 'node:fs';
import {verbinde, auswerten, warte, lade, bildDaten} from './cdp.mjs';

const RAUM = new URL(process.env.RAUM || 'http://127.0.0.1:5199/');
if (!RAUM.searchParams.has('schwach')) RAUM.searchParams.set('schwach', 'nein');   // Software-WebGL des Prüf-Chromes löst sonst die Hinweiskarte „schwaches Gerät“ aus
const ZIEL = process.argv[2];
let fehler = 0;
const pruefe = (name, ok, info = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !info ? '' : '\n  ' + info}`); if (!ok) fehler++; };

const RUECKEN = `(() => {
  const aus = [];
  for (let i = 0; i < 5; i++) {
    const c = window.__room.scene.getObjectByName('reading_spine_' + i)?.material?.map?.image;
    if (!c) { aus.push(null); continue; }
    const d = c.getContext('2d').getImageData(100, 20, 800, 90).data;
    let text = 0;
    for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - 0xF2) < 24 && Math.abs(d[k + 1] - 0xDF) < 24 && Math.abs(d[k + 2] - 0xB8) < 24) text++;   // Schriftfarbe #F2DFB8
    aus.push({text, bild: c.toDataURL('image/png')});
  }
  return aus;
})()`;

const s = await verbinde();
try {
  await s.senden('Page.enable');   // sonst kommt Page.loadEventFired (lade in cdp.mjs) nie an
  await s.senden('Network.enable');
  await s.senden('Network.setCacheDisabled', {cacheDisabled: true});
  await lade(s, RAUM.href, {w: 1280, h: 800}, 500);
  let bereit = false;
  for (let i = 0; i < 240 && !bereit; i++) {
    bereit = await auswerten(s, `Boolean(window.__screens && window.__room?.scene?.getObjectByName('reading_spine_0'))`);
    if (!bereit) await warte(500);
  }
  pruefe('Raum geladen (window.__screens, Rücken reading_spine_0)', bereit);
  if (!bereit) throw new Error('Raum nicht geladen (WebGL im Prüf-Chrome? Siehe Plan, Schritt „Raum“)');

  const daten = await auswerten(s, `fetch('/api/public/leseliste/').then(r => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null)).catch(() => null)`);
  const eintraege = daten?.ok ? daten.eintraege : [];
  console.log(`Endpunkt: ${daten?.ok ? eintraege.length + ' Einträge' : 'keine gültige Antwort (Rückfall erwartet)'}`);
  const buecher = eintraege.filter(e => e.typ === 'buch');
  const erwartet = Math.min(5, buecher.length);

  let rucken = [];
  for (let i = 0; i < 20; i++) {   // der Abruf läuft beim Laden des Raums; bis zu 5 s warten, bis die Rücken beschriftet sind
    rucken = await auswerten(s, RUECKEN);
    if (rucken.filter(r => r && r.text > 150).length === erwartet) break;
    await warte(250);
  }
  pruefe('fünf Rücken vorhanden', rucken.length === 5 && rucken.every(Boolean));
  pruefe(`genau ${erwartet} Rücken mit Titel, die übrigen ohne Text`, rucken.map(r => r && r.text > 150).join() === Array.from({length: 5}, (_, i) => i < erwartet).join(), JSON.stringify(rucken.map(r => r?.text)));
  if (ZIEL) rucken.forEach((r, i) => r && writeFileSync(`${ZIEL}/leseliste-ruecken-${i}.png`, Buffer.from(r.bild.split(',')[1], 'base64')));

  await auswerten(s, 'window.__screens.open(5), true');
  await warte(800);
  const karte = await auswerten(s, `document.querySelector('.rl-card')?.innerText ?? null`);
  pruefe('Zettel „Leseliste“ geöffnet, mit Schließen-Knopf', typeof karte === 'string' && karte.startsWith('Leseliste') && karte.includes('Schließen'), String(karte));
  if (eintraege.length === 0) {
    pruefe('ohne Einträge: „Die Leseliste folgt.“', karte?.includes('Die Leseliste folgt.'));
  } else {
    pruefe('Titel, Autor und Satz aller Einträge stehen auf dem Zettel', eintraege.every(e => karte.includes(e.titel) && karte.includes(e.autor) && karte.includes(e.grund)));
    const gruppen = [['buch', 'Bücher'], ['artikel', 'Artikel']].filter(([typ]) => eintraege.some(e => e.typ === typ));
    const ueberschriften = await auswerten(s, `[...document.querySelectorAll('.rl-card h3')].map(h => h.textContent)`);
    pruefe('Gruppenüberschriften „Bücher“, „Artikel“ in dieser Reihenfolge, leere entfallen', JSON.stringify(ueberschriften) === JSON.stringify(gruppen.map(([, name]) => name)), JSON.stringify(ueberschriften));
    const mitLink = eintraege.filter(e => e.link);
    const links = await auswerten(s, `[...document.querySelectorAll('.rl-card a')].map(a => ({href: a.href, target: a.target, rel: a.rel, text: a.textContent}))`);
    pruefe('Links: genau die Einträge mit Link, https, neuer Tab, noopener noreferrer, Text = Titel', links.length === mitLink.length && mitLink.every(e => links.some(l => l.href === new URL(e.link).href && l.text === e.titel && l.target === '_blank' && /noopener/.test(l.rel) && /noreferrer/.test(l.rel))) && links.every(l => l.href.startsWith('https://')), JSON.stringify(links));
    pruefe('Alle Artikel haben einen Link (Pflicht)', eintraege.filter(e => e.typ === 'artikel').every(e => e.link));
    pruefe('kein Bild und keine fremden Attribute im Zettel', await auswerten(s, `!document.querySelector('.rl-card img, .rl-card [onclick], .rl-card [style], .rl-card script')`));
  }
  if (ZIEL) writeFileSync(`${ZIEL}/leseliste-zettel.jpg`, await bildDaten(s, {ganzeSeite: false}));
} catch (e) {
  pruefe('Ablauf', false, e.message);
} finally {
  await s.schliessen();
}
console.log(fehler ? `\n${fehler} fehlgeschlagen` : '\nalle grün');
process.exit(fehler ? 1 : 0);
