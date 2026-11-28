// Übergang vom Raum in die schlichte Version (Wunsch des Nutzers 24.11.2026: nicht so zackig umschalten).
// Ablauf: Cremefarbene Blende mit „Schlichte Version wird geladen …“ blendet über den Raum (ca. 0,45 s), dann Seitenwechsel.
// Die schlichte Version liest den Schlüssel in sessionStorage (site/assets/js-an.js) und blendet sich weich ein.
// Bei „Bewegung reduzieren“ fast sofort. Strg-/Cmd-/Mittelklick und target=_blank bleiben unverändert (neuer Tab).
export const WECHSEL_TEXT = 'Schlichte Version wird geladen …';
export const RAUM_TEXT = 'Arbeitszimmer wird geladen …';
export const WECHSEL_SCHLUESSEL = 'bp-wechsel';
export const BLENDE_MS = 450;

export const wechselDauer = reduziert => (reduziert ? 0 : BLENDE_MS);

export function istWechselLink(href, base, ziel, ev = {}) {
  if (!href || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || (ev.button ?? 0) !== 0 || ev.target === '_blank') return false;
  let url;
  try { url = new URL(href, base); } catch { return false; }
  const start = new URL(base);
  return url.origin === start.origin && url.pathname === new URL(ziel, base).pathname && !href.startsWith('#');
}

/** Zeigt die Blende und wechselt danach die Seite. Mehrfachaufrufe lösen nur einen Wechsel aus. */
export function wechsleZu(url, {doc = document, win = window, text = WECHSEL_TEXT, art = 'schlicht'} = {}) {
  if (doc.getElementById('seitenwechsel')) return;
  const reduziert = !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const blende = doc.createElement('div');
  blende.id = 'seitenwechsel'; blende.className = art; blende.setAttribute('role', 'status'); blende.setAttribute('aria-live', 'polite');
  const absatz = doc.createElement('p'); absatz.textContent = text; blende.append(absatz);
  doc.body.append(blende);
  // Nur die schlichte Version blendet sich danach ein; der Raum hat seinen eigenen Ladebildschirm.
  if (art === 'schlicht') { try { win.sessionStorage.setItem(WECHSEL_SCHLUESSEL, '1'); } catch { /* ohne Speicher eben ohne Einblenden */ } }
  blende.getBoundingClientRect();                 // Ausgangszustand festhalten, damit die Blende wirklich animiert
  blende.classList.add('sichtbar');
  win.setTimeout(() => win.location.assign(url), wechselDauer(reduziert));
}

/** Fängt alle Links zur schlichten Version ab und hängt die Blende davor. Kommt man per „Zurück“ wieder, ist sie weg. */
export function seitenwechselEinrichten(ziel, {doc = document, win = window, text, art} = {}) {
  doc.addEventListener('click', ev => {
    const a = ev.target?.closest?.('a[href]');
    if (!a || !istWechselLink(a.getAttribute('href'), win.location.href, ziel, {metaKey: ev.metaKey, ctrlKey: ev.ctrlKey, shiftKey: ev.shiftKey, altKey: ev.altKey, button: ev.button, target: a.target})) return;
    ev.preventDefault();
    wechsleZu(a.href, {doc, win, text, art});
  }, true);
  win.addEventListener('pageshow', ev => { if (ev.persisted) doc.getElementById('seitenwechsel')?.remove(); });
}
