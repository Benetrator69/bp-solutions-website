import {tourSchedule} from './tour-logic.js';

// D: Aufleuchten im Raum. Aufhellung über interactives.pulse (wie Darüberfahren), Schilder als klickbare, für Bildleser
// ausgeblendete Elemente (die Liste „Dinge im Raum“ gibt es schon). Eingabe des Besuchers bricht ab. Nichts wird gespeichert.
export function createTour({interactives, blocked = () => false, reduce = matchMedia('(prefers-reduced-motion: reduce)')}) {
  const byId = new Map(interactives.present.map(e => [e.id, e]));
  let timers = [], labels = [];
  const inView = id => { const p = interactives.screenPoint(id); return p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight && !p.behind; };
  function label(id) {
    const el = document.createElement('div');
    el.className = 'tour-label'; el.textContent = byId.get(id).label; el.setAttribute('aria-hidden', 'true');
    const p = interactives.screenPoint(id); el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-140%)`;
    el.addEventListener('click', e => { e.stopPropagation(); stop(); interactives.run(id); });
    document.body.append(el); labels.push(el); return el;
  }
  function stop() { timers.forEach(clearTimeout); timers = []; labels.forEach(l => l.remove()); labels = []; }
  // delay: verzögerter Start (nach dem Ladeschirm); eine Eingabe davor bricht ihn über stop() ab. Bei offener Nahansicht nichts.
  function start(delay = 0) {
    stop();
    if (delay) { timers.push(setTimeout(() => start(), delay)); return; }
    if (blocked()) return;
    const plan = tourSchedule({visible: id => byId.has(id) && inView(id), reduced: reduce.matches});
    for (const slot of plan) timers.push(setTimeout(() => {
      for (const id of slot.ids) { if (!reduce.matches) interactives.pulse(id, slot.end - slot.start); const el = label(id); timers.push(setTimeout(() => el.remove(), slot.end - slot.start)); }
    }, slot.start));
  }
  for (const type of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(type, e => { if (!e.target?.classList?.contains('tour-label')) stop(); }, true);
  return {start, stop};
}
