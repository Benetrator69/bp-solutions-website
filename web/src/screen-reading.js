// Leseliste (W6, W9): ein Papierzettel neben dem Bücherstapel mit zwei Abschnitten „Bücher“ und „Artikel“.
// Einträge aus reading-list.js, dieselbe Quelle wie die Buchrücken. Links nur https, neuer Tab, ohne Referrer.
import {el} from './dom-util.js';
import {readingSheet} from './reading-list.js';

function bookItem(b) {
  return el('li', {className: b.placeholder ? 'rl-placeholder' : ''},
    el('span', {className: 'rl-title', textContent: b.title}), ' ',
    el('span', {className: 'rl-by', textContent: b.author}),
    ...(b.note ? [el('p', {className: 'rl-note', textContent: b.note})] : []));
}
function articleItem(a) {
  const title = a.href
    ? el('a', {className: 'rl-title', href: a.href, textContent: a.title, attrs: {target: '_blank', rel: 'noopener noreferrer'}})
    : el('span', {className: 'rl-title', textContent: a.title});
  return el('li', {className: a.placeholder ? 'rl-placeholder' : ''}, title, ' ', el('span', {className: 'rl-by', textContent: a.source}));
}

export function createReadingScreen({close = () => {}, lists = undefined} = {}) {   // lists: {books, articles}, Standard reading-list.js
  let shut = null;
  function build() {
    const sheet = readingSheet(lists);
    const parts = [el('h2', {textContent: 'Leseliste'})];
    if (sheet.pending) parts.push(el('p', {className: 'rl-pending', textContent: sheet.text}));
    if (sheet.books.length) parts.push(el('h3', {textContent: 'Bücher'}), el('ul', {className: 'rl-list'}, ...sheet.books.map(bookItem)));
    if (sheet.articles.length) parts.push(el('h3', {textContent: 'Artikel'}), el('ul', {className: 'rl-list'}, ...sheet.articles.map(articleItem)));
    shut = el('button', {type: 'button', className: 'rl-close', textContent: 'Schließen'});
    shut.addEventListener('click', close);
    return el('aside', {className: 'rl-card', attrs: {'aria-label': 'Leseliste'}}, ...parts, shut);
  }
  return {
    id: 'reading', title: 'Leseliste', kicker: 'AM BEISTELLTISCH', device: true, canvas: null, build,
    onTexture: () => {},
    focusFirst: () => shut.focus({preventScroll: true}),
    handleEscape: () => false,
    onClose() {},
  };
}
