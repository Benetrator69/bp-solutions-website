import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTip, parseTipsResponse, roundPercents, formatKickoff, visitorZone, zoneLabel, isStale, upcoming, tipRow, scarfView, loadingView,
  SCARF_TITLE, SCARF_FOOTER, EMPTY_TEXT, ERROR_TEXT, NO_LFC_TEXT} from './scarf-tip.js';

const entry = (patch = {}) => ({
  match: {home: 'Liverpool', away: 'Arsenal', kickoff: '2026-11-22T17:30:00+01:00', ...(patch.match ?? {})},
  probs: {home: 0.5213, draw: 0.2601, away: 0.2186, ...(patch.probs ?? {})},
  pick: '2:1', model: 'PL-Elo', generatedAt: '2026-11-19T06:00:00+01:00',
  ...Object.fromEntries(Object.entries(patch).filter(([k]) => k !== 'match' && k !== 'probs')),
});
const NOW = new Date('2026-11-21T12:00:00Z');
const response = (tips, extra = {}) => ({ok: true, tips, fetchedAt: '2026-11-19T15:00:00+00:00', stale: false, ...extra});

test('Eintrag: gültig, Prozente aus Anteilen mit Summe 100, Liverpool erkannt', () => {
  const t = parseTip(entry());
  assert.equal(t.home, 'Liverpool');
  assert.deepEqual(t.percents, {home: 52, draw: 26, away: 22});
  assert.equal(t.pick, '2:1');
  assert.equal(t.lfc, true);
  assert.equal(parseTip(entry({match: {home: 'Chelsea', away: 'Spurs'}})).lfc, false);
});

test('Eintrag: pick null ist erlaubt', () => {
  assert.equal(parseTip(entry({pick: null})).pick, null);
});

test('Eintrag: fehlerhafte werden abgewiesen (zweite Prüfung im Browser)', () => {
  for (const bad of [null, 'x', entry({match: {home: ''}}), entry({match: {kickoff: 'morgen'}}), entry({match: {kickoff: '2026-11-22T17:30:00'}}),
    entry({probs: {home: '0.5'}}), entry({probs: {home: 0.9}}), entry({probs: {home: -0.1}}), entry({pick: 'Sieg'}), entry({pick: 21}), entry({generatedAt: 'gestern'})]) {
    assert.equal(parseTip(bad), null, JSON.stringify(bad));
  }
});

test('Antwort des Vermittlers: ok mit Liste, fehlerhafte Einträge fallen weg; sonst Fehler', () => {
  const r = parseTipsResponse(response([entry(), {kaputt: true}, entry({pick: null})], {stale: true}));
  assert.equal(r.ok, true);
  assert.equal(r.tips.length, 2);
  assert.equal(r.stale, true);
  assert.equal(r.fetchedAt, Date.parse('2026-11-19T15:00:00+00:00'));
  assert.deepEqual(parseTipsResponse({ok: false, error: 'unavailable'}), {ok: false});
  assert.deepEqual(parseTipsResponse(null), {ok: false});
  assert.deepEqual(parseTipsResponse({ok: true, tips: 'x'}), {ok: false});
  assert.equal(parseTipsResponse(response([])).tips.length, 0);
});

test('Prozente: größte Reste, Summe genau 100', () => {
  assert.deepEqual(roundPercents({home: 1 / 3, draw: 1 / 3, away: 1 / 3}), {home: 34, draw: 33, away: 33});
  assert.deepEqual(roundPercents({home: 0.505, draw: 0.245, away: 0.25}), {home: 51, draw: 24, away: 25});
});

test('Anpfiff in der Zeitzone des Besuchers, Rückfall Wien, mit Kennzeichnung', () => {
  assert.equal(formatKickoff('2026-11-22T17:30:00+01:00', 'Europe/Vienna'), 'Sonntag, 22. November 2026, 17:30 Uhr');
  assert.equal(formatKickoff('2026-11-22T17:30:00+01:00', 'Europe/London'), 'Sonntag, 22. November 2026, 16:30 Uhr');
  assert.equal(formatKickoff('2027-01-02T13:00:00+01:00', 'Europe/Vienna'), 'Samstag, 2. Jänner 2027, 13:00 Uhr');
  assert.equal(visitorZone('Europe/London'), 'Europe/London');
  assert.equal(visitorZone('Mars/Olympus'), 'Europe/Vienna');
  assert.equal(visitorZone(undefined), 'Europe/Vienna');
  assert.equal(zoneLabel('Europe/Vienna'), 'Wiener Zeit');
  assert.equal(zoneLabel('Europe/London'), 'Ortszeit (Europe/London)');
});

test('veraltete Tipps: Spiel vorbei (3 h nach Anpfiff) oder Tipp älter als 14 Tage', () => {
  const t = parseTip(entry());
  assert.equal(isStale(t, NOW), false);
  assert.equal(isStale(t, new Date('2026-11-22T19:31:00Z')), true);
  assert.equal(isStale(parseTip(entry({generatedAt: '2026-10-01T00:00:00+02:00'})), NOW), true);
});

test('kommende Spiele: veraltete aussortiert, nach Anpfiff sortiert', () => {
  const tips = [entry({match: {home: 'Everton', away: 'Liverpool', kickoff: '2026-11-29T16:00:00+01:00'}}), entry(), entry({match: {home: 'Alt', away: 'Vorbei', kickoff: '2026-11-15T16:00:00+01:00'}})].map(parseTip);
  assert.deepEqual(upcoming(tips, NOW).map(t => t.home), ['Liverpool', 'Everton']);
});

test('Zeile je Spiel: Heim – Gast, Anpfiff, drei Prozente, Tipp oder „–“, Stand', () => {
  const row = tipRow(parseTip(entry({pick: null})), 'Europe/Vienna');
  assert.deepEqual(row.probs, [{label: 'Heim', value: 52}, {label: 'Remis', value: 26}, {label: 'Gast', value: 22}]);
  assert.equal(row.pick, '–');
  assert.equal(row.match, 'Liverpool – Arsenal');
  assert.equal(row.when, 'Sonntag, 22. November 2026, 17:30 Uhr');
  assert.equal(row.stand, '19. November 2026, 06:00 Uhr');
  assert.equal(row.whenShort, 'So 22.11. 17:30');
  assert.equal(tipRow(parseTip(entry()), 'Europe/Vienna').pick, '2:1');
});

test('Karte: nächstes Liverpool-Spiel groß, alle kommenden Spiele als Liste', () => {
  const v = scarfView(parseTipsResponse(response([entry({match: {home: 'Chelsea', away: 'Spurs', kickoff: '2026-11-21T14:00:00+01:00'}}), entry(), entry({match: {home: 'Everton', away: 'Liverpool', kickoff: '2026-11-29T16:00:00+01:00'}})])), NOW, 'Europe/Vienna');
  assert.equal(v.state, 'tip');
  assert.equal(v.title, SCARF_TITLE);
  assert.equal(v.next.match, 'Liverpool – Arsenal');
  assert.equal(v.zone, 'Wiener Zeit');
  assert.deepEqual(v.rows.map(r => r.match), ['Chelsea – Spurs', 'Liverpool – Arsenal', 'Everton – Liverpool']);
  assert.equal(v.staleNote, null);
  assert.equal(v.footer, SCARF_FOOTER);
  assert.equal(SCARF_FOOTER, 'Modellschätzung aus meinen PL-Elo-Predictions · keine Wettempfehlung');
});

test('Karte: ohne Liverpool-Spiel Hinweis, Liste bleibt', () => {
  const v = scarfView(parseTipsResponse(response([entry({match: {home: 'Chelsea', away: 'Spurs'}})])), NOW, 'Europe/Vienna');
  assert.equal(v.state, 'tip');
  assert.equal(v.next, null);
  assert.equal(v.nextText, NO_LFC_TEXT);
  assert.equal(v.rows.length, 1);
});

test('Karte: leer, Fehler, stale, Laden', () => {
  assert.deepEqual(scarfView(parseTipsResponse(response([])), NOW, 'Europe/Vienna'), {state: 'empty', title: SCARF_TITLE, text: EMPTY_TEXT, footer: SCARF_FOOTER});
  assert.deepEqual(scarfView(parseTipsResponse(response([entry({match: {kickoff: '2026-11-01T16:00:00+01:00'}})])), NOW, 'Europe/Vienna').state, 'empty', 'nur Vergangenes zählt als leer');
  assert.deepEqual(scarfView({ok: false}, NOW, 'Europe/Vienna'), {state: 'error', title: SCARF_TITLE, text: ERROR_TEXT});
  assert.equal(EMPTY_TEXT, 'Gerade steht kein Tipp an.');
  assert.equal(ERROR_TEXT, 'Der Tipp ist gerade nicht abrufbar.');
  const stale = scarfView(parseTipsResponse(response([entry()], {stale: true})), NOW, 'Europe/Vienna');
  assert.equal(stale.staleNote, 'Daten vom 19. November 2026, 16:00 Uhr');
  assert.equal(loadingView().state, 'loading');
});
