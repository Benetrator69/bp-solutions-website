import {SIMPLE_VERSION_URL, IMPRESSUM_URL, DATENSCHUTZ_URL, SITE_TITLE, SITE_DESCRIPTION} from './src/site-config.js';

// Setzt die konfigurierbaren Ziele (src/site-config.js) in index.html ein, damit die Links auch ohne JavaScript stimmen.
const values = {SIMPLE_VERSION_URL, IMPRESSUM_URL, DATENSCHUTZ_URL, SITE_TITLE, SITE_DESCRIPTION};
// W11: Nur im Entwicklungsserver und nur, wenn TIPS_PROXY gesetzt ist (z. B. http://127.0.0.1:8099): /api/public/tips/
// an den lokal gestarteten Tipps-Vermittler weiterreichen (Ende-zu-Ende-Test, server/tips/README.md). Nur 127.0.0.1.
const tipsProxy = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.TIPS_PROXY ?? '') ? process.env.TIPS_PROXY : null;
// Leseliste: Nur im Entwicklungsserver und nur, wenn READING_PROXY gesetzt ist (z. B. http://127.0.0.1:8090, der lokale PHP-Server der
// schlichten Version): /api/public/leseliste/ dorthin weiterreichen (site/lokal/leseliste_raum_pruefen.mjs). Nur 127.0.0.1.
const readingProxy = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.READING_PROXY ?? '') ? process.env.READING_PROXY : null;
const proxy = {
  ...(tipsProxy ? {'/api/public/tips': {target: tipsProxy, changeOrigin: false}} : {}),
  ...(readingProxy ? {'/api/public/leseliste': {target: readingProxy, changeOrigin: false}} : {}),
};
export default {
  ...(Object.keys(proxy).length ? {server: {proxy}} : {}),
  plugins: [{
    // Nur Entwicklungsserver: lokale App-Demos unter /demos/<app>/ liefern ihre eigene
    // index.html statt der Raum-Startseite. Apache macht das auf dem Server von selbst.
    name: 'demo-dir-index',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (/^\/demos\/[a-z]+\/(\?.*)?$/.test(req.url)) req.url = req.url.replace(/\/(\?.*)?$/, '/index.html$1');
        next();
      });
    },
  }, {
    name: 'site-config-html',
    transformIndexHtml: html => html.replace(/\{\{(\w+)\}\}/g, (match, key) => values[key] ?? match),
  }],
};
