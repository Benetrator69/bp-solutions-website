// NUR ENTWICKLUNG (?tipp=demo im DEV-Bau): klar gekennzeichnete Beispielwerte im Format des Vermittlers, zum Ansehen
// der Karte ohne Server. Wird im Produktionsbau nicht geladen (dynamischer Import hinter import.meta.env.DEV).
export const DEMO_NOTE = 'Beispielwerte (Entwicklung), kein echter Tipp';
export function demoResponse(now = new Date()) {
  const at = (days, hour) => { const d = new Date(now.getTime() + days * 86400e3); d.setUTCHours(hour, 0, 0, 0); return d.toISOString(); };
  const gen = now.toISOString();
  return {ok: true, fetchedAt: gen, stale: false, tips: [
    {match: {home: 'Liverpool', away: 'Beispiel FC', kickoff: at(3, 15)}, probs: {home: 0.5, draw: 0.27, away: 0.23}, pick: '2:1', model: 'Beispiel', generatedAt: gen},
    {match: {home: 'Muster United', away: 'Liverpool', kickoff: at(10, 17)}, probs: {home: 0.31, draw: 0.28, away: 0.41}, pick: null, model: 'Beispiel', generatedAt: gen},
  ]};
}
