// W9/W11 Egg: LFC-Schal. Tipps aus den PL-Elo-Predictions des Nutzers, abgeholt über den eigenen Vermittler
// (server/tips, Endpunkt api/public/tips/). Reine Logik: Antwort prüfen (zweite Prüfung nach dem Server) und in
// Anzeigetext abbilden. Nichts wird ergänzt oder geschätzt.
//
// Antwort des Vermittlers:
/** @typedef {{match:{home:string, away:string, kickoff:string}, probs:{home:number, draw:number, away:number}, pick:(string|null), model?:(string|null), generatedAt:string}} TipEntry */
/** @typedef {{ok:true, tips:TipEntry[], fetchedAt:string, stale:boolean} | {ok:false, error?:string}} TipsResponse */
/** @typedef {{home:string, away:string, kickoff:number, kickoffRaw:string, generatedAt:number, pick:(string|null), percents:{home:number, draw:number, away:number}, lfc:boolean}} Tip */
/** @typedef {{ok:true, tips:Tip[], fetchedAt:number, stale:boolean} | {ok:false}} TipsResult */

export const SCARF_TITLE = 'Mein Tipp fürs nächste Spiel';
export const SCARF_FOOTER = 'Modellschätzung aus meinen PL-Elo-Predictions · keine Wettempfehlung';
export const EMPTY_TEXT = 'Gerade steht kein Tipp an.';
export const ERROR_TEXT = 'Der Tipp ist gerade nicht abrufbar.';
export const LOADING_TEXT = 'Tipp wird geladen …';
export const NO_LFC_TEXT = 'Gerade steht kein Liverpool-Spiel an.';
export const STALE_AFTER_KICKOFF_MS = 3 * 3600e3;     // danach ist das Spiel vorbei
export const STALE_AFTER_GENERATED_MS = 14 * 86400e3; // ältere Tipps gelten als liegen geblieben
export const HOME_ZONE = 'Europe/Vienna';
const LFC = /liverpool/i;
const SIDES = ['home', 'draw', 'away'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

const team = v => (typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= 60 && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim() : null);
const time = v => { if (typeof v !== 'string' || !ISO.test(v)) return null; const t = Date.parse(v); return Number.isFinite(t) ? t : null; };

// Größte Reste: gerundete Prozente ergeben zusammen genau 100 (bei Gleichstand gewinnt die frühere Seite).
export function roundPercents(probs) {
  const total = SIDES.reduce((s, k) => s + probs[k], 0);
  const raw = SIDES.map(k => probs[k] / total * 100), floor = raw.map(Math.floor);
  let rest = 100 - floor.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - floor[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (rest <= 0) break; floor[i]++; rest--; }
  return Object.fromEntries(SIDES.map((k, i) => [k, floor[i]]));
}

/** @returns {Tip|null} */
export function parseTip(data) {
  if (!data || typeof data !== 'object') return null;
  const home = team(data.match?.home), away = team(data.match?.away), kickoff = time(data.match?.kickoff), generatedAt = time(data.generatedAt);
  if (!home || !away || kickoff === null || generatedAt === null) return null;
  const p = data.probs;
  if (!p || !SIDES.every(k => typeof p[k] === 'number' && Number.isFinite(p[k]) && p[k] >= 0 && p[k] <= 1)) return null;
  if (Math.abs(SIDES.reduce((s, k) => s + p[k], 0) - 1) > 0.02) return null;
  const pick = data.pick ?? null;
  if (pick !== null && (typeof pick !== 'string' || !/^\d{1,2}:\d{1,2}$/.test(pick))) return null;
  return {home, away, kickoff, kickoffRaw: data.match.kickoff, generatedAt, pick, percents: roundPercents(p), lfc: LFC.test(home) || LFC.test(away)};
}

/** @param {TipsResponse} data @returns {TipsResult} */
export function parseTipsResponse(data) {
  if (!data || data.ok !== true || !Array.isArray(data.tips)) return {ok: false};
  const fetchedAt = time(data.fetchedAt);
  return {ok: true, tips: data.tips.map(parseTip).filter(Boolean), fetchedAt: fetchedAt ?? NaN, stale: data.stale === true};
}

// Zeitzone des Besuchers, falls der Browser sie nennt und Intl sie kennt; sonst Wien.
export function visitorZone(zone) {
  if (typeof zone !== 'string' || !zone) return HOME_ZONE;
  try { new Intl.DateTimeFormat('en-US', {timeZone: zone}); return zone; } catch { return HOME_ZONE; }
}
export const zoneLabel = zone => (zone === HOME_ZONE ? 'Wiener Zeit' : `Ortszeit (${zone})`);

const WEEKDAYS = {Mon: 'Montag', Tue: 'Dienstag', Wed: 'Mittwoch', Thu: 'Donnerstag', Fri: 'Freitag', Sat: 'Samstag', Sun: 'Sonntag'};
const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
function parts(value, zone) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: zone, weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(new Date(value)).map(p => [p.type, p.value]));
}
// de-AT; Bausteine über Intl (Zeitzone), Wörter selbst, damit das Ergebnis nicht von der ICU-Version abhängt.
export function formatKickoff(value, zone = HOME_ZONE) {
  const p = parts(value, zone);
  return `${WEEKDAYS[p.weekday]}, ${Number(p.day)}. ${MONTHS[Number(p.month) - 1]} ${p.year}, ${p.hour}:${p.minute} Uhr`;
}
const SHORT_DAYS = {Mon: 'Mo', Tue: 'Di', Wed: 'Mi', Thu: 'Do', Fri: 'Fr', Sat: 'Sa', Sun: 'So'};
export function formatShort(value, zone = HOME_ZONE) {
  const p = parts(value, zone);
  return `${SHORT_DAYS[p.weekday]} ${Number(p.day)}.${Number(p.month)}. ${p.hour}:${p.minute}`;
}
export function formatDate(value, zone = HOME_ZONE) {
  const p = parts(value, zone);
  return `${Number(p.day)}. ${MONTHS[Number(p.month) - 1]} ${p.year}, ${p.hour}:${p.minute} Uhr`;
}

export function isStale(tip, now = new Date()) {
  const t = now.getTime();
  return t > tip.kickoff + STALE_AFTER_KICKOFF_MS || t - tip.generatedAt > STALE_AFTER_GENERATED_MS;
}
export const upcoming = (tips, now = new Date()) => tips.filter(t => !isStale(t, now)).sort((a, b) => a.kickoff - b.kickoff);

export function tipRow(tip, zone = HOME_ZONE) {
  return {
    match: `${tip.home} – ${tip.away}`, home: tip.home, away: tip.away, lfc: tip.lfc,
    when: formatKickoff(tip.kickoff, zone), whenShort: formatShort(tip.kickoff, zone),
    probs: [{label: 'Heim', value: tip.percents.home}, {label: 'Remis', value: tip.percents.draw}, {label: 'Gast', value: tip.percents.away}],
    pick: tip.pick ?? '–',
    stand: formatDate(tip.generatedAt, zone),
  };
}

export const loadingView = () => ({state: 'loading', title: SCARF_TITLE, text: LOADING_TEXT});

/** @param {TipsResult} result */
export function scarfView(result, now = new Date(), zone = HOME_ZONE) {
  if (!result?.ok) return {state: 'error', title: SCARF_TITLE, text: ERROR_TEXT};
  const list = upcoming(result.tips, now);
  if (!list.length) return {state: 'empty', title: SCARF_TITLE, text: EMPTY_TEXT, footer: SCARF_FOOTER};
  const next = list.find(t => t.lfc);
  return {
    state: 'tip', title: SCARF_TITLE, zone: zoneLabel(zone),
    next: next ? tipRow(next, zone) : null, nextText: next ? null : NO_LFC_TEXT,
    rows: list.map(t => tipRow(t, zone)),
    staleNote: result.stale && Number.isFinite(result.fetchedAt) ? `Daten vom ${formatDate(result.fetchedAt, zone)}` : null,
    footer: SCARF_FOOTER,
  };
}
