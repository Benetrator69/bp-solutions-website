// Kleiner Helfer für das Chrome-DevTools-Protokoll (Chrome headless mit --remote-debugging-port), ohne Zusatzpakete.
export const CDP = process.env.CDP || 'http://127.0.0.1:9346';
export const warte = ms => new Promise(r => setTimeout(r, ms));

export async function verbinde() {
  const ziel = await (await fetch(`${CDP}/json/new?about:blank`, {method: 'PUT'})).json();
  const ws = new WebSocket(ziel.webSocketDebuggerUrl);
  await new Promise((ok, fehl) => { ws.onopen = ok; ws.onerror = fehl; });
  let nr = 0; const offen = new Map(); const hoerer = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && offen.has(m.id)) { const {ok, fehl} = offen.get(m.id); offen.delete(m.id); m.error ? fehl(new Error(m.error.message)) : ok(m.result); }
    else if (m.method) hoerer.forEach(h => h(m));
  };
  const senden = (method, params = {}) => new Promise((ok, fehl) => { const id = ++nr; offen.set(id, {ok, fehl}); ws.send(JSON.stringify({id, method, params})); });
  return {senden, hoerer, schliessen: async () => { ws.close(); await fetch(`${CDP}/json/close/${ziel.id}`); }};
}

export async function auswerten(s, ausdruck) {
  const r = await s.senden('Runtime.evaluate', {expression: ausdruck, returnByValue: true, awaitPromise: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result.value;
}

export async function lade(s, url, {w, h, mobil = false, dpr = 1}, pause = 400) {
  await s.senden('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: dpr, mobile: mobil});
  const geladen = new Promise(ok => { const f = m => { if (m.method === 'Page.loadEventFired') ok(); }; s.hoerer.push(f); });
  await s.senden('Page.navigate', {url});
  await geladen;
  await auswerten(s, 'document.fonts.ready.then(() => true)');
  await warte(pause);
}

export async function taste(s, key, code, keyCode, modifiers = 0) {
  const text = key === 'Enter' ? '\r' : (key.length === 1 ? key : undefined);
  await s.senden('Input.dispatchKeyEvent', {type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, text, modifiers});
  await s.senden('Input.dispatchKeyEvent', {type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, modifiers});
}

export async function bildDaten(s, {format = 'jpeg', quality = 88, ganzeSeite = true} = {}) {
  const r = await s.senden('Page.captureScreenshot', {format, quality: format === 'png' ? undefined : quality, captureBeyondViewport: ganzeSeite});
  return Buffer.from(r.data, 'base64');
}
