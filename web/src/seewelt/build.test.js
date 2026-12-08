import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {KULISSE_SEASONS} from './regel.js';

// A3: Ein Produktions-Build enthält die Kulisse samt Birke, aber weder Probe-Bilder (aussicht/probe3d/) noch die Entwickler-Seite.
test('Build: aussicht/kulisse/ drin, probe3d und seewelt.html draußen', () => {
  const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kulisse-build-'));
  try {
    const r = spawnSync(process.execPath, [path.join(web, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], {cwd: web, encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    for (const season of KULISSE_SEASONS) {
      for (const side of ['links', 'rechts']) for (const name of ['platte.webp', 'nah.webp', 'nah.json'])
        assert.ok(fs.existsSync(path.join(out, `aussicht/kulisse/${season}_${side}_${name}`)), `${season} ${side} ${name}`);
      for (const name of ['_aeste.webp', '_rinde.webp', '.json']) assert.ok(fs.existsSync(path.join(out, `aussicht/kulisse/${season}_birke${name}`)), season + name);
    }
    assert.ok(!fs.existsSync(path.join(out, 'aussicht/kulisse/winter_links_maske.webp')), 'alte Maske');
    assert.ok(!fs.existsSync(path.join(out, 'aussicht/probe3d')));
    assert.ok(!fs.existsSync(path.join(out, 'seewelt.html')));
    const js = fs.readdirSync(path.join(out, 'assets')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(out, 'assets', f), 'utf8')).join('\n');
    assert.ok(!js.includes('probe3d') && !js.includes('OrbitControls') && !js.includes('tiefeDrehung'), 'Probe- oder Entwickler-Code im Build');
  } finally { fs.rmSync(out, {recursive: true, force: true}); }
});
