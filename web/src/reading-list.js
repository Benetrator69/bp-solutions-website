// Leseliste im Raum (E5/E6, W9): reine Logik. Eine Empfehlungsliste für Besucher mit Büchern UND Artikeln (kein Lesestatus).
// Die Einträge kommen zur Laufzeit vom eigenen Endpunkt api/public/leseliste/ (site/api/public/leseliste/, gepflegt im Admin
// „Leseliste“); Abruf in reading-client.js, Zwischenspeicher in reading-store.js.
// Antwort: {ok:true, eintraege:[{typ:'buch'|'artikel', titel, autor (bei Artikeln die Quelle), grund, link ('' = keiner)}]}.
// Der Browser prüft sie ein zweites Mal (parseReadingResponse): Links nur https (safeLink), bei Artikeln Pflicht.
// Ohne Antwort oder ohne Einträge zeigt der Zettel „Die Leseliste folgt.“.
//
// Zettel: zwei Gruppen „Bücher“ und „Artikel“ (leere entfallen), Reihenfolge innerhalb der Gruppe wie im Admin.
// Buchrücken: Die ersten SPINE_COLORS.length BÜCHER (Typ buch, in Listenreihenfolge, das erste unten im Stapel auf dem
// Beistelltisch; Rückenflächen reading_spine_0 … _4 aus Blender) bekommen „Titel · Autor“; die Farbe hängt an der Stelle im
// Stapel, nicht am Buch. Rücken ohne Buch bleiben ohne Text.

export const READING_PENDING_TEXT = 'Die Leseliste folgt.';
export const READING_LOADING_TEXT = 'Wird geladen …';
export const READING_MAX = 30;
export const LINK_MAX = 300;
/** Reihenfolge der Gruppen; die Schlüssel stehen auch in site/app/leseliste.php (LESELISTE_TYPEN, Test prüft Gleichheit). */
export const READING_TYPES = [
  {key: 'buch', label: 'Bücher'},
  {key: 'artikel', label: 'Artikel'},
];
export const SPINE_COLORS = ['#23463A', '#6E2233', '#1E2440', '#C98A3C', '#2FA6A0'];
export const SPINE_TEXT_MAX = 44;
const LIMITS = {titel: 80, autor: 60, grund: 160};
const RANK = Object.fromEntries(READING_TYPES.map((t, i) => [t.key, i]));
const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

// Ein Text: 1 bis max Zeichen nach dem Trimmen, keine Steuerzeichen (auch keine Zeilenumbrüche). Sonst null.
// Länge in Zeichen (Codepunkte) wie mb_strlen auf dem Server, nicht in UTF-16-Einheiten.
const len = s => [...s].length;
const text = (v, max) => (typeof v === 'string' && len(v.trim()) >= 1 && len(v.trim()) <= max && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim() : null);

/**
 * Nur vollständige https-Adressen werden zu Links: druckbares ASCII ohne Anführungszeichen, spitze und geschweifte Klammern,
 * Backslash und Akzent, höchstens 300 Zeichen, Host aus Namensteilen mit Punkt (keine IP- und Zahl-Hosts), kein Port 0, keine Benutzer- oder Passwortangabe
 * (wie leseliste_link_fehler() in site/app/leseliste.php). Gibt die normalisierte Adresse zurück, sonst null.
 */
export function safeLink(url) {
  if (typeof url !== 'string' || url.length > LINK_MAX || !/^https:\/\/[\x21-\x7E]+$/.test(url) || /["'<>\\`^{|}]/.test(url)) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password && HOST.test(u.hostname) && !/\.(\d+|0x[0-9a-f]+)$/i.test(u.hostname) && u.port !== '0' ? u.href : null;
  } catch { return null; }
}

/** @returns {{type:string, title:string, author:string, note:string, href:string|null}|null} */
export function parseEntry(data) {
  if (!data || typeof data !== 'object') return null;
  const type = typeof data.typ === 'string' && Object.hasOwn(RANK, data.typ) ? data.typ : null;
  const title = text(data.titel, LIMITS.titel), author = text(data.autor, LIMITS.autor), note = text(data.grund, LIMITS.grund);
  const raw = data.link ?? '';
  const href = raw === '' ? null : safeLink(raw);
  if (!type || !title || !author || !note || typeof raw !== 'string' || (raw !== '' && !href) || (type === 'artikel' && !href)) return null;
  return {type, title, author, note, href};
}

/** Nach Typ gruppiert (Bücher, dann Artikel), innerhalb stabil. */
export function orderedEntries(entries) {
  return entries.map((e, i) => [e, i]).sort((a, b) => RANK[a[0].type] - RANK[b[0].type] || a[1] - b[1]).map(([e]) => e);
}

/** @returns {{ok:true, entries:NonNullable<ReturnType<typeof parseEntry>>[]}|{ok:false}} Ungültige Einträge fallen weg, mehr als READING_MAX werden abgeschnitten. */
export function parseReadingResponse(data) {
  if (!data || data.ok !== true || !Array.isArray(data.eintraege)) return {ok: false};
  return {ok: true, entries: orderedEntries(data.eintraege.slice(0, READING_MAX).map(parseEntry).filter(Boolean))};
}

export const spineText = book => {
  const full = `${book.title} · ${book.author}`;
  const zeichen = [...full];
  return zeichen.length <= SPINE_TEXT_MAX ? full : `${zeichen.slice(0, SPINE_TEXT_MAX - 1).join('').trimEnd()}…`;
};

/** Bücher (nur Typ buch) für die Rücken: höchstens SPINE_COLORS.length, jedes mit der Farbe seiner Stelle im Stapel. */
export const spineBooks = entries => orderedEntries(entries).filter(e => e.type === 'buch').slice(0, SPINE_COLORS.length).map((e, i) => ({...e, color: SPINE_COLORS[i]}));

/** Zettel: Gruppen Bücher und Artikel (leere entfallen). Ohne Einträge {pending:true, text}. */
export function readingSheet(entries = []) {
  const groups = READING_TYPES.map(t => ({type: t.key, label: t.label, items: entries.filter(e => e.type === t.key)})).filter(g => g.items.length);
  return groups.length ? {pending: false, groups} : {pending: true, text: READING_PENDING_TEXT, groups: []};
}
