import test from 'node:test';
import assert from 'node:assert/strict';
import {kulisseFor, kulisseFiles, birkeFiles, KULISSE_VERSION, KULISSE_SEASONS} from './regel.js';

test('Kulisse gilt in den freigegebenen Jahreszeiten auf Geräten, die nicht klein oder schwach sind', () => {
  for (const season of ['winter', ...KULISSE_SEASONS]) {
    assert.equal(kulisseFor({season, small: false, search: ''}), true, season);
    assert.equal(kulisseFor({season, small: true, search: ''}), false, season);
  }
  assert.equal(kulisseFor({season: 'monsun', small: false, search: ''}), false);
});

test('Prüfschalter: ?kulisse=aus erzwingt die gemalte Aussicht, ?kulisse=an die Kulisse nur, wo es Bilder gibt', () => {
  assert.equal(kulisseFor({season: 'winter', small: false, search: '?kulisse=aus'}), false);
  assert.equal(kulisseFor({season: 'winter', small: true, search: '?jahreszeit=winter&kulisse=an'}), true);
  assert.equal(kulisseFor({season: 'monsun', small: false, search: '?kulisse=an'}), false);
  assert.equal(kulisseFor({season: 'winter', small: false, search: '?kulisse=3d'}), true);   // alter Probe-Schalter: keine Wirkung
});

test('Dateien der Kulisse je Jahreszeit und Fenster und der Birke, mit Versionskennung', () => {
  for (const side of ['links', 'rechts']) {
    const files = kulisseFiles('winter', side, '/raum/');
    assert.deepEqual(Object.keys(files).sort(), ['nah', 'platte', 'stuecke']);
    for (const url of Object.values(files)) {
      assert.ok(url.startsWith(`/raum/aussicht/kulisse/winter_${side}_`), url);
      assert.ok(url.endsWith(`?v=${KULISSE_VERSION}`), url);
    }
  }
  const b = birkeFiles('winter', '/');
  assert.deepEqual(Object.values(b), ['_aeste.webp', '_rinde.webp', '.json'].map(e => `/aussicht/kulisse/winter_birke${e}?v=${KULISSE_VERSION}`));
});
