// Tastenbelegung der festen Kamera: heranholen, zurücksetzen, Hilfe.
// Tasten (nur, wenn der Fokus nicht in einem Eingabefeld, iframe oder einer Nahansicht liegt: inField).
const MAP = {
  '+': {zoom: 1}, '=': {zoom: 1}, '-': {zoom: -1}, '_': {zoom: -1},
  0: {reset: true}, '?': {help: true}, h: {help: true},
};
export function keyAction({key, inField = false, ctrlKey = false, metaKey = false, altKey = false}) {
  if (inField || ctrlKey || metaKey || altKey || typeof key !== 'string') return null;
  return MAP[key.toLowerCase()] ?? null;
}
