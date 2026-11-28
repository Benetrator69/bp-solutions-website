// Egg 7: Anschluss von Diskomodus und Musik an die Seite: Farbtönung als Überzug (mix-blend-mode), Bedienfeld „Musik aus“, Esc,
// Seite verlassen. Der Überzug ist die einzige Veränderung am Raum; ausgeschaltet kehrt er exakt in den Ausgangszustand zurück.
import {createDisco, DISCO_LIMITS} from './disco.js';
import {createMusicPlayer} from './music-engine.js';

export function createDiscoView({doc = document, isDialogOpen = () => false, reduced = () => false} = {}) {
  const tint = doc.querySelector('#disco-tint'), panel = doc.querySelector('#music-panel');
  const off = panel.querySelector('[data-music=off]'), down = panel.querySelector('[data-music=down]'), up = panel.querySelector('[data-music=up]'), level = panel.querySelector('.music-level');
  const adapter = {
    snapshot: () => ({hidden: tint.hidden, background: tint.style.background, opacity: tint.style.opacity}),
    apply(color, opacity) { tint.hidden = false; tint.style.background = color; tint.style.opacity = String(opacity); },
    restore(s) { tint.hidden = s.hidden; tint.style.background = s.background; tint.style.opacity = s.opacity; },
  };
  const player = createMusicPlayer();
  let disco = null, raf = 0;
  const showLevel = () => { level.textContent = `Lautstärke ${Math.round(player.volume / 0.3 * 100)} %`; };

  function frame() { raf = 0; if (!disco?.running) return; disco.update(player.time()); raf = requestAnimationFrame(frame); }
  function start() {
    if (player.running) return;
    if (!player.start()) return;
    disco = createDisco({adapter, reduced: reduced()}); disco.start();
    panel.hidden = false; showLevel();
    if (!reduced()) raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!player.running) return;
    player.stop(); disco?.stop(); disco = null; cancelAnimationFrame(raf); raf = 0; panel.hidden = true;
  }
  off.addEventListener('click', () => { stop(); });
  down.addEventListener('click', () => { player.changeVolume(-1); showLevel(); });
  up.addEventListener('click', () => { player.changeVolume(1); showLevel(); });
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && player.running && !isDialogOpen() && doc.querySelector('#egg-card').hidden) stop(); });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); });
  addEventListener('pagehide', stop);
  return {toggle() { player.running ? stop() : start(); }, start, stop, get running() { return player.running; }, player, get limits() { return DISCO_LIMITS; }};
}
