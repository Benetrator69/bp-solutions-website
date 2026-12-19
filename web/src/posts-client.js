// Tab „Beiträge“ am rechten Monitor: veröffentlichte Blog-Einträge vom eigenen Endpunkt (POSTS_ENDPOINT, site/api/public/posts/).
// Abruf wie die Leseliste (gleiche Herkunft, ohne Cookies und Referrer, Zeitlimit). Reihenfolge wie vom Server (neueste zuerst).
import {readingUrl as sameOriginUrl, READING_TIMEOUT_MS} from './reading-client.js';

const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const germanDay = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? ''); return m && MONTHS[m[2] - 1] ? `${+m[3]}. ${MONTHS[m[2] - 1]} ${m[1]}` : ''; };
const text = v => (typeof v === 'string' ? v.trim() : '');
const webUrl = (v, base) => { try { const u = new URL(text(v), base); return text(v) && /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };

export function parsePosts(data, base) {
  if (data?.ok !== true || !Array.isArray(data.posts)) return {ok: false, reason: 'inhalt'};
  const items = [];
  for (const p of data.posts) {
    const title = text(p?.title), url = webUrl(p?.url, base);
    if (title && url) items.push({title, url, date: germanDay(p.published_on), preview: text(p.preview), source: text(p.source)});
  }
  return {ok: true, items};
}

export async function fetchPosts({endpoint, base, fetchFn = globalThis.fetch, timeoutMs = READING_TIMEOUT_MS, signal} = {}) {
  const url = sameOriginUrl(endpoint, base);
  if (!url) return {ok: false, reason: 'herkunft'};
  const limit = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchFn(url, {method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', headers: {Accept: 'application/json'},
      signal: signal ? AbortSignal.any([signal, limit]) : limit});
    if (!response.ok) return {ok: false, reason: 'status'};
    if (!/json/i.test(response.headers?.get?.('content-type') ?? '')) return {ok: false, reason: 'format'};
    return parsePosts(await response.json(), base);
  } catch { return {ok: false, reason: 'netz'}; }
}

// „How I made this“ steht vorn und ist ausgewählt (hervorgehoben); alle anderen behalten ihre Reihenfolge.
const FEATURED = /^how i made this/i;
export const featureFirst = items => [...items.filter(i => FEATURED.test(i.title)).map(i => ({...i, selected: true})), ...items.filter(i => !FEATURED.test(i.title))];
