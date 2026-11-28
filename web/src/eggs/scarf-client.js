// W9/W11 Egg LFC-Schal: Abruf der Tipps über den eigenen Vermittler (server/tips, LFC_TIP_ENDPOINT in site-config.js).
// Der Browser kennt weder die Adresse der Tipps-API noch ihren Schlüssel; das erledigt der Server.
// Nur gleiche Herkunft oder ausdrücklich erlaubte Herkunft (LFC_TIP_ORIGINS, dann nur https); GET ohne Cookies,
// Zeitlimit 6 s. Jeder Fehler ergibt {ok:false}; die Karte zeigt dann „Der Tipp ist gerade nicht abrufbar.“.
import {parseTipsResponse} from './scarf-tip.js';

export const TIP_TIMEOUT_MS = 6000;

export function tipUrl(endpoint, base, origins = []) {
  if (typeof endpoint !== 'string' || !endpoint) return null;
  let url, own;
  try { url = new URL(endpoint, base); own = new URL(base); } catch { return null; }
  if (url.origin === own.origin && /^https?:$/.test(url.protocol)) return url.href;
  return url.protocol === 'https:' && origins.includes(url.origin) ? url.href : null;
}

/** @returns {Promise<import('./scarf-tip.js').TipsResult & {reason?:string}>} */
export async function fetchTips({endpoint, base, origins = [], fetchFn = globalThis.fetch, timeoutMs = TIP_TIMEOUT_MS} = {}) {
  if (!endpoint) return {ok: false, reason: 'kein-endpunkt'};
  const url = tipUrl(endpoint, base, origins);
  if (!url) return {ok: false, reason: 'herkunft'};
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Der Vermittler setzt Cache-Control: max-age=300; der Browser darf seinen HTTP-Cache nutzen.
    const response = await fetchFn(url, {method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', headers: {Accept: 'application/json'}, signal: controller.signal});
    if (!/json/i.test(response.headers?.get?.('content-type') ?? '')) return {ok: false, reason: 'format'};
    const data = await response.json().catch(() => null);
    if (!response.ok) return {ok: false, reason: 'status'};
    const parsed = parseTipsResponse(data);
    return parsed.ok ? parsed : {ok: false, reason: 'inhalt'};
  } catch (error) {
    return {ok: false, reason: error?.name === 'AbortError' ? 'zeit' : 'netz'};
  } finally {
    clearTimeout(timer);
  }
}
