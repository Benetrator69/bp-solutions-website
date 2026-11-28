// R3 (E5/E6), W9: Leseliste: ein Zettel mit Büchervorschlägen und Artikeln. Die echten Einträge liefert der Nutzer später;
// bis dahin neutrale Platzhalter.
//
// Bücher: {title, author, note?, color}. Reihenfolge = Bücher von unten nach oben im Stapel auf dem Beistelltisch
//   (Rückenflächen reading_spine_0 … _4 aus Blender); color = Farbe des Buchrückens (Palette), note = ein kurzer Satz.
// Artikel: {title, source, url?}. url nur mit https (sonst wird kein Link gezeigt); Links öffnen in neuem Tab.
export const READING_LIST = [
  {title: 'Titel 1', author: 'Autor', note: 'Das lese ich gerade.', color: '#23463A'},
  {title: 'Titel 2', author: 'Autorin', note: 'Lese ich immer wieder.', color: '#6E2233'},
  {title: 'Titel 3', author: 'Autor', note: 'Hat mir viel gezeigt.', color: '#1E2440'},
  {title: 'Titel 4', author: 'Autorin', note: 'Liegt als Nächstes bereit.', color: '#C98A3C'},
  {title: 'Titel 5', author: 'Autor', note: 'Kurz und gut.', color: '#2FA6A0'},
];
export const ARTICLES = [
  {title: 'Artikel 1', source: 'Quelle', url: null},
  {title: 'Artikel 2', source: 'Quelle', url: null},
];
export const spineText = book => `${book.title} · ${book.author}`;

// Platzhalter erkennen („Titel 1“, „Artikel 2“ …): solange nur solche in der Liste stehen, zeigt der Zettel „Die Leseliste folgt.“
export const isPlaceholder = item => /^(Titel|Artikel) \d+$/.test(item?.title ?? '');

// Nur vollständige https-Adressen werden zu Links.
export function safeLink(url) {
  if (typeof url !== 'string' || !/^https:\/\/[^/]/i.test(url)) return null;
  try { const u = new URL(url); return u.protocol === 'https:' && u.hostname ? u.href : null; } catch { return null; }
}

export function readingSheet({books = READING_LIST, articles = ARTICLES} = {}) {
  const b = books.map(x => ({title: x.title, author: x.author ?? '', note: x.note ?? '', placeholder: isPlaceholder(x)}));
  const a = articles.map(x => ({title: x.title, source: x.source ?? '', href: safeLink(x.url), placeholder: isPlaceholder(x)}));
  if ([...b, ...a].every(i => i.placeholder)) return {pending: true, text: 'Die Leseliste folgt.', books: [], articles: []};
  return {pending: false, books: b, articles: a};
}
