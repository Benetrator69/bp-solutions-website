// Vorgabe des Nutzers (24.11.2026): Vor jedem Download fragt die Seite „<Name> herunterladen?“; ohne Bestätigung
// passiert nichts. Gemeinsam für Raum und schlichte Version (Kopie nach site/assets/geteilt/, site/lokal/geteilt.mjs).
// Die Rückfrage ist der Bestätigungsdialog des Browsers: barrierefrei, auf Handy und Desktop gleich.
export const downloadFrage = name => `${name} herunterladen?`;

/** Hängt die Rückfrage an einen Download-Link. confirmFn ist für Tests austauschbar. */
export function mitRueckfrage(link, name, confirmFn = text => globalThis.confirm(text)) {
  link.addEventListener('click', ev => { if (!confirmFn(downloadFrage(name))) ev.preventDefault(); });
  return link;
}
