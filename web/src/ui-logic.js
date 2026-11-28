// Reine Logik der Oberfläche über dem Raum (W2): Titelzustand, Ladefortschritt, Angebot der schlichten Version, Fehlertexte.

// Titel „Arbeitszimmer“: groß beim Ankommen, klein oben links nach der ersten Interaktion.
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Fn', 'OS']);
export const INTERACTION_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

// Klick, Ziehen, Taste (außer reinen Zusatztasten), Scrollen, Berührung und Ansichtswechsel zählen als Interaktion.
export function isInteraction(event) {
  if (!event) return false;
  if (event.type === 'keydown') return !MODIFIER_KEYS.has(event.key);
  return INTERACTION_EVENTS.includes(event.type) || event.type === 'viewchange';
}
export const titleMode = interacted => (interacted ? 'small' : 'big');
// Der Titel bewegt sich nur, wenn es etwas zu bewegen gibt und die Person keine reduzierte Bewegung wünscht.
export const titleAnimates = (interacted, reducedMotion) => Boolean(interacted) && !reducedMotion;

// Ladefortschritt (0 bis 1) aus Modell (Bytes), Lightmaps (Anzahl) und Shader-Übersetzung.
// Gewichte nach Dateigröße: Modell ca. 4,3 MB, zwei Lightmaps ca. 0,9 MB, Shader nur Zeit.
export const PROGRESS_WEIGHTS = {model: 0.78, light: 0.14, compile: 0.08};
export const EXPECTED_MODEL_BYTES = 4.5e6;      // Ersatz, wenn der Server keine Gesamtgröße nennt (oder gzip sie verfälscht)

export function modelFraction({loaded = 0, total = 0} = {}) {
  if (!(loaded > 0)) return 0;
  // Gesamtgröße unbekannt oder kleiner als das Geladene (komprimierte Länge): geschätzt, nie ganz voll
  if (!(total > 0) || loaded > total) return Math.min(0.95, loaded / EXPECTED_MODEL_BYTES);
  return Math.min(1, loaded / total);
}
export function overallProgress({model, light = {}, compile = false, done = false} = {}) {
  if (done) return 1;
  const l = light.expected > 0 ? Math.min(1, (light.done || 0) / light.expected) : 0;
  const value = PROGRESS_WEIGHTS.model * modelFraction(model) + PROGRESS_WEIGHTS.light * l + PROGRESS_WEIGHTS.compile * (compile ? 0.5 : 0);
  return Math.min(0.99, Math.max(0, value));
}
// Der Balken läuft nie rückwärts.
export const monotonic = (previous, next) => Math.max(previous, next);

// Datensparmodus oder sehr langsame Verbindung: die schlichte Version wird angeboten (nie automatisch aufgerufen).
export function offerSimpleVersion(connection) {
  if (!connection) return false;
  return connection.saveData === true || connection.effectiveType === '2g' || connection.effectiveType === 'slow-2g';
}

const FAILURES = {
  webgl: {title: 'Der 3D-Raum lässt sich hier nicht anzeigen.', text: 'Dem Browser fehlt die Unterstützung für WebGL 2 oder sie ist ausgeschaltet. Die schlichte Version zeigt alle Inhalte ohne 3D.'},
  load: {title: 'Der Raum konnte nicht geladen werden.', text: 'Eine Datei ist nicht angekommen. Die Seite lässt sich neu laden, oder die schlichte Version zeigt alle Inhalte ohne 3D.'},
  context: {title: 'Die 3D-Ansicht wurde unterbrochen.', text: 'Die Grafikkarte hat die Darstellung beendet. Die Seite lässt sich neu laden, oder die schlichte Version zeigt alle Inhalte ohne 3D.'},
};
export function failureMessage(error, kind) {
  if (kind && FAILURES[kind]) return {kind, ...FAILURES[kind]};
  const text = String(error?.message ?? error ?? '');
  const key = /webgl|context|renderer/i.test(text) ? 'webgl' : 'load';
  return {kind: key, ...FAILURES[key]};
}

// Ansage für Bildleser, sobald der Raum fertig geladen ist (das Ladebild verschwindet, die Dinge-Liste füllt sich).
export const LOADED_ANNOUNCEMENT = 'Der Raum ist geladen. Alle Dinge im Raum stehen als Knöpfe in der Liste „Dinge im Raum“, die schlichte Version ist der erste Link.';

// Desktop: Ansage nach Klick auf einen Ansichtsknopf (im Handy-Layout sagt die Platzleiste den Namen selbst an).
export const viewAnnouncement = name => (String(name ?? '').trim() ? `Ansicht: ${String(name).trim()}` : '');
