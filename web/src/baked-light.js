import * as THREE from 'three';
import {MOODS, moodWeights, startMoods, wantedMoods, renormalize} from './light-mix.js';
import {withVersion} from './room-shape.js';

// Vorberechnetes Licht aus Blender (bake_light.py), vier Stimmungen (L1: Morgen dazu), nach Uhrzeit gemischt. Standard seit W1.
// Live-Licht nur mit ?licht=live oder ?flaechen=0 (alter Stand ohne Oberflächen, siehe surfaces.js).
export const bakedLightRequested = (search = location.search) => {
  const params = new URLSearchParams(search);
  if (params.get('licht') === 'gebacken') return true;
  return params.get('licht') !== 'live' && params.get('flaechen') !== '0';
};

// three 0.180 (lights_fragment_maps + RE_IndirectDiffuse_Physical): Ausgabe = lightMap * lightMapIntensity * albedo / PI.
// Blender (Diffus-Bake ohne Farbe): Ausgabe = Bakewert * albedo. Gleichheit verlangt lightMapIntensity = PI * scale,
// wobei scale den Teiler aus lightmap_<stimmung>.json wieder aufhebt (das Bild speichert Bakewert / scale im sRGB-Verlauf).
export function lightMapIntensity(scale) { return Math.PI * scale; }

// R4 Knie-Kodierung (bake_light.py, save_lightmap): Die Datei speichert y = x / (x + knee) im sRGB-Verlauf statt x / scale.
// Vorher lagen nachts die Wände in den untersten 6 bis 12 Codewerten (Teiler 7 wegen der Lampen): sichtbare Stufen und
// JPEG-Blöcke. knee ist der Median der beleuchteten Texel; scale ist dann 1. Ohne 'knee' in der JSON: alter linearer Stand.
export const bakedEncode = (x, knee) => x / (x + knee);
export const bakedDecode = (t, knee) => (knee > 0 ? knee * t / Math.max(1 - t, 1 / 255) : t);
export const bakedKnee = meta => (meta.encoding === 'knee' && meta.knee > 0 ? meta.knee : 0);

// Blender (x, y, z) -> glTF/three (x, z, -y).
export const blenderToThree = ([x, y, z]) => [x, z, -y];

// Glanzlicht: Stärke relativ zum mittleren gebackenen Licht (ambient * PI), damit es in jeder Stimmung passt.
// Nur der Glanzanteil wirkt: bakedShader setzt reflectedLight.directDiffuse nach lights_fragment_end auf 0
// (three 0.180: RE_Direct_Physical schreibt Diffus nach directDiffuse, Glanz nach directSpecular; die Lightmap
// landet über irradiance in indirectDiffuse). 1,5 war kaum sichtbar (1 % der Pixel ändern sich um > 2 %), 4 ließ den
// Stuhl am Abend speckig wirken; 3 ist der Kompromiss (gesehen, nicht gemessen).
const GLOSS = 3;

// L1: Stimmungsdaten (lightmap_<stimmung>.json) laden. Fehlt eine Datei, bricht das Laden ab (alle Stimmungen sind Pflicht).
export async function loadMetas(moods, urlFor, fetchFn = fetch) {
  const entries = await Promise.all(moods.map(async m => {
    const url = urlFor(m), r = await fetchFn(url);
    if (!r.ok) throw new Error(`Lightmap-Daten für ${m} fehlen (${url})`);
    return [m, await r.json()];
  }));
  return Object.fromEntries(entries);
}

// Gemeinsame Uniforms aller gebackenen Materialien: fünf Lightmaps, je Stimmung Gewicht * PI * scale.
// Eine Lightmap, die (noch) nicht geladen ist, zeigt auf eine schwarze 1x1-Textur und hat Gewicht 0.
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
// Platzhalter in material.lightMap: schaltet USE_LIGHTMAP ein und legt vLightMapUv auf die zweite UV-Ebene (channel 1).
const lightMapSlot = black.clone(); lightMapSlot.channel = 1; lightMapSlot.needsUpdate = true;
const shared = {bakedMap0: {value: black}, bakedMap1: {value: black}, bakedMap2: {value: black}, bakedMap3: {value: black}, bakedMap4: {value: black},
  bakedWeights: {value: new THREE.Vector4()}, bakedKnees: {value: new THREE.Vector4()}, bakedWeight4: {value: 0}, bakedKnee4: {value: 0}};
const movingShared = {movingAmbient: {value: new THREE.Color()}};

function bakedShader(shader) {
  Object.assign(shader.uniforms, shared);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lightmap_pars_fragment>', '#include <lightmap_pars_fragment>\nuniform sampler2D bakedMap0, bakedMap1, bakedMap2, bakedMap3, bakedMap4;\nuniform vec4 bakedWeights, bakedKnees;\nuniform float bakedWeight4, bakedKnee4;\n'
      + 'vec3 bakedDecode( vec3 t, float k ) { return k > 0.0 ? k * t / max( vec3( 1.0 ) - t, vec3( 1.0 / 255.0 ) ) : t; }')
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#ifdef USE_LIGHTMAP
  irradiance += bakedDecode( texture2D( bakedMap0, vLightMapUv ).rgb, bakedKnees.x ) * bakedWeights.x
    + bakedDecode( texture2D( bakedMap1, vLightMapUv ).rgb, bakedKnees.y ) * bakedWeights.y
    + bakedDecode( texture2D( bakedMap2, vLightMapUv ).rgb, bakedKnees.z ) * bakedWeights.z
    + bakedDecode( texture2D( bakedMap3, vLightMapUv ).rgb, bakedKnees.w ) * bakedWeights.w
    + bakedDecode( texture2D( bakedMap4, vLightMapUv ).rgb, bakedKnee4 ) * bakedWeight4;
#endif`)
    // Direkte Lichter (nur das Glanzlicht) liefern hier nur Glanz: ihr diffuser Anteil steckt schon in der Lightmap.
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse = vec3( 0.0 );');
}
function movingShader(shader) {
  Object.assign(shader.uniforms, movingShared);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_pars_begin>', '#include <lights_pars_begin>\nuniform vec3 movingAmbient;')
    .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += movingAmbient;');
}

export async function createBakedLight(model, scene, base = import.meta.env.BASE_URL, prefix = 'lightmap_', onTexture = () => {}, onExpected = () => {}) {
  const metas = await loadMetas(MOODS, m => withVersion(`${base}${prefix}${m}.json`));
  shared.bakedKnees.value.set(...MOODS.slice(0, 4).map(m => bakedKnee(metas[m]))); shared.bakedKnee4.value = bakedKnee(metas.trueb);
  const textures = new Map(), pending = new Map();
  const load = mood => {
    if (!pending.has(mood)) pending.set(mood, new THREE.TextureLoader().loadAsync(withVersion(`${base}${metas[mood].image}`)).then(map => {
      map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.channel = 1;
      textures.set(mood, map); shared[`bakedMap${MOODS.indexOf(mood)}`].value = map; onTexture(mood); return map;
    }));
    return pending.get(mood);
  };

  // Materialien: gebackene Objekte (mit zweiter UV-Ebene) mischen die Lightmaps; bewegliche bekommen eigenes Licht.
  const movable = metas.day.movable || [];
  const isMovable = name => movable.some(p => name.startsWith(p.replace(/\./g, '')));
  const baked = [], unbaked = [];
  model.traverse(o => { if (o.isMesh && o.material?.isMeshStandardMaterial) (o.geometry.attributes.uv1 ? baked : unbaked).push(o); });
  const lit = new Set();
  for (const o of baked) {
    const m = o.material;
    if (!lit.has(m)) { m.lightMap = lightMapSlot; m.lightMapIntensity = 0; m.onBeforeCompile = bakedShader; m.customProgramCacheKey = () => 'baked6'; m.needsUpdate = true; lit.add(m); }
    o.castShadow = o.receiveShadow = false;
  }
  // Ein Objekt ohne zweite UV-Ebene darf kein Material mit Lightmap teilen (es läse sonst UV 0,0).
  const plain = new Map();
  let moving = 0;
  for (const o of unbaked) {
    const mov = isMovable(o.name);
    if (!lit.has(o.material) && !mov) continue;
    const key = o.material.uuid + (mov ? ':moving' : '');
    if (!plain.has(key)) {
      const m = o.material.clone(); m.lightMap = null; m.onBeforeCompile = () => {};
      if (mov) { m.onBeforeCompile = movingShader; m.customProgramCacheKey = () => 'moving'; }
      plain.set(key, m);
    }
    o.material = plain.get(key); o.castShadow = o.receiveShadow = false; moving += mov;
  }

  // Ein Richtungslicht ohne Schatten nur für Glanz (diffuser Anteil wird in den gebackenen Materialien verworfen).
  const gloss = new THREE.DirectionalLight(0xffffff, 0); gloss.castShadow = false; scene.add(gloss, gloss.target);
  let current = {weights: {day: 1, dusk: 0, night: 0, dawn: 0, trueb: 0}, exposure: 1};

  function update(state, kind = 'klar') {
    const target = moodWeights(state, kind);
    for (const m of wantedMoods(target)) if (!pending.has(m)) load(m);   // weitere Stimmungen erst bei Bedarf
    const w = renormalize(target, new Set(textures.keys()));
    const lw = MOODS.map(m => (w[m] ? w[m] * lightMapIntensity(metas[m].scale) : 0));
    shared.bakedWeights.value.set(lw[0], lw[1], lw[2], lw[3]); shared.bakedWeight4.value = lw[4];
    let exposure = 0; const ambient = new THREE.Color(0, 0, 0), dir = new THREE.Vector3(), color = new THREE.Color(0, 0, 0);
    for (const m of MOODS) {
      const meta = metas[m];
      if (!w[m]) continue;
      exposure += w[m] * 2 ** meta.exposure;
      ambient.add(new THREE.Color(...meta.ambient).multiplyScalar(w[m] * Math.PI));
      dir.addScaledVector(new THREE.Vector3(...blenderToThree(meta.sun_dir)).normalize(), w[m]);
      color.add(new THREE.Color(...meta.sun_color).multiplyScalar(w[m]));
    }
    if (target.trueb > 0 && !textures.has('trueb')) exposure *= 0.85;   // Spec: Tag mit −15 %, solange trüb lädt
    movingShared.movingAmbient.value.copy(ambient);
    gloss.position.copy(dir.lengthSq() > 1e-6 ? dir.normalize().negate() : new THREE.Vector3(0, 1, 0)).multiplyScalar(10);
    const level = (ambient.r + ambient.g + ambient.b) / 3;
    gloss.color.copy(color); gloss.intensity = GLOSS * level / Math.max(1e-3, (color.r + color.g + color.b) / 3);
    current = {weights: w, exposure, level};
    return current;
  }

  return {
    metas, update, gloss, info: () => ({...current, loaded: [...textures.keys()], bakedMeshes: baked.length, unbakedMeshes: unbaked.length, moving}),
    // L1: Beim Start nur die Lightmaps laden, die zur Uhrzeit sichtbar mitzählen (13 Uhr: nur Tag), Rest bei Bedarf.
    async start(state, kind = 'klar') { const first = startMoods(moodWeights(state, kind)); onExpected(first.length); await Promise.all(first.map(load)); return update(state, kind); },
  };
}
