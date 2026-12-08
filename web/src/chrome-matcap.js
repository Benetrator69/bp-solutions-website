// Paket K: Chrom für den Stern auf dem Wandregal. Der Raum hat kein envMap, ein metallisches Standardmaterial wäre grau.
// Deshalb MeshMatcapMaterial mit einem im Code gezeichneten Chromverlauf (Himmel hell, dunkles Horizontband, Boden mittel).
// Der Stern ist beim Backen beweglich (bake_light.py MOVABLE); der Holzsockel wird normal gebacken.
import * as THREE from 'three';

export const CHROME_STOPS = [[0, '#F4F6F8'], [0.42, '#B9C1C8'], [0.5, '#3A3F45'], [0.58, '#7E868E'], [1, '#D8DDE2']];
export const STAR_PARTS = ['bw_star_ring', 'bw_star_points'];

export function chromeMatcap(size = 256) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, size);
  for (const [at, color] of CHROME_STOPS) sky.addColorStop(at, color);
  g.fillStyle = sky; g.fillRect(0, 0, size, size);
  const spot = g.createRadialGradient(size * .35, size * .3, 0, size * .35, size * .3, size * .22);   // Glanzpunkt oben links
  spot.addColorStop(0, 'rgba(255,255,255,0.9)'); spot.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = spot; g.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Matcap ignoriert Licht: Helligkeit folgt dem Raumlicht relativ zum Tag (Tag = 1). Der Exponent macht die Nacht dunkel genug (Chrom ist heller als Holz, kalibriert bei 22 Uhr: Faktor ca. 0,1).
export function chromeTint(level, dayLevel, min = 0.08, gamma = 1.5) {
  return dayLevel > 0 ? Math.min(1, Math.max(min, (level / dayLevel) ** gamma)) : 1;
}

export function applyChrome(model) {
  const parts = STAR_PARTS.map(name => model.getObjectByName(name)).filter(o => o?.isMesh);
  if (!parts.length) return null;
  const material = new THREE.MeshMatcapMaterial({matcap: chromeMatcap()});
  for (const o of parts) { o.material = material; o.castShadow = o.receiveShadow = false; }
  return material;
}
