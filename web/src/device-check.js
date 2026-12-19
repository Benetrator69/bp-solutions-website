// W8: Soll die schlichte Version zuerst angeboten werden? Entscheidung über Netz, Speicher, Kerne und Grafik.
// Alle Schwellen sind ANNAHMEN, bis an echten Geräten gemessen ist (siehe Bericht W8).
import {offerSimpleVersion} from './ui-logic.js';

export const THRESHOLDS = {deviceMemory: 2, cores: 2, textureSize: 4096};
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|microsoft basic render|basic render driver/i;
export const isSoftwareRenderer = text => SOFTWARE.test(String(text ?? ''));
export const schwachParam = (search = '') => { const v = new URLSearchParams(search).get('schwach'); return v === 'ja' || v === 'nein' ? v : null; };

// signals: {connection, deviceMemory, hardwareConcurrency, gl: {renderer, maxTextureSize}}; param: 'ja' | 'nein' | null
export function decideDevice({connection, deviceMemory, hardwareConcurrency, gl} = {}, param = null) {
  if (param === 'nein') return {offer: false, reasons: []};
  if (param === 'ja') return {offer: true, reasons: ['gewählt']};
  const reasons = [];
  if (connection?.saveData === true) reasons.push('saveData');
  if (offerSimpleVersion(connection) && connection?.saveData !== true) reasons.push('langsam');
  if (typeof deviceMemory === 'number' && deviceMemory <= THRESHOLDS.deviceMemory) reasons.push('speicher');
  if (typeof hardwareConcurrency === 'number' && hardwareConcurrency <= THRESHOLDS.cores) reasons.push('kerne');
  if (gl && isSoftwareRenderer(gl.renderer)) reasons.push('software');
  if (gl && gl.maxTextureSize > 0 && gl.maxTextureSize < THRESHOLDS.textureSize) reasons.push('textur');
  return {offer: reasons.length > 0, reasons};
}

// Grafikwerte über einen kurzen Probe-Kontext (wird sofort wieder freigegeben).
export function probeGl(doc = document) {
  try {
    const canvas = doc.createElement('canvas'), gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const result = {renderer: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)), maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE)};
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return result;
  } catch { return null; }
}
export const collectSignals = (nav = navigator, doc = document) => ({connection: nav.connection, deviceMemory: nav.deviceMemory, hardwareConcurrency: nav.hardwareConcurrency, gl: probeGl(doc)});

const WHY = {
  saveData: 'Der Datensparmodus ist eingeschaltet.',
  langsam: 'Die Verbindung ist langsam.',
  speicher: 'Dieses Gerät hat wenig Arbeitsspeicher.',
  kerne: 'Dieses Gerät hat wenig Rechenleistung.',
  software: 'Die Grafik läuft ohne Beschleunigung.',
  textur: 'Die Grafik dieses Geräts ist schwach.',
  handy: 'Der Raum ist für den Laptop gemacht und am Handy langsamer.',
};
export const offerText = reasons => `${[...new Set(reasons.map(r => WHY[r]).filter(Boolean))].join(' ')} Die schlichte Version lädt schneller und kommt mit weniger Leistung aus. Der 3D-Raum ist mehrere Megabyte groß.`.trim();

// Handy: nicht mehr umleiten, sondern die Auswahlkarte zeigen (Wunsch vom 19.12.2026: „am Laptop besser“, aber ansehbar).
export const withPhoneHint = (decision, phone) => phone ? {offer: true, reasons: ['handy', ...decision.reasons]} : decision;
// Handy = grobe Zeigereingabe (Finger) und kürzere Bildschirmseite unter 600 CSS-Pixel. Tablets (iPad ab 768) und
// PCs (auch in kleinen Fenstern) laden den Raum. Wunsch des Nutzers (24.11.2026): am Handy direkt zur schlichten Version.
export const PHONE_MAX_SHORT_SIDE = 600;
export const isPhone = ({coarse, screenW, screenH} = {}) => !!coarse && Math.min(screenW, screenH) < PHONE_MAX_SHORT_SIDE;
export const phoneRedirect = (signals, search = '') => schwachParam(search) !== 'nein' && isPhone(signals);
export const phoneSignals = (win = globalThis) => ({coarse: !!win.matchMedia?.('(pointer: coarse)').matches, screenW: win.screen?.width ?? Infinity, screenH: win.screen?.height ?? Infinity});
