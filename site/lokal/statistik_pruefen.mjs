// Browser-Test Besucherstatistik Variante A (Chrome headless über cdp.mjs, lokaler Server): Raum und schlichte Version senden KEINE
// Anfrage an eine Statistik-Adresse (kein sendBeacon, nichts mit „statistik“), auch nicht beim PDF, bei „Demo öffnen“ und beim
// Kontaktformular; die Seiten funktionieren wie vorher. Was der Server zählt, prüft lokal/tests/statistik_http_test.php.
//   node site/lokal/statistik_pruefen.mjs                                  # schlichte Version auf BASIS (Standard http://127.0.0.1:8090)
//   RAUM=http://127.0.0.1:8093/ node site/lokal/statistik_pruefen.mjs      # zusätzlich der gebaute Raum
import {verbinde, lade, auswerten, warte} from './cdp.mjs';

const BASIS = process.env.BASIS || 'http://127.0.0.1:8090';
const RAUM = process.env.RAUM || '';
const SEITEN = ['/start/', '/projekte/', '/projekte/marie/', '/projekte/fitwake/', '/projekte/stundenaufzeichnung/', '/projekte/lernapp/', '/arbeitsweise/',
  '/lebenslauf/', '/blog/', '/kontakt/', '/impressum/', '/datenschutz/', '/gibt-es-nicht/'];
let fehler = 0;
const pruefe = (name, ok, info = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !info ? '' : `\n  ${info}`)); if (!ok) fehler++; };

const s = await verbinde();
const anfragen = [];
const ausnahmen = [];
let abfangen = null;
s.hoerer.push(m => {
  if (m.method === 'Network.requestWillBeSent') anfragen.push({url: m.params.request.url, typ: m.params.type ?? ''});
  if (m.method === 'Runtime.exceptionThrown') ausnahmen.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description ?? ''));
  if (m.method === 'Fetch.requestPaused' && abfangen) abfangen(m.params.requestId);
});
for (const d of ['Page', 'Runtime', 'Network']) await s.senden(`${d}.enable`);
await s.senden('Page.setDownloadBehavior', {behavior: 'deny'});
const BREIT = {w: 1280, h: 800};
/** Anfragen an eine Statistik: Adresse mit „statistik“ oder sendBeacon (Typ „Ping“). */
const statistik = () => anfragen.filter(a => /statistik/i.test(a.url) || a.typ === 'Ping');

// 1. Alle Seiten der schlichten Version, breit und schmal
for (const pfad of SEITEN) {
  await lade(s, BASIS + pfad, BREIT, 300);
  await lade(s, BASIS + pfad, {w: 390, h: 844, mobil: true}, 300);
}
pruefe(`${SEITEN.length} Seiten geladen, Anfragen aufgezeichnet`, anfragen.length > SEITEN.length * 2, String(anfragen.length));

// 2. „Demo öffnen“ (Navigation unterdrückt) und PDF nach bestätigter Rückfrage (Download abgelehnt)
await lade(s, BASIS + '/projekte/marie/', BREIT, 300);
await auswerten(s, `document.addEventListener('click', e => e.preventDefault()); document.querySelector('.demo-kasten a').click(); true`);
await lade(s, BASIS + '/lebenslauf/', BREIT, 800);
pruefe('PDF-Link ist da', await auswerten(s, `!!document.querySelector('a[href="/lebenslauf.pdf"]')`));
await auswerten(s, `window.confirm = () => true; document.querySelector('a[href="/lebenslauf.pdf"]').click(); true`);
await warte(500);

// 3. Kontakt gesendet (Antwort des Kontakt-Endpunkts vorgetäuscht, es geht keine Mail hinaus)
abfangen = id => s.senden('Fetch.fulfillRequest', {requestId: id, responseCode: 200, responseHeaders: [{name: 'Content-Type', value: 'application/json'}], body: Buffer.from('{"ok":true}').toString('base64')});
await s.senden('Fetch.enable', {patterns: [{urlPattern: '*/api/public/contact/*'}]});
await lade(s, BASIS + '/kontakt/', BREIT, 300);
await auswerten(s, `(() => { for (const [k, v] of Object.entries({name: 'Test Person', email: 'test@example.test', message: 'Hallo'})) document.querySelector('[name=' + k + ']').value = v;
  document.querySelector('[data-kontakt-formular] button[type=submit]').click(); return true; })()`);
await warte(800);
pruefe('Kontakt: Dankestext sichtbar', await auswerten(s, `!document.querySelector('[data-kontakt-fertig]').hidden`));
await s.senden('Fetch.disable');
abfangen = null;

// 4. Handy-Menü funktioniert wie vorher
await lade(s, BASIS + '/lebenslauf/', {w: 390, h: 844, mobil: true}, 800);
pruefe('Handy-Menü öffnet', await auswerten(s, `(() => { document.querySelector('.menue-knopf').click(); return document.querySelector('.menue-knopf').getAttribute('aria-expanded') === 'true'; })()`));

// 5. Raum (optional, gebauter Stand)
if (RAUM) {
  const vorher = anfragen.length;
  await lade(s, RAUM, BREIT, 3000);
  pruefe('Raum geladen (Anfragen aufgezeichnet)', anfragen.length > vorher, String(anfragen.length - vorher));
}

pruefe('keine Anfrage an eine Statistik-Adresse, kein sendBeacon', statistik().length === 0, JSON.stringify(statistik()));
pruefe('keine JavaScript-Ausnahmen', ausnahmen.length === 0, ausnahmen.join(' | '));
await s.schliessen();
console.log(fehler === 0 ? '\nalle grün' : `\n${fehler} fehlgeschlagen`);
process.exit(fehler === 0 ? 0 : 1);
