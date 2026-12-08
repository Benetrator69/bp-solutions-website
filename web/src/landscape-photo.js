import {LOD_MAX, LOD_RAMP} from './aussicht-photo.js';
import {AUSSICHT_GLSL} from './aussicht-glsl.js';

// Teil A: Foto-Ausblick auf der Kuppel um die Kamera. Die Blickrichtung (az, h) wird auf den Ausschnitt des jeweiligen
// Fensters abgebildet (wie cropUv in aussicht-photo.js). Tiefe (r) und Himmelsmaske (g) steuern Parallaxe und Himmelsersatz.
// Das Foto ist mittags aufgenommen; Morgen, Abend und Nacht entstehen hier per Farbkorrektur und gerechnetem Himmel.
export const photoFragmentShader = /* glsl */`
precision highp float;
#ifndef WATER_DETAIL
#define WATER_DETAIL 1
#endif
varying vec3 vDir;
uniform sampler2D uPhotoL, uPhotoR, uDepthL, uDepthR;
uniform vec2 uShiftL, uShiftR;
uniform float uFovVL, uFovVR, uHorizon, uAzL, uAzR;
${AUSSICHT_GLSL}
// Nahansichten sehen mehr als der Ausschnitt abdeckt: ausserhalb [0, 1] wird gespiegelt, je weiter draussen desto unschärfer
// (textureLod, Fototexturen haben Mipmaps); der Rand läuft ohne Steigungssprung an. Innen bleibt alles unverändert.
float mirror01(float t){ return clamp(1.0 - abs(1.0 - mod(t, 2.0)), 0.001, 0.999); }
vec2 mirrorUv(vec2 t){ return vec2(mirror01(t.x), mirror01(t.y)); }
float overshoot(vec2 t){ vec2 o = max(vec2(0.0), max(-t, t - 1.0)); return max(o.x, o.y); }
vec2 cropUv(float az, float h, float azC, float fovV){
  return vec2(0.5 + (az - azC) / uFovH, uHorizon + atan(h) / fovV);
}
// A2-4 Wasser. Seefläche in Winkeln: x quer, y = log(Winkel unter dem Horizont); eine Einheit ist dort a Radiant groß,
// Regenringe werden also zum Horizont gleichmäßig kleiner. Je Zelle höchstens ein Ring (keine Schleifen).
// Regenring: kleine Ellipse, die wächst und verblasst; flach (perspektivisch), vorne weniger flach
float ringLayer(vec2 p, float squash){
  vec2 g = p / 0.22, id = floor(g), f = fract(g);
  float k = uTime * 0.9 + hash(id + 3.3);
  vec2 s = id + floor(k) * vec2(5.3, 9.1);
  float ph = fract(k);
  vec2 d = f - vec2(0.3 + 0.4 * hash(s + 1.7), 0.3 + 0.4 * hash(s + 6.2));
  d.y /= squash;
  return step(hash(s + 0.4), 0.8 * uRain) * smoothstep(0.06, 0.0, abs(length(d) - ph * 0.3)) * pow(1.0 - ph, 1.5) * smoothstep(0.0, 0.1, ph);
}
void main(){
  vec3 dir = normalize(vDir);
  float az = atan(dir.x, -dir.z);
  float h = dir.y / max(length(dir.xz), 0.0001);
  bool right = az > 0.0;
  float fovV = right ? uFovVR : uFovVL;
  vec2 raw = cropUv(az, h, right ? uAzR : uAzL, fovV);
  vec2 uv = mirrorUv(raw);
  vec2 ds = right ? texture2D(uDepthR, uv).rg : texture2D(uDepthL, uv).rg;      // r = Tiefe (0 nah), g = Himmel
  // Versatz nach Tiefe (0 nah = voll, 1 fern = null), Himmel (g) ohne Versatz; vom rohen uv aus, dann erst spiegeln:
  // sonst läge die Spiegelachse um den Versatz neben dem Rand und dort entstünden gespiegelte Blätter (Probe A2-3)
  vec2 shifted = raw + (right ? uShiftR : uShiftL) * (1.0 - ds.r) * (1.0 - ds.g);
  // Wasser (B): harte Kante, darum aus einer gröberen Mip-Stufe weich gelesen, damit an Ästen und Ufer nichts flimmert
  float wSoft = right ? textureLod(uDepthR, uv, 2.0).b : textureLod(uDepthL, uv, 2.0).b;
  float water = smoothstep(0.6, 0.97, wSoft);
  float px = max(fwidth(h), 1.0e-5);                       // Pixelgröße in Radiant, ausserhalb jeder Verzweigung
  vec2 wuv = mirrorUv(shifted);
  float a = max((uHorizon - wuv.y) * fovV, 0.003);         // Winkel unter dem Seehorizont
  vec2 lake = vec2((wuv.x - 0.5) * uFovH / a, log(a));
  if(water > 0.0){   // Wogen: sehr schwacher Versatz, atmet in wenigen Sekunden, höchstens 0,3 % der Breite (|noise − 0,5| ≤ 0,5, Faktor ≤ 1)
    vec2 sw = vec2(noise(lake * vec2(2.0, 5.0) + vec2(-drift(0.18), uTime * 0.16)),
                   noise(lake * vec2(2.0, 5.0) + vec2(5.2, 1.3 - uTime * 0.2))) - 0.5;
    shifted += sw * vec2(0.006, 0.002) * min(1.0, uWaves * 1.25) * smoothstep(0.93, 1.0, wSoft);   // nur im Inneren: sonst zieht es Äste ins Wasser
  }
  // Mip-Stufe: je weiter ausserhalb (roh oder nach Parallaxe), desto unschärfer; sonst bliebe an der Spiegelachse ein scharfer Streifen
  float blur = ${LOD_MAX.toFixed(1)} * smoothstep(0.0, ${Number.isInteger(LOD_RAMP) ? LOD_RAMP.toFixed(1) : String(LOD_RAMP)}, max(overshoot(raw), overshoot(shifted)));
  vec2 suv = mirrorUv(shifted);
  vec3 col = right ? texture2D(uPhotoR, suv).rgb : texture2D(uPhotoL, suv).rgb;
  if(blur > 0.0){   // textureLod statt Bias: die anisotrope Filterung hebt den Bias wieder auf
    vec3 soft = right ? textureLod(uPhotoR, suv, blur).rgb : textureLod(uPhotoL, suv, blur).rgb;
    vec2 dsSoft = right ? textureLod(uDepthR, uv, blur).rg : textureLod(uDepthL, uv, blur).rg;
    col = mix(col, soft, min(1.0, blur));
    ds = mix(ds, dsSoft, min(1.0, blur));
  }
  float depth = ds.r, skyM = ds.g;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));   // Helligkeit des Gemäldes (Glitzern unten)
  col = skyLook(tint(col), az, h, skyM);
  if(water > 0.0){   // Wasser: Wellenkämme, Glitzern, Regenringe im gemalten Stil; nachts gedämpft
    float near = smoothstep(0.02, 0.18, a);               // Fenster sieht etwa 0 … 0,2 rad unter den Horizont
    float dim = mix(0.3, 1.0, uDay) * water;
    vec3 light = tod(litCol() * vec3(0.84, 0.95, 0.98));   // blasses Cyan-Weiß wie die gemalten Lichter im See
    // A3-4: dieselben Wellenbänder wie die Kulisse (Baustein), Entfernung aus dem Winkel unter dem Horizont (Augenhöhe 8 m)
    col = bandsLook(col, vec2((wuv.x - 0.5) * uFovH, log(8.0 / a)), light, lum, dim);
#if WATER_DETAIL
    // lum = Helligkeit des Gemäldes: Glitzern nur in der hellen Lichtbahn
    col += glitter(az, h) * smoothstep(0.45, 0.75, lum) * water * vec3(1.0, 0.97, 0.88) * 1.1;
    if(uRain > 0.0){
      float ring = ringLayer(lake, mix(0.18, 0.4, near)) * smoothstep(0.6, 1.6, 0.013 * a / px);
      col = mix(col, light, ring * 0.75 * dim);
    }
#endif
  }
  col = precipLook(weatherLook(col, az, h, skyM, depth), az, h, px);
  col += shore(uv, right ? 1.0 : 0.0, fovV) * uLamps * (1.0 - skyM) * (1.0 - 0.7 * uFog);
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;   // feines Korn gegen Farbstufen
  gl_FragColor = vec4(col, 1.0);
}`;
