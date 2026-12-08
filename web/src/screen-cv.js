// Lebenslauf-Buch (W6): aufgeschlagene Doppelseite als HTML im Buch-Stil. Inhalt aus cv-data.js, PDF-Knopf nur hier.
// Die Bewegung des 3D-Buchs (herausgleiten, zum Betrachter drehen) steht in screens.js; hier nur die Seite.
import {el} from './dom-util.js';
import {SLIDE_DELAY_MS} from './object-view.js';
import {CV, cvPages, periodParts, pdfReachable, PDF_PENDING_TEXT} from './cv-data.js';
import {CV_PDF_URL} from './site-config.js';
import {mitRueckfrage} from './download-frage.js';

const when = period => {
  const nodes = [];
  periodParts(period).forEach((p, i) => {
    if (i) nodes.push(' – ');
    nodes.push(p.datetime ? el('time', {dateTime: p.datetime, textContent: p.text}) : p.text);
  });
  return el('span', {className: 'cv-when'}, ...nodes);
};
const entry = e => el('li', {className: 'cv-entry'}, when(e.period), el('h4', {textContent: e.title}), el('p', {className: 'cv-org', textContent: e.org}), el('p', {className: 'cv-text', textContent: e.text}));
const section = (title, ...children) => el('section', {className: 'cv-sec'}, el('h3', {textContent: title}), ...children);

const SECTIONS = {
  profile: () => section('Profil', el('p', {textContent: CV.profile})),
  experience: () => section('Berufserfahrung', el('ol', {className: 'cv-list'}, ...CV.experience.map(entry))),
  education: () => section('Ausbildung', el('ol', {className: 'cv-list'}, ...CV.education.map(entry))),
  skills: () => section('Kenntnisse', el('dl', {className: 'cv-skills'}, ...CV.skills.flatMap(s => [el('dt', {textContent: s.group}), el('dd', {textContent: s.items.join(', ')})]))),
  languages: () => section('Sprachen', el('ul', {className: 'cv-plain'}, ...CV.languages.map(l => el('li', {textContent: `${l.name} (${l.level})`})))),
  contact: () => section('Kontakt', el('p', {}, el('a', {href: `mailto:${CV.contact.mail}`, textContent: CV.contact.mail}), el('br'), CV.contact.place)),
};

export function createCvScreen({fetchFn = globalThis.fetch, base = 'http://localhost/', close = () => {}} = {}) {
  let root = null, page = 0, pdfSlot = null, checked = false;
  const mobile = () => matchMedia('(max-width: 650px)').matches;
  const pages = cvPages();

  function build() {
    const leaves = pages.map((ids, i) => el('section', {className: 'cv-page', attrs: {'aria-label': i ? 'Rechte Seite' : 'Linke Seite', 'data-page': String(i)}},
      ...(i === 0 ? [el('h2', {className: 'cv-name', textContent: CV.name})] : []), ...ids.map(id => SECTIONS[id]())));
    const prev = el('button', {type: 'button', className: 'cv-turn cv-prev', textContent: '← Vorherige Seite'});
    const next = el('button', {type: 'button', className: 'cv-turn cv-next', textContent: 'Nächste Seite →'});
    pdfSlot = el('div', {className: 'cv-pdf'});
    renderPdf(null);
    const book = el('article', {className: 'cv-book', attrs: {'aria-label': 'Lebenslauf'}},
      el('div', {className: 'cv-spread'}, ...leaves, el('span', {className: 'cv-ribbon', attrs: {'aria-hidden': 'true'}})),
      el('div', {className: 'cv-foot'}, prev, el('span', {className: 'cv-pageno', attrs: {'aria-live': 'polite'}}), next, pdfSlot));
    root = el('div', {className: 'cv-wrap'}, book);
    const turn = to => { page = Math.min(1, Math.max(0, to)); sync(); };
    prev.addEventListener('click', () => turn(0)); next.addEventListener('click', () => turn(1));
    root._turn = turn; root._sync = sync;
    window.addEventListener('resize', sync);
    sync();
    return root;
  }
  function sync() {
    if (!root) return;
    const one = mobile();
    root.classList.toggle('one', one);
    root.querySelectorAll('.cv-page').forEach((p, i) => { p.hidden = one && i !== page; });
    root.querySelector('.cv-prev').hidden = !one || page === 0;
    root.querySelector('.cv-next').hidden = !one || page === 1;
    root.querySelector('.cv-pageno').textContent = one ? `Seite ${page + 1} von 2` : '';
  }
  function renderPdf(available) {
    pdfSlot.replaceChildren();
    if (available) {
      pdfSlot.append(mitRueckfrage(el('a', {className: 'cv-mark', href: CV_PDF_URL, download: '', textContent: 'Lebenslauf als PDF'}), 'Lebenslauf (PDF)'));
    } else {
      const note = el('p', {id: 'cv-pdf-note', className: 'cv-pdf-note', textContent: available === null ? 'PDF wird geprüft …' : PDF_PENDING_TEXT});
      const button = el('button', {type: 'button', className: 'cv-mark', disabled: true, textContent: available === null ? 'Lebenslauf als PDF' : 'PDF folgt', attrs: {'aria-describedby': 'cv-pdf-note'}});
      pdfSlot.append(button, note);
    }
  }
  // Vorabprüfung wie bei den Demos (W5): erst wenn die Datei wirklich ein PDF ist, wird der Knopf zum Download.
  async function check() {
    if (checked) return; checked = true;
    try {
      const response = await fetchFn(new URL(CV_PDF_URL, base).href, {method: 'HEAD', credentials: 'omit', cache: 'no-store'});
      renderPdf(pdfReachable({status: response.status, contentType: response.headers?.get?.('content-type') ?? ''}));
    } catch { renderPdf(false); }
  }

  return {
    id: 'cv', title: 'Lebenslauf', kicker: 'AM REGAL', device: true, delay: SLIDE_DELAY_MS, canvas: null, build,
    onTexture: () => {},
    enter() { page = 0; sync(); check(); },
    focusFirst: () => (root.querySelector('.cv-book').setAttribute('tabindex', '-1'), root.querySelector('.cv-book').focus({preventScroll: true})),
    handleEscape: () => false,
    onClose() {},
  };
}
