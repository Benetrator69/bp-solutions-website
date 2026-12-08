// A3: Wann die 3D-Kulisse statt der gemalten Aussicht (A2) gilt, und ihre Dateien. Ohne three.js, damit main.js die Regel billig hat.
// Kulisse: freigegebene Jahreszeiten (Bilder vorhanden und Abnahmebilder sauber) auf Geräten, die nicht klein oder schwach sind
// (small). Prüfschalter ?kulisse=aus|an zum Live-Vergleich.
export const KULISSE_SEASONS = ['winter', 'sommer', 'fruehling', 'herbst'];
export function kulisseFor({season, small, search}) {
  if (!KULISSE_SEASONS.includes(season)) return false;
  const p = new URLSearchParams(search).get('kulisse');
  return p === 'an' ? true : p === 'aus' ? false : !small;
}
// Nach jedem Austausch der Bilder erhöhen (feste Dateinamen, der Anhang verhindert gemischten Browser-Cache).
export const KULISSE_VERSION = 'a3-4';
const kf = (base, name) => `${base}aussicht/kulisse/${name}?v=${KULISSE_VERSION}`;
// platte: Hintergrund über den Halbraum (Alpha 0 = Himmel), nah: nahe Ebenen (Alpha = Ebene), stuecke: Stücke und Plätze der nahen
// Ebenen jenseits des Gemäldes (web/tools/kulisse_platten.py)
export function kulisseFiles(season, side, base = '/') {
  const f = ext => kf(base, `${season}_${side}_${ext}`);
  return {platte: f('platte.webp'), nah: f('nah.webp'), stuecke: f('nah.json')};
}
// Birke (nur links): Aststücke, Rinde der Röhren, Lage (web/tools/kulisse_birke.py)
export function birkeFiles(season, base = '/') {
  const f = ext => kf(base, `${season}_birke${ext}`);
  return {aeste: f('_aeste.webp'), rinde: f('_rinde.webp'), json: f('.json')};
}
