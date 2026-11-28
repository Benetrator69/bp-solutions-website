// Kontaktformular der schlichten Version. Prüfung, Zustände und Zustellung sind dieselben wie beim Notizbuch im Raum
// (assets/geteilt/ = unveränderte Kopien von web/src/contact-logic.js und contact-client.js, siehe lokal/geteilt.mjs).
// Endpunkt /api/public/contact/ (Server-Vorschlag server/contact/). Nichts wird im Browser gespeichert.
import {validate, remaining, initialContact, contactStep, statusRegions} from './geteilt/contact-logic.js';
import {createContactClient} from './geteilt/contact-client.js';

const form = document.querySelector('[data-kontakt-formular]');
if (form) {
  const client = createContactClient({endpoint: '/api/public/contact/', base: location.href, mode: 'live'});
  const fertig = document.querySelector('[data-kontakt-fertig]');
  const status = form.querySelector('[data-kontakt-status]');
  const alarm = form.querySelector('[data-kontakt-alarm]');
  const melde = (art, text) => { const r = statusRegions(art, text); status.textContent = r.status; alarm.textContent = r.alert; };
  const zaehler = form.querySelector('[data-kontakt-zaehler]');
  const knopf = form.querySelector('button[type=submit]');
  const feld = k => form.elements.namedItem(k);
  const fehlerEl = k => document.getElementById(`kontakt-${k}-fehler`);
  const geoeffnet = performance.now();
  let zustand = initialContact();

  const zeige = fehler => {
    for (const k of ['name', 'email', 'message']) {
      const text = fehler?.[k];
      fehlerEl(k).hidden = !text;
      fehlerEl(k).textContent = text || '';
      if (text) feld(k).setAttribute('aria-invalid', 'true'); else feld(k).removeAttribute('aria-invalid');
    }
  };
  const zaehle = () => { zaehler.textContent = `${Math.max(0, remaining(feld('message').value))} Zeichen übrig`; };
  feld('message').addEventListener('input', zaehle);
  zaehle();
  for (const k of ['name', 'email', 'message']) {
    feld(k).addEventListener('input', () => { if (!fehlerEl(k).hidden) { zustand = {...zustand, errors: {...zustand.errors, [k]: undefined}}; zeige(zustand.errors); } });
  }

  form.addEventListener('submit', async ereignis => {
    ereignis.preventDefault();
    const werte = {name: feld('name').value, email: feld('email').value, message: feld('message').value};
    zustand = contactStep(zustand, {type: 'submit', fields: werte});
    zeige(zustand.errors);
    melde('none');
    if (zustand.status === 'editing') { feld(zustand.firstError)?.focus(); return; }
    if (zustand.status !== 'sending') return;
    knopf.disabled = true; form.setAttribute('aria-busy', 'true'); melde('info', 'Wird gesendet …');
    const ergebnis = await client.send(validate(werte).values, {website: feld('website').value, elapsedMs: Math.round(performance.now() - geoeffnet)});
    zustand = contactStep(zustand, {type: 'result', result: ergebnis});
    knopf.disabled = false; form.removeAttribute('aria-busy');
    if (zustand.status === 'sent') {
      form.reset(); zaehle(); melde('none');
      form.hidden = true; fertig.hidden = false; fertig.focus();
    } else {
      melde('error', zustand.message);
      zustand = contactStep(zustand, {type: 'edit'});
    }
  });

  document.querySelector('[data-kontakt-neu]')?.addEventListener('click', () => {
    zustand = initialContact(); fertig.hidden = true; form.hidden = false; feld('name').focus();
  });
}
