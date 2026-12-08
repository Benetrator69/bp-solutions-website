// Leseliste (W6, W9): ein Papierzettel neben dem Bücherstapel mit zwei Gruppen „Bücher“ und „Artikel“ (leere entfallen).
// Einträge aus reading-store.js (dieselbe Quelle wie die Buchrücken); ohne Antwort oder ohne Einträge „Die Leseliste folgt.“.
// Alles als Text (textContent). Links nur https (safeLink, ein zweites Mal geprüft), neuer Tab, ohne Referrer.
import {el} from './dom-util.js';
import {SLIDE_DELAY_MS} from './object-view.js';
import {readingSheet, safeLink, READING_LOADING_TEXT} from './reading-list.js';
import {readingStore} from './reading-store.js';

function item(e) {
  const href = safeLink(e.href);   // nie eine andere Adresse als eine geprüfte https-Adresse als href
  const title = href
    ? el('a', {className: 'rl-title', href, textContent: e.title, attrs: {target: '_blank', rel: 'noopener noreferrer'}})
    : el('span', {className: 'rl-title', textContent: e.title});
  return el('li', {}, title, ' ', el('span', {className: 'rl-by', textContent: e.author}), el('p', {className: 'rl-note', textContent: e.note}));
}

export function sheetNodes(state) {
  if (state.status === 'idle' || state.status === 'loading') return [el('p', {className: 'rl-pending', textContent: READING_LOADING_TEXT})];
  const sheet = readingSheet(state.entries);
  if (sheet.pending) return [el('p', {className: 'rl-pending', textContent: sheet.text})];
  return sheet.groups.flatMap(g => [el('h3', {textContent: g.label}), el('ul', {className: 'rl-list'}, ...g.items.map(item))]);
}

export function createReadingScreen({close = () => {}, store = readingStore} = {}) {
  let shut = null;
  function build() {
    const body = el('div', {className: 'rl-body', attrs: {'aria-live': 'polite'}});
    const render = state => body.replaceChildren(...sheetNodes(state));
    render(store.state);
    store.subscribe(render);
    shut = el('button', {type: 'button', className: 'rl-close', textContent: 'Schließen'});
    shut.addEventListener('click', close);
    return el('aside', {className: 'rl-card', attrs: {'aria-label': 'Leseliste'}}, el('h2', {textContent: 'Leseliste'}), body, shut);
  }
  return {
    id: 'reading', title: 'Leseliste', kicker: 'AM BEISTELLTISCH', device: true, delay: SLIDE_DELAY_MS, canvas: null, build,
    onTexture: () => {},
    focusFirst: () => { store.load(); shut.focus({preventScroll: true}); },   // nach einem Fehlschlag beim nächsten Öffnen erneut versuchen
    handleEscape: () => false,
    onClose() {},
  };
}
