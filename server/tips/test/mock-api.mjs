// Nachbildung der Tipps-API der PL-Elo-App für lokale Ende-zu-Ende-Tests (W11). Nur 127.0.0.1:8098.
// Prüft den Bearer-Kopf gegen den erfundenen Testschlüssel aus test-key.txt und liefert Beispieldaten.
// Steuerung: POST /__mode?m=ok|picknull|empty|401|400|500|slow|badjson, GET /__hits (Zahl der Abrufe von /api/v1/tips).
import http from 'node:http';
import fs from 'node:fs';

const KEY = fs.readFileSync(new URL('./test-key.txt', import.meta.url), 'utf8').trim();
let mode = 'ok', hits = 0;

// Wiener Zeit mit Offset, relativ zu jetzt (die Tipps sollen immer „kommend“ sein).
function vienna(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset'}).formatToParts(date).map(x => [x.type, x.value]));
  const off = (p.timeZoneName.replace('GMT', '') || '+00:00');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${off}`;
}
function day(n, h) { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); d.setUTCHours(h, 0, 0, 0); return vienna(d); }
function fixture() {
  const gen = vienna(new Date(Date.now() - 2 * 3600e3));
  return {api_version: 'v1', tips: [
    {match: {home: 'Liverpool', away: 'Arsenal', kickoff: day(2, 16)}, probs: {home: 0.5213, draw: 0.2601, away: 0.2186}, pick: '2:1', model: 'PL-Elo', generatedAt: gen},
    {match: {home: 'Chelsea', away: 'Tottenham Hotspur', kickoff: day(2, 13)}, probs: {home: 0.4402, draw: 0.2788, away: 0.281}, pick: null, model: 'PL-Elo', generatedAt: gen},
    {match: {home: 'Everton', away: 'Liverpool', kickoff: day(9, 15)}, probs: {home: 0.2311, draw: 0.2654, away: 0.5035}, pick: '1:2', model: 'PL-Elo', generatedAt: gen},
    {match: {home: 'Manchester City', away: 'Newcastle United', kickoff: day(3, 18)}, probs: {home: 0.6012, draw: 0.2205, away: 0.1783}, pick: '2:0', model: 'PL-Elo', generatedAt: gen},
    {match: {home: 'Brighton & Hove Albion', away: 'Aston Villa', kickoff: day(4, 14)}, probs: {home: 0.3721, draw: 0.2934, away: 0.3345}, pick: '1:1', model: 'PL-Elo', generatedAt: gen},
    {match: {home: 'Fehlerhaft FC', away: 'Ohne Prognose'}, probs: {home: 'x'}, pick: 'Sieg', generatedAt: 'gestern'},
  ]};
}
const send = (res, status, body, type = 'application/json') => { res.writeHead(status, {'Content-Type': type}); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__mode' && req.method === 'POST') { mode = url.searchParams.get('m') ?? 'ok'; return send(res, 200, {mode}); }
  if (url.pathname === '/__hits') return send(res, 200, {hits});
  if (url.pathname !== '/api/v1/tips' || req.method !== 'GET') return send(res, 404, {api_version: 'v1', error: 'not_found'});
  hits++;
  const limit = Number(url.searchParams.get('limit') ?? 50);
  if (!Number.isInteger(limit) || limit < 1 || limit > 300) return send(res, 400, {api_version: 'v1', error: 'invalid_request'});
  if (req.headers.authorization !== `Bearer ${KEY}` || mode === '401') return send(res, 401, {api_version: 'v1', error: 'unauthorized'});
  if (mode === '400') return send(res, 400, {api_version: 'v1', error: 'invalid_request'});
  if (mode === '500') return send(res, 500, {api_version: 'v1', error: 'internal_error', detail: 'GEHEIMER STACKTRACE'});
  if (mode === 'badjson') return send(res, 200, '{"api_version":"v1","tips":[');
  if (mode === 'empty') return send(res, 200, {api_version: 'v1', tips: []});
  const data = fixture(); data.tips = data.tips.slice(0, limit);
  if (mode === 'picknull') data.tips[0].pick = null;
  if (mode === 'slow') return setTimeout(() => send(res, 200, data), 8000);
  return send(res, 200, data);
}).listen(8098, '127.0.0.1', () => console.log('Mock-Tipps-API auf http://127.0.0.1:8098'));
