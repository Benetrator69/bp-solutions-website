// R2: Das Handy steht schräg im Ständer. Die Nahansicht schaut senkrecht auf das Display (entlang seiner Normale),
// statt wie früher von oben auf ein liegendes Handy. Normale zeigt zum Sitzplatz (three: +z); sonst umdrehen.
export function phoneViewpoint(center, normal, narrow) {
  const len = Math.hypot(...normal) || 1;
  const n = normal.map(v => v / len * (normal[2] < 0 ? -1 : 1));
  const dist = narrow ? .42 : .28;
  return center.map((v, i) => v + n[i] * dist);
}
