// Schlichte Version: Handy-Menü, PDF-Knopf im Lebenslauf und E-Mail-Adresse aus den Settings (/api/public/…).
// Seitentexte, Projektkarten und Grundsätze setzt seit Schlicht-CMS Teil 2 der Server (PHP-Vorlagen, app/texte/);
// hier wird kein Seitentext mehr nachgeladen. Ohne JavaScript oder bei Fehlern der Schnittstelle bleibt das HTML stehen.
import {mitRueckfrage} from './geteilt/download-frage.js';
import {seitenwechselEinrichten, RAUM_TEXT} from './geteilt/seitenwechsel.js';

// Rückweg in den 3D-Raum (Menüpunkt „3D-Arbeitszimmer“): kurze Blende in Raumfarben statt hartem Umschalten.
seitenwechselEinrichten('/', {text: RAUM_TEXT, art: 'raum'});

const API = '/api/public';

/* ---------- Menü ---------- */
function menue() {
  const knopf = document.querySelector('.menue-knopf');
  const nav = document.getElementById('hauptmenue');
  if (!knopf || !nav) return;
  const setze = offen => {
    knopf.setAttribute('aria-expanded', String(offen));
    nav.classList.toggle('offen', offen);
  };
  knopf.addEventListener('click', () => setze(knopf.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && knopf.getAttribute('aria-expanded') === 'true') { setze(false); knopf.focus(); }
  });
  document.addEventListener('click', e => {
    if (knopf.getAttribute('aria-expanded') === 'true' && !e.target.closest('.kopf')) setze(false);
  });
  matchMedia('(min-width: 48em)').addEventListener('change', e => { if (e.matches) setze(false); });
}

/* ---------- Schnittstelle ---------- */
async function holeJSON(pfad) {
  const antwort = await fetch(API + pfad, {headers: {Accept: 'application/json'}});
  if (!antwort.ok) throw new Error('HTTP ' + antwort.status);
  return antwort.json();
}

// Lebenslauf: PDF-Knopf wie im Raum erst aktiv, wenn /lebenslauf.pdf wirklich ein PDF ist
// (der Server prüft die PDF-Kennung am Dateianfang, api/public/lebenslauf-pdf/).
async function lebenslaufPdf() {
  const knopf = document.querySelector('[data-pdf]');
  if (!knopf) return;
  const {vorhanden} = await holeJSON('/lebenslauf-pdf/');
  if (vorhanden !== true) return;
  const link = document.createElement('a');
  link.className = 'knopf knopf-voll';
  link.href = '/lebenslauf.pdf';
  link.setAttribute('download', '');
  link.textContent = 'Lebenslauf als PDF';
  mitRueckfrage(link, 'Lebenslauf (PDF)');
  knopf.replaceWith(link);
  document.querySelector('[data-pdf-hinweis]')?.remove();
}

async function email() {
  if (!document.querySelector('[data-cms-email]')) return;
  const {settings} = await holeJSON('/site/');
  const adresse = settings?.site?.email;
  if (typeof adresse !== 'string' || !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(adresse)) return;
  document.querySelectorAll('[data-cms-email]').forEach(a => { a.textContent = adresse; a.href = 'mailto:' + adresse; });
}

menue();
for (const schritt of [lebenslaufPdf, email]) {
  schritt().catch(fehler => console.info('[schlicht] Inhalt aus dem HTML bleibt:', fehler.message));
}
