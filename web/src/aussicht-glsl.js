import {NOISE_GLSL} from './landscape-noise.js';
import {SKY_GLSL} from './landscape-achensee.js';
import {SHORE_LIGHTS, CLOUD_DRIFT} from './aussicht-photo.js';

// A3-3: gemeinsamer Baustein der gemalten Aussicht (Kuppel, landscape-photo.js) und der 3D-Kulisse (seewelt/): aus Bildfarbe,
// Tiefe, Himmel und Blickrichtung die Endfarbe (Tageszeit, gerechneter Himmel, ziehende Wolken, Wolkendecke, Nebel, Regen,
// Schnee, Uferlichter). Beide Shader binden ihn wörtlich ein; ein Satz Uniform-Objekte (landscape.js) steuert beide.

// Tiefe wie in den gemalten Tiefenbildern (0 nah … 1 fern) aus echter Entfernung d (m): geeicht an tiefe_*_winter.webp,
// Median je Entfernungsband (15 m 0,62 · 60 m 0,84 · 240 m 0,94 · 3 km 0,97), damit der Nebel auf der Kulisse gleich dicht ist.
const PD = {k: 0.38, d0: 15, p: 0.6};
export const paintDepth = d => Math.min(1, Math.max(0, 1 - PD.k * (PD.d0 / Math.max(d, 1)) ** PD.p));

export const AUSSICHT_GLSL = /* glsl */`
#ifndef PRECIP_LAYERS
#define PRECIP_LAYERS 3
#endif
#ifndef SCREEN_SNOW
#define SCREEN_SNOW 1
#endif
uniform float uDay, uWarm, uTime, uDawn, uDusk, uSunAz, uSunH, uLamps, uCloud, uRain, uSnow, uFog, uWind, uAnimate, uFovH, uWaves;
uniform vec3 uShore[${SHORE_LIGHTS.length}];
${NOISE_GLSL}
float drift(float speed);   // unten definiert; sky() nutzt ihn für die Morgen-/Abendwolken
${SKY_GLSL.replace('az * 3.0 + uTime * 0.012', 'az * 3.0 - drift(0.012)')}
// Wind (A2-5): uWind = +1 heißt, alles zieht zu wachsendem Azimut, in beiden Fenstern also nach rechts. Der Zeitversatz
// wird darum immer von der Abtastkoordinate abgezogen. Bei reduzierter Bewegung steht uTime, also auch der Zug.
float drift(float speed){ return uWind * uTime * speed; }
float paintDepth(float d){ return clamp(1.0 - ${PD.k.toFixed(2)} * pow(${PD.d0.toFixed(1)} / max(d, 1.0), ${PD.p.toFixed(2)}), 0.0, 1.0); }
// Uferlichter: kleiner warmer Punkt mit Hof, darunter ein kurzer flackernder Streifen auf dem Wasser (Abstände in Radiant)
vec3 shore(vec2 uv, float side, float fovV){
  vec3 c = vec3(0.0);
  for(int i = 0; i < ${SHORE_LIGHTS.length}; i++){
    if(abs(uShore[i].z - side) > 0.5) continue;
    vec2 d = (uv - uShore[i].xy) * vec2(uFovH, fovV);
    float r2 = dot(d, d);
    c += vec3(exp(-r2 / 2.0e-6) * 1.6 + exp(-r2 / 3.0e-5) * 0.25);
    float below = -d.y;
    float flick = 0.7 + 0.3 * sin(uTime * 2.3 + uv.y * 900.0 + float(i) * 1.7);
    c += vec3(step(0.0, below) * exp(-d.x * d.x / 4.0e-6) * exp(-below / 0.012) * 0.45 * flick);
  }
  return c * vec3(1.0, 0.76, 0.42);
}
// Regen: Striche in Zellen (x quer, y Höhe), je Zelle höchstens einer. Neigung vor dem Fallen: ein Strich bleibt so auf
// seiner Bahn und fällt mit uWind = +1 nach rechts unten. w = halbe Strichbreite, mindestens etwa ein Pixel (px), sonst
// verschwinden die Striche aus der Startansicht.
float rainLayer(vec2 p, vec2 cell, float speed, float density, float len, float px){
  p.x += uWind * 0.12 * p.y; p.y += uTime * speed;
  vec2 g = p * cell, id = floor(g), f = fract(g);
  float w = max(0.06, 0.7 * px * cell.x);
  float x = abs(f.x - 0.5 - (hash(id + 2.3) - 0.5) * 0.6);
  float y = fract(f.y + hash(id + 5.1));
  return step(1.0 - density, hash(id)) * smoothstep(w, w * 0.3, x) * smoothstep(0.0, 0.12, y) * smoothstep(len, len * 0.5, y);
}
// Schnee: Flocken in Zellen, taumeln seitlich und treiben mit dem Wind; Radius mindestens etwa ein Pixel
float snowLayer(vec2 p, float scale, float speed, float size, float px){
  p *= scale; p.y += uTime * speed; p.x -= drift(speed * 0.4); p.x += sin(p.y * 0.7 + uTime * 0.6) * 0.3;
  vec2 id = floor(p), f = fract(p) - 0.5, o = vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5;
  float r = max(size, 1.1 * px * scale);
  return step(0.45, hash(id)) * smoothstep(r, r * 0.35, length(f - o * 0.6));
}
// Wasser (A3-4): lange, weiche Wellenbänder, fest auf der Seefläche: q.x = Azimut (rad), q.y = log(Entfernung in m). Die Kulisse
// rechnet q aus dem Weltpunkt um den Bezugspunkt, die Kuppel aus dem Winkel unter dem Horizont (Entfernung ≈ 8 m / Winkel).
// Die Bänder liegen auf Kreisen um den Bezugspunkt, also waagrecht im Bild; in log(Entfernung) gleich weit auseinander, darum
// zum Horizont flacher und feiner (Reihe 1,4 m bei 20 m, 7 m bei 100 m) und erst unter etwa zwei Pixeln je Reihe ausgeblendet
// (fade, kein Flimmern). Sie ziehen mit dem Wind, laufen aufs nahe Ufer zu, und das Rauschen entlang der Reihe wandert mit
// der Zeit: Stücke tauchen auf, werden breiter und vergehen (Lebenszyklus ohne Sprung).
float waterBands(vec2 q, out float fade){
  q.x -= drift(0.012);                                          // 0,012 rad/s mit dem Wind (≈ 9 px/s)
  float ph = q.y * 14.0 + uTime * 0.8 + 0.8 * noise(q * vec2(6.0, 3.0));   // 0,8 Reihen/s aufs Ufer zu, leicht gewellt
  fade = smoothstep(0.7, 0.25, fwidth(ph));
  float row = floor(ph);
  float seg = smoothstep(0.4, 0.8, noise(vec2(q.x * 12.0 + hash(vec2(row, 7.7)) * 40.0, row * 1.7 + uTime * 0.35)));
  return (1.0 - smoothstep(0.0, 0.1 + 0.22 * seg, abs(fract(ph) - 0.5))) * seg * fade;   // breiter, wo das Band kräftig ist
}
// Bänder auftragen: light = Farbe, lum = Helligkeit des Gemäldes (in der hellen Lichtbahn kräftiger), dim = nachts gedämpft
vec3 bandsLook(vec3 col, vec2 q, vec3 light, float lum, float dim){
  float fade, b = waterBands(q, fade);
  return mix(col, light, b * uWaves * mix(0.6, 1.3, smoothstep(0.5, 0.75, lum)) * dim);
}
// Glitzern auf dem Wasser, nur am Tag und bei Bewegung: je Zelle (Blickwinkel, 420 je rad) ein kurz aufblitzender Punkt
float glitter(float az, float h){
  vec2 gg = vec2(az, h) * 420.0, gid = floor(gg);
  float tw = pow(max(0.0, sin(uTime * 3.5 + hash(gid) * 60.0)), 16.0) * step(0.6, hash(gid + 4.4));
  return tw * smoothstep(0.3, 0.0, length(fract(gg) - 0.5 - (vec2(hash(gid + 1.1), hash(gid + 2.2)) - 0.5) * 0.5))
       * uDay * (1.0 - 0.6 * uWarm) * (1.0 - uCloud) * uAnimate;
}
// Ziehende Wolken (A2-5): je Zelle (cell rad Azimut) höchstens eine flache, gemalte Wolke, ihre Mitte e0 … e0 + 0,05 rad
// hoch. Aus Azimut und Höhenwinkel, also ein Himmel für beide Fenster. Liefert Deckung (x) und Licht oben/unten (y).
vec2 cloudLayer(float az, float e, float seed, float e0, float size, float cell){
  float x = (az - drift(${CLOUD_DRIFT.toFixed(5)})) / cell + seed, id = floor(x);
  float occ = step(0.25, hash(vec2(id, seed + 3.7)));
  float w = size * (0.75 + 0.5 * hash(vec2(id, seed + 1.1)));                    // halbe Breite in Radiant
  vec2 q = vec2((fract(x) - 0.3 - 0.4 * hash(vec2(id, seed + 7.3))) * cell, e - e0 - 0.05 * hash(vec2(id, seed + 5.9))) / w;
  if(occ == 0.0 || abs(q.x) > 1.2 || abs(q.y) > 0.5) return vec2(0.0);           // weit weg: kein Rauschen rechnen
  q += (noise(q * 3.0 + id * 7.0) - 0.5) * 0.12;                                 // ausgefranster Pinselrand
  float d = length(q * vec2(1.0, 3.4));                                          // flacher Körper
  d = min(d, length((q - vec2(-0.3, 0.13)) * vec2(2.3, 3.2)));                  // zwei Buckel oben
  d = min(d, length((q - vec2(0.22, 0.09)) * vec2(2.8, 3.6)));
  float c = occ * smoothstep(1.0, 0.7, d) * smoothstep(-0.2, -0.1, q.y);         // unten flach abgeschnitten
  return vec2(c, smoothstep(-0.15, 0.2, q.y));
}
// Tageszeit: warmes Licht auf hellen, violette Schatten in dunklen Partien; morgens/abends dunkler, nachts tod()
vec3 tint(vec3 col){
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col *= mix(vec3(1.0), mix(shadeCol(), litCol(), smoothstep(0.15, 0.6, lum)), uWarm * 0.6);
  col *= mix(1.0, 0.82, uWarm);
  return tod(col);
}
// Himmel (skyM): tags das Gemälde, morgens, abends und nachts der gerechnete Himmel (Verlauf, Sonne, Sterne, Mond), dazu Wolken
vec3 skyLook(vec3 col, float az, float h, float skyM){
  float replace = clamp(max(uWarm, 1.0 - uDay), 0.0, 1.0);
  col = mix(col, sky(az, h), skyM * replace);
  float e = atan(h);
  if(skyM > 0.0 && e > 0.11){   // Zusatzwolken nur im Himmel, zum Horizont ausgeblendet (die Maske deckt auch ferne Berge)
    // zwei Reihen: tief (Startansicht sieht nur bis etwa 0,21 rad) und hoch, kleiner (Seeblick, Alpenblick über den Gipfeln)
    vec2 cl = cloudLayer(az, e, 0.0, 0.15, 0.05, 0.22);
    vec2 ch = cloudLayer(az, e, 0.5, 0.27, 0.045, 0.3);
    if(ch.x > cl.x) cl = ch;
    float hatch = 0.9 + 0.1 * sin((az - drift(${CLOUD_DRIFT.toFixed(5)}) + e * 1.8) * 260.0);   // schräge Pinselstriche, ziehen mit
    vec3 cc = tod(mix(mix(shadeCol(), litCol(), 0.55), litCol() * 0.98, cl.y));
    col = mix(col, cc, cl.x * hatch * skyM * smoothstep(0.11, 0.15, e) * 0.85 * mix(0.35, 1.0, uDay));
  }
  return col;
}
// Wetter: trüb = flacher und kühler, Wolkendecke im Himmel, Dunst/Nebel nach Tiefe (0 nah … 1 fern)
vec3 weatherLook(vec3 col, float az, float h, float skyM, float depth){
  if(uCloud > 0.0){   // nur bei Wetter rechnen (Software-Rendering und schwache Geräte)
    float lumW = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, mix(vec3(lumW), col, 0.65) * 0.9 + 0.03, uCloud);
    col *= 1.0 - 0.18 * uRain;
    float cl = fbm(vec2((az - drift(${CLOUD_DRIFT.toFixed(5)})) * 1.6, h * 5.0));
    vec3 deck = mix(vec3(0.58, 0.61, 0.66), vec3(0.80, 0.82, 0.85), cl) * mix(vec3(0.07, 0.08, 0.12), vec3(1.0), uDay);
    col = mix(col, deck, skyM * uCloud * 0.95);
  }
  if(uFog > 0.0){
    vec3 fogCol = mix(vec3(0.20, 0.22, 0.26), vec3(0.82, 0.84, 0.86), uDay);
    float wisp = 0.75 + 0.25 * noise(vec2(az * 3.0 - drift(0.01), h * 8.0));
    col = mix(col, fogCol, uFog * 0.75 * smoothstep(0.25, 0.95, depth) * wisp);
  }
  return col;
}
// Niederschlag vor allem, in Blickrichtung (px = Pixelgröße in Radiant)
vec3 precipLook(vec3 col, float az, float h, float px){
  if(uRain > 0.0){
    // nah: lange, schnelle, helle Striche; hinten feine (schwache Geräte ohne). Auf hellem Grund etwas dunkler, sonst unsichtbar.
    float rain = rainLayer(vec2(az, h), vec2(60.0, 3.2), 1.9, 0.3, 0.5, px) * 0.6;
#if PRECIP_LAYERS > 2
    rain += rainLayer(vec2(az + 3.0, h), vec2(130.0, 7.0), 1.1, 0.3, 0.4, px) * 0.35;
#endif
    vec3 rc = mix(vec3(0.86, 0.89, 0.93), vec3(0.50, 0.55, 0.62), smoothstep(0.5, 0.75, dot(col, vec3(0.299, 0.587, 0.114))));
    col = mix(col, rc * mix(0.3, 1.0, uDay), clamp(rain, 0.0, 1.0) * uRain);
  }
#if SCREEN_SNOW   // Kulisse (A3-4): echte Flocken im Raum (seewelt/schnee.js) statt dieser Schichten
  if(uSnow > 0.0){
    // A3-4: nahe Flocken doppelt so groß (Radius 0,019 statt 0,0093 rad), gleich schnell (0,1 rad/s), dafür weniger
    float snow = snowLayer(vec2(az, h), 10.0, 1.0, 0.19, px) + snowLayer(vec2(az, h) + 5.0, 34.0, 3.0, 0.10, px) * 0.8;
#if PRECIP_LAYERS > 2
    snow += snowLayer(vec2(az, h) + 9.0, 75.0, 5.0, 0.09, px) * 0.55;
#endif
    col = mix(col, vec3(0.95) * mix(0.3, 1.0, uDay), clamp(snow, 0.0, 1.0) * uSnow);
  }
#endif
  return col;
}
// Kulisse (A3): Endfarbe eines Weltpunkts p aus der Bildfarbe col. Blickrichtung von der Kamera wie bei der Kuppel (Himmel,
// Wolken, Niederschlag liegen unendlich fern bzw. vor allem), Nebel nach echter Entfernung, lamps = Uferlichter an ihrem Platz.
vec3 worldLook(vec3 col, vec3 p, float skyM, vec3 lamps){
  vec3 v = p - cameraPosition;
  float dist = length(v);
  vec3 dir = v / dist;
  float az = atan(dir.x, -dir.z);
  float h = dir.y / max(length(dir.xz), 0.0001);
  float px = max(fwidth(h), 1.0e-5);
  col = skyLook(tint(col), az, h, skyM);
  col = precipLook(weatherLook(col, az, h, skyM, paintDepth(dist)), az, h, px);
  col += lamps * uLamps * (1.0 - skyM) * (1.0 - 0.7 * uFog);
  return col + (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;   // feines Korn gegen Farbstufen
}
`;
