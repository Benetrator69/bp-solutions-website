// Egg 6: Lichterkette. Klick wechselt die Farbe reihum; Stufe 0 ist der ursprüngliche Zustand (warmweiß).
export const MODES = [
  {id: 'warm', name: 'warmweiß', color: '#FFE2B0'},
  {id: 'amber', name: 'bernstein', color: '#FFB347'},
  {id: 'teal', name: 'türkis', color: '#3FD9D0'},
  {id: 'magenta', name: 'magenta', color: '#E64AA8'},
  {id: 'mixed', name: 'bunt', color: null},
];
const MIXED = ['#FFB347', '#3FD9D0', '#E64AA8', '#9A80E0', '#FFE2B0'];
export const nextMode = i => (i + 1) % MODES.length;
export const modeName = i => MODES[i].name;
export const bulbColor = (id, index) => (id === 'mixed' ? MIXED[(index * 2) % MIXED.length] : MODES.find(m => m.id === id).color);
