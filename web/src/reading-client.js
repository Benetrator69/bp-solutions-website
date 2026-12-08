// Abruf der Leseliste (Bücher und Artikel) vom eigenen Endpunkt (READING_ENDPOINT in site-config.js, site/api/public/leseliste/). Nur gleiche
// Herkunft; GET ohne Cookies und ohne Referrer, Zeitlimit 6 s. Jeder Fehler ergibt {ok:false, reason}; der Zettel zeigt dann
// „Die Leseliste folgt.“. Der Server setzt Cache-Control: max-age=60; der Browser darf seinen HTTP-Cache nutzen.
import {parseReadingResponse} from './reading-list.js';

export const READING_TIMEOUT_MS = 6000;

export function readingUrl(endpoint, base) {
  if (typeof endpoint !== 'string' || !endpoint) return null;
  try {
    const url = new URL(endpoint, base);
    return url.origin === new URL(base).origin && /^https?:$/.test(url.protocol) ? url.href : null;
  } catch { return null; }
}

export async function fetchReading({endpoint, base, fetchFn = globalThis.fetch, timeoutMs = READING_TIMEOUT_MS} = {}) {
  const url = readingUrl(endpoint, base);
  if (!url) return {ok: false, reason: 'herkunft'};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, {method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', headers: {Accept: 'application/json'}, signal: controller.signal});
    if (!response.ok) return {ok: false, reason: 'status'};
    if (!/json/i.test(response.headers?.get?.('content-type') ?? '')) return {ok: false, reason: 'format'};
    const parsed = parseReadingResponse(await response.json().catch(() => null));
    return parsed.ok ? parsed : {ok: false, reason: 'inhalt'};
  } catch (error) {
    return {ok: false, reason: error?.name === 'AbortError' ? 'zeit' : 'netz'};
  } finally {
    clearTimeout(timer);
  }
}
