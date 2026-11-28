// Browser-Test des Kontaktformulars /kontakt/ (Chrome headless über cdp.mjs, lokaler Server).
//   node site/lokal/kontakt_pruefen.mjs [Pfad zur Mail-Protokolldatei]
// Mit Protokolldatei wird erwartet, dass der lokale Server mit -d sendmail_path="cat >> <datei>" läuft und
// .env.php Testadressen (contact_to/contact_from auf example.test) enthält; dann muss die Nachricht dort ankommen.
import {readFileSync, existsSync} from 'node:fs';
import {verbinde, lade, auswerten, warte, taste} from './cdp.mjs';

const BASIS = process.env.BASIS || 'http://127.0.0.1:8090';
const MAILLOG = process.argv[2];
let fehler = 0;
const pruefe = (name, ok, info = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !info ? '' : `\n  ${info}`)); if (!ok) fehler++; };

const s = await verbinde();
const konsole = [];
s.hoerer.push(m => {
  if (m.method === 'Runtime.exceptionThrown') konsole.push(m.params.exceptionDetails.text);
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') konsole.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
for (const d of ['Page', 'Runtime', 'Log']) await s.senden(`${d}.enable`);
await lade(s, BASIS + '/kontakt/', {w: 390, h: 844, mobil: true}, 500);

const zustand = () => auswerten(s, `(() => {
  const f = k => { const c = document.querySelector('[name=' + k + ']'); const e = document.getElementById('kontakt-' + k + '-fehler');
    return {invalid: c.getAttribute('aria-invalid'), fehler: e && !e.hidden ? e.textContent : ''}; };
  const st = document.querySelector('[data-kontakt-alarm]')?.textContent.trim() ? document.querySelector('[data-kontakt-alarm]') : document.querySelector('[data-kontakt-status]');
  return {name: f('name'), email: f('email'), message: f('message'), fokus: document.activeElement.name || document.activeElement.className,
    status: st ? st.textContent.trim() : null, rolle: st ? st.getAttribute('role') : null,
    fertig: !document.querySelector('[data-kontakt-fertig]')?.hidden, formular: !document.querySelector('[data-kontakt-formular]')?.hidden};
})()`);
const senden = () => auswerten(s, `document.querySelector('[data-kontakt-formular] button[type=submit]').click(), true`);
const setze = werte => auswerten(s, `(() => { const w = ${JSON.stringify(werte)}; for (const [k, v] of Object.entries(w)) { const c = document.querySelector('[name=' + k + ']'); c.value = v; c.dispatchEvent(new Event('input', {bubbles: true})); } return true; })()`);

pruefe('Formular vorhanden', await auswerten(s, `!!document.querySelector('[data-kontakt-formular]')`));
await senden(); await warte(100);
let z = await zustand();
pruefe('leer abgeschickt: drei Fehler, aria-invalid', z.name.invalid === 'true' && z.email.invalid === 'true' && z.message.invalid === 'true' && z.name.fehler !== '', JSON.stringify(z));
pruefe('Fokus auf dem ersten Fehler', z.fokus === 'name', z.fokus);

await setze({name: 'Test Person', email: 'keine-adresse', message: 'Hallo'});
await senden(); await warte(100);
z = await zustand();
pruefe('ungültige E-Mail: nur E-Mail-Fehler', !z.name.invalid && z.email.invalid === 'true' && !z.message.invalid && z.fokus === 'email', JSON.stringify(z));

pruefe('Honigtopf nicht per Tab erreichbar', await auswerten(s, `document.querySelector('[name=website]').tabIndex === -1`));
pruefe('Zeichenzähler', /1995 Zeichen übrig/.test(await auswerten(s, `document.querySelector('[data-kontakt-zaehler]').textContent`)));

const marke = 'Probe-' + Date.now();
await setze({name: 'Test Person', email: 'test@example.test', message: `Nachricht ${marke}`});
await warte(3200);   // der Server verwirft Nachrichten, die schneller als 3 s ausgefüllt wurden
await senden(); await warte(1500);
z = await zustand();
if (MAILLOG) {
  pruefe('Erfolg angezeigt, Formular ausgeblendet', z.fertig && !z.formular, JSON.stringify(z));
  pruefe('Nachricht im Mail-Protokoll angekommen', existsSync(MAILLOG) && readFileSync(MAILLOG, 'utf8').includes(marke));
} else {
  pruefe('ohne Mail-Konfiguration: Fehlermeldung mit Ausweichadresse', z.rolle === 'alert' && /office@bp-solutions\.at/.test(z.status), JSON.stringify(z));
}
pruefe('keine Konsolenfehler (außer erwartetem 503 ohne Mail-Konfiguration)', konsole.filter(k => MAILLOG || !/503/.test(k)).length === 0, konsole.join(' | '));
await s.schliessen();
console.log(fehler === 0 ? '\nalle grün' : `\n${fehler} fehlgeschlagen`);
process.exit(fehler === 0 ? 0 : 1);
