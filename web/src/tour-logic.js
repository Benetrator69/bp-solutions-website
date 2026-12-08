// D: Kurz aufleuchten. Monitore gemeinsam, dann Lebenslauf, Notizbuch, Handy, Tür; Eggs nie.
export const TOUR = {slotMs: 600, maxMs: 3500, reducedMs: 3000};
export const TOUR_SLOTS = [['chat', 'projects'], ['cv'], ['contact'], ['apps'], ['simple']];
export function tourSchedule({visible, reduced}) {
  const slots = TOUR_SLOTS.map(ids => ids.filter(visible)).filter(ids => ids.length);
  if (reduced) return slots.length ? [{ids: slots.flat(), start: 0, end: TOUR.reducedMs}] : [];
  return slots.map((ids, i) => ({ids, start: i * TOUR.slotMs, end: (i + 1) * TOUR.slotMs}));
}
