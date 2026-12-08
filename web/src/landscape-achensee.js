import {NOISE_GLSL} from './landscape-noise.js';

// Teil A: Himmel, Tageszeitfarben und Nachtwerte, gemeinsam für die gerechnete Landschaft und den Foto-Ausblick.
// Erwartet die Uniforms uDay, uWarm, uTime, uDawn, uDusk, uSunAz, uSunH und NOISE_GLSL davor.
export const SKY_GLSL = /* glsl */`
const float MOON_AZ = 0.95, MOON_H = 0.22;
// Lichtrichtung für Flanken: bei hoher Sonne etwas weiter rechts, damit mittags alle Gipfel von rechts beleuchtet sind
float lightAz(){ return uSunAz + 0.35 * smoothstep(0.3, 0.8, uSunH); }
float nightW(){ return (1.0 - uDay) * (1.0 - uWarm); }
// Nacht verdunkelt und kühlt alles Beleuchtete
vec3 tod(vec3 c){ return c * mix(vec3(0.13, 0.18, 0.38), vec3(1.0), uDay); }
// Farbe des direkten Lichts und der Schattenseite je Tageszeit
vec3 litCol(){ vec3 c = mix(vec3(1.0, 0.98, 0.94), vec3(1.0, 0.76, 0.66), uDawn); return mix(c, vec3(1.0, 0.62, 0.40), uDusk); }
vec3 shadeCol(){ vec3 c = mix(vec3(0.62, 0.71, 0.80), vec3(0.64, 0.62, 0.84), uDawn); return mix(c, vec3(0.44, 0.34, 0.62), uDusk); }

vec3 skyBase(float az, float h){
  float t = clamp(h / 0.75, 0.0, 1.0);
  vec3 day = mix(vec3(0.76, 0.88, 0.94), vec3(0.18, 0.56, 0.85), pow(t, 0.55));            // Dunst -> #2E8FD8
  day = mix(day, vec3(0.11, 0.42, 0.77), smoothstep(0.6, 1.4, h));
  vec3 night = mix(vec3(0.12, 0.19, 0.36), vec3(0.02, 0.035, 0.11), pow(t, 0.45));
  float s = az - uSunAz;
  float near = exp(-s * s * 1.1);
  vec3 dawn = mix(vec3(1.0, 0.86, 0.62), vec3(0.98, 0.72, 0.74), smoothstep(0.0, 0.14, h));
  dawn = mix(dawn, vec3(0.50, 0.66, 0.88), smoothstep(0.12, 0.65, h));
  vec3 dawnFar = mix(vec3(0.94, 0.80, 0.82), vec3(0.50, 0.63, 0.85), smoothstep(0.0, 0.45, h));
  dawn = mix(dawnFar, dawn, near);
  vec3 dusk = mix(vec3(1.0, 0.68, 0.28), vec3(0.97, 0.42, 0.38), smoothstep(0.0, 0.15, h));
  dusk = mix(dusk, vec3(0.46, 0.25, 0.52), smoothstep(0.12, 0.42, h));
  dusk = mix(dusk, vec3(0.12, 0.12, 0.34), smoothstep(0.38, 0.95, h));
  vec3 duskFar = mix(vec3(0.90, 0.62, 0.66), vec3(0.44, 0.36, 0.64), smoothstep(0.0, 0.25, h));
  duskFar = mix(duskFar, vec3(0.14, 0.16, 0.40), smoothstep(0.2, 0.8, h));
  dusk = mix(duskFar, dusk, near);
  vec3 col = mix(night, day, uDay);
  col = mix(col, dawn, uDawn * 0.9);
  return mix(col, dusk, uDusk * 0.92);
}
vec3 sky(float az, float h){
  vec3 col = skyBase(az, h);
  float nw = nightW();
  // Sterne wie bisher
  vec2 g = vec2(az, h) * 95.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float star = step(0.93, hash(id)) * smoothstep(0.16, 0.0, length(f + (vec2(hash(id + 3.1), hash(id + 9.7)) - 0.5) * 0.6));
  col += star * nw * (0.65 + 0.35 * sin(uTime * 1.5 + hash(id) * 40.0)) * (0.5 + hash(id + 5.0)) * vec3(0.95, 0.97, 1.0) * 1.3;
  // Mond über den Alpen
  vec2 md = vec2((az - MOON_AZ) * 0.9, h - MOON_H);
  col += nw * (smoothstep(0.021, 0.017, length(md)) * vec3(1.0, 0.97, 0.88) + exp(-dot(md, md) * 160.0) * vec3(0.26, 0.32, 0.48) + exp(-dot(md, md) * 12.0) * vec3(0.05, 0.07, 0.12));
  // Sonne: tags nur ein heller Hof, morgens und abends Scheibe mit warmem Schein
  vec2 sd = vec2((az - uSunAz) * 0.9, h - uSunH);
  float sun2 = dot(sd, sd);
  col += uWarm * (exp(-sun2 * 45.0) * mix(vec3(1.0, 0.80, 0.55), vec3(1.0, 0.68, 0.30), uDusk) + exp(-sun2 * 900.0) * vec3(1.0, 0.95, 0.78));
  col += uDay * (1.0 - uWarm) * exp(-sun2 * 30.0) * vec3(0.18, 0.16, 0.10);
  // wenige weiche Haufenwolken, flächig gemalt (eine Rauschfunktion, Schatten aus derselben Dichte)
  vec2 p = vec2(az * 3.0 + uTime * 0.012, h * 9.0);
  float d = fbm(p) + 0.04 * sin(az * 40.0 + h * 9.0);
  float cu = smoothstep(0.66, 0.71, d) * smoothstep(0.08, 0.16, h) * smoothstep(0.60, 0.36, h);
  vec3 cLit = mix(mix(vec3(1.0, 0.99, 0.96), vec3(1.0, 0.86, 0.80), uDawn), vec3(1.0, 0.74, 0.52), uDusk);
  vec3 cDark = mix(mix(vec3(0.80, 0.87, 0.95), vec3(0.80, 0.70, 0.84), uDawn), vec3(0.60, 0.40, 0.58), uDusk);
  vec3 cuCol = tod(mix(cDark, cLit, smoothstep(0.69, 0.80, d))) + nw * 0.02;
  return mix(col, cuCol, cu * (0.3 + 0.6 * max(uDay, uWarm)));
}
`;

// Designprobe I „Ausblick – ein gemeinsames Bild“ (?ausblick=achensee).
// Ein Panorama für beide Fenster: Der Raum steht am Seeufer, der See liegt ringsum unter dem Horizont und läuft
// hinter der Rückwand (az = 0) durch. Links (az < 0) der bewaldete Hang mit Dorf und Wiesen, rechts (az > 0) die
// Schneegipfel hinter dem See und der rechte Waldhang. Ebenen von hinten nach vorn: Himmel, Gipfel, grüne Vorberge,
// Seitenhänge, Ufer mit Dorf, Wasser (Spiegelung derselben Ebenen), Nadelbäume im Vordergrund.
// Winkel: az = atan(x, −z), wächst nach rechts; h = Höhe über dem Horizont (tan des Höhenwinkels).
export const achenseeFragmentShader = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uDay, uWarm, uTime, uDawn, uDusk, uSunAz, uSunH;
${NOISE_GLSL}
${SKY_GLSL}
// Gipfelform: spitz zulaufende, leicht hohle Flanken (links und rechts verschieden steil)
float peak(float x, float c, float hgt, float wl, float wr){
  float u = x < c ? (c - x) / wl : (x - c) / wr;
  return hgt * pow(max(1.0 - u, 0.0), 1.4);
}
// Grundform des Gebirgsstocks ohne Rauschen; die Fenster sehen az 0,85–1,5 (Alpenblick), 0,59–0,74 (rechts aus dem Raum),
// −1,5 bis −0,85 (Seeblick) und −0,70 bis −0,59 (links aus dem Raum).
float massBase(float az){
  // Hauptgipfel in der rechten Scheibe des Alpenfensters (die Mittelsprosse liegt bei az ≈ 1,12), Westgipfel für den Raumblick
  float m = max(peak(az, 1.28, 0.226, 0.30, 0.24), peak(az, 0.66, 0.122, 0.20, 0.17));
  m = max(m, peak(az, 0.97, 0.150, 0.13, 0.12));                                        // Nebengipfel links der Sprosse
  m = max(m, peak(az, 0.83, 0.090, 0.08, 0.08));                                        // Zacken im Sattel
  m = max(m, peak(az, 1.55, 0.120, 0.12, 0.20));                                        // Nebengipfel hinter dem rechten Hang
  m = max(m, peak(az, -0.70, 0.112, 0.17, 0.15));                                       // kleine Kette links
  m = max(m, peak(az, -0.93, 0.072, 0.12, 0.10));
  m = max(m, peak(az, 0.30, 0.080, 0.25, 0.25));                                        // hinter der Rückwand
  return max(m, peak(az, -0.35, 0.070, 0.22, 0.25));
}
// gezackter Kamm: Ridged-Noise mehrerer Oktaven, kräftiger, wo das Gebirge hoch ist
float crest(float az, float m){
  float j = ridge(vec2(az * 26.0, 3.1)) * 0.020 + noise(vec2(az * 110.0, 1.7)) * 0.006 - 0.013;
  return 0.012 + m + j * smoothstep(0.0, 0.06, m);
}

// Alles über dem Horizont; das Wasser fragt dieselbe Funktion gespiegelt ab.
vec3 above(float az, float h){
  vec3 col = sky(az, h);
  if(h > 0.55) return col;
  vec3 haze = skyBase(az, 0.02);
  vec3 lc = litCol(), sc = shadeCol();
  float e = 0.0022;
  float sideSun = smoothstep(-0.12, 0.12, lightAz() - az);   // 1: Sonne steht rechts vom Punkt
  float nw = nightW();

  // 0) ferne, blasse Kette: nur in den Lücken und Sätteln zu sehen
  float H0 = 0.030 + 0.085 * ridge(vec2(az * 4.2 + 2.0, 0.7));
  if(h < H0 + e){
    float g0 = ridge(vec2((az + 0.01) * 4.2 + 2.0, 0.7)) - ridge(vec2(az * 4.2 + 2.0, 0.7));
    float l0 = smoothstep(-0.004, 0.004, mix(g0, -g0, sideSun));
    vec3 c0 = mix(mix(vec3(0.62, 0.71, 0.80), sc, uWarm), vec3(0.96, 0.97, 0.98), l0);
    c0 = mix(vec3(0.50, 0.58, 0.70), c0, smoothstep(0.045, 0.07, h));
    c0 = tod(c0 * mix(vec3(1.0), lc, l0)) + nw * l0 * vec3(0.06, 0.08, 0.14);
    col = mix(col, mix(c0, haze, 0.55), smoothstep(H0 + e, H0 - e, h));
  }

  // 1) Gebirgsstock: gestaffelte Gipfel mit Graten, Rinnen, Schichtung, Schneefeldern, Geröll und Waldgrenze
  float m = massBase(az);
  float H1 = crest(az, m);
  if(h < H1 + e){
    float dp = max(H1 - h, 0.0);
    // Domain-Warping: Grate und Rinnen laufen vom Kamm schräg nach unten und fächern auf
    float w = fbm(vec2(az * 6.0, dp * 9.0));
    float xs = az + dp * (w - 0.5) * 0.8;
    float dd = 0.006;
    float sA = ridge(vec2((xs + dd) * 11.0, dp * 3.0 + 1.0)), sB = ridge(vec2((xs - dd) * 11.0, dp * 3.0 + 1.0));
    float fA = ridge(vec2((xs + dd * 0.5) * 34.0, dp * 10.0 + 4.0)), fB = ridge(vec2((xs - dd * 0.5) * 34.0, dp * 10.0 + 4.0));
    float big = (massBase(az + 0.01) - massBase(az - 0.01)) * smoothstep(0.0, 0.03, dp + 0.01);
    float slope = big * 6.0 + (sA - sB) * 1.2 + (fA - fB) * 0.5;        // > 0: Fläche schaut nach links
    float toward = mix(slope, -slope, sideSun);                          // > 0: Fläche schaut zur Sonne
    float tone = 0.72 * smoothstep(-0.02, 0.02, toward) + 0.28 * smoothstep(-0.015, 0.015, mix(fA - fB, fB - fA, sideSun));
    tone = floor(tone * 4.0 + 0.5) / 4.0;                                 // Gradient-Quantisierung: kantige Facetten
    float nS = fbm(vec2(xs * 40.0, h * 50.0));
    // Fels: Blaugrau im Schatten, warme Lichtkanten, flach geneigte Schichtbänder
    float strata = smoothstep(0.35, 0.65, noise(vec2(xs * 8.0, (h + az * 0.18) * 140.0)));
    vec3 rock = mix(vec3(0.31, 0.37, 0.49), vec3(0.52, 0.54, 0.57), smoothstep(0.0, 0.6, tone));
    rock = mix(rock, vec3(0.76, 0.70, 0.62), smoothstep(0.6, 1.0, tone));
    rock *= 0.88 + 0.12 * strata;
    // Schnee: Felder auf flachen, hohen Stellen, Couloirs in den Rinnen, geschlossener Grat am Kamm
    float steep = abs(slope);
    float snowline = 0.072 + (nS - 0.5) * 0.05;
    float sn = smoothstep(snowline, snowline + 0.02, h) * (1.0 - smoothstep(0.05, 0.15, steep));
    sn = max(sn, smoothstep(0.44, 0.58, sA + (nS - 0.5) * 0.3) * smoothstep(0.035, 0.075, h) * smoothstep(0.17, 0.05, dp));
    sn = max(sn, smoothstep(0.024, 0.010, dp + (nS - 0.5) * 0.02) * smoothstep(0.06, 0.08, h));
    vec3 snowC = mix(mix(vec3(0.62, 0.71, 0.80), sc, uWarm), vec3(0.98, 0.98, 0.97), tone);   // Schatten #9FB4CC
    // Geröllhalden am Fuß, unter den Rinnen
    float scree = smoothstep(0.070, 0.040, h + (nS - 0.5) * 0.03) * (0.6 + 0.4 * smoothstep(0.3, 0.5, sA));
    vec3 grit = mix(vec3(0.50, 0.52, 0.55), vec3(0.74, 0.71, 0.66), tone) * (0.86 + 0.28 * noise(vec2(az * 300.0, h * 260.0)));
    rock = mix(rock, grit, scree * 0.8);
    vec3 c1 = mix(rock, snowC, sn * (1.0 - scree));
    c1 = tod(c1 * mix(vec3(1.0), lc, tone));
    // Waldgrenze: Latschen und Nadelwald als Rauschen
    float tl = 0.034 + (nS - 0.5) * 0.03 + 0.008 * noise(vec2(az * 160.0, 2.0));
    float forest = smoothstep(tl + 0.004, tl - 0.004, h + 0.01 * smoothstep(0.4, 0.6, sA));
    vec3 pine = mix(vec3(0.10, 0.24, 0.18), vec3(0.20, 0.36, 0.24), noise(vec2(az * 240.0, h * 200.0)));
    c1 = mix(c1, tod(pine * mix(sc * 0.9, lc, 0.4 + 0.5 * tone)), forest);
    c1 += nw * sn * (0.25 + tone) * vec3(0.14, 0.18, 0.30);                   // Mondschnee
    c1 = mix(c1, c1 * vec3(0.78, 0.66, 0.96), uDusk * 0.45);                  // Gipfel abends violett
    c1 = mix(c1, haze, 0.12 + 0.30 * (1.0 - smoothstep(0.0, 0.12, h)));      // Dunst zwischen den Ebenen
    col = mix(col, c1, smoothstep(H1 + e, H1 - e, h));
  }

  // 2) grüne Vorberge am Fuß der Gipfel (fern, leicht bläulich)
  float H2 = 0.006 + 0.045 * fbm(vec2(az * 3.6 + 2.0, 6.0)) + 0.004 * pines(az * 240.0, 6.0);
  if(h < H2 + e){
    float t2 = fbm(vec2(az * 14.0, h * 40.0));
    vec3 c2 = mix(vec3(0.12, 0.29, 0.20), vec3(0.50, 0.68, 0.22), smoothstep(0.5, 0.68, t2));
    c2 = tod(c2 * mix(sc * 0.9, lc, 0.45 + 0.4 * t2));
    c2 = mix(c2, haze, 0.32);
    col = mix(col, c2, smoothstep(H2 + e, H2 - e, h));
  }

  // Nebelbänder an den Hängen: morgens deutlich, abends leichter Dunst, tagsüber nicht
  float fogW = uDawn * 0.8 + uDusk * 0.3;
  if(fogW > 0.01 && h < 0.14){
    float fb = smoothstep(0.48, 0.72, fbm(vec2(az * 3.5 + uTime * 0.008, h * 18.0 + 2.0))) * smoothstep(0.13, 0.05, h) * smoothstep(-0.005, 0.02, h);
    col = mix(col, mix(haze, vec3(1.0, 0.92, 0.90), 0.4) * (0.55 + 0.45 * uDay), fb * fogW * 0.75);
  }

  // 3) Seitenhänge: links bis ans Dorf, rechts vor dem Massiv; dunkler Nadelwald mit frischen Laub- und Wiesenflecken
  float left = step(az, 0.0);
  float HL = -0.01 + 0.32 * smoothstep(0.74, 1.55, -az) * (0.72 + 0.55 * fbm(vec2(az * 2.4 + 3.0, 1.0)));
  float HR = -0.01 + 0.40 * smoothstep(1.46, 1.90, az) * (0.72 + 0.55 * fbm(vec2(az * 2.2 + 9.0, 2.0)));
  float H3 = mix(HR, HL, left) + 0.006 * pines(az * 190.0, 4.0);
  if(h < H3 + e){
    float t = fbm(vec2(az * 10.0, h * 16.0));
    float patchy = smoothstep(0.44, 0.58, fbm(vec2(az * 7.0 + 5.0, h * 11.0 - az * 4.0 * (left * 2.0 - 1.0))));
    float tuft = noise(vec2(az * 260.0, h * 190.0));
    vec3 conifer = mix(vec3(0.08, 0.22, 0.15), vec3(0.15, 0.34, 0.23), t);           // #1F4A33
    vec3 fresh = mix(vec3(0.46, 0.66, 0.19), vec3(0.62, 0.77, 0.30), t);             // #7DAE34 bis #9CC24A
    vec3 c3 = mix(conifer, fresh, patchy * (0.65 + 0.35 * smoothstep(H3 - 0.02, H3 - 0.22, h)));
    c3 *= 0.86 + 0.24 * tuft;
    float facing = mix(1.0 - sideSun, sideSun, left);                                // zur Sonne gewandte Flanke
    float lit3 = 0.35 + 0.65 * facing;
    c3 = tod(c3 * mix(sc * 0.85, lc * 1.08, lit3));
    c3 = mix(c3, c3 * vec3(0.78, 0.62, 0.86), uDusk * 0.5 * (1.0 - facing));
    c3 = mix(c3, haze, 0.06 + 0.16 * (1.0 - smoothstep(0.0, 0.08, h)));
    col = mix(col, c3, smoothstep(H3 + e, H3 - e, h));
  }

  // 4) linkes Ufer: Wiesenstreifen und kleines Dorf mit hellen Häusern
  float vill = smoothstep(-1.34, -1.24, az) * smoothstep(-0.86, -0.97, az);
  float meadowH = vill * (0.010 + 0.006 * noise(vec2(az * 40.0, 3.0)));
  if(h < meadowH){
    vec3 m = mix(vec3(0.50, 0.70, 0.22), vec3(0.62, 0.78, 0.30), noise(vec2(az * 90.0, h * 400.0)));
    col = mix(tod(m * lc), haze, 0.18);
  }
  float vx = az * 120.0, vi = floor(vx), vf = fract(vx);
  float hv = hash(vec2(vi, 3.7));
  float hh = 0.004 + 0.008 * hash(vec2(vi, 8.1));
  float house = vill * step(0.35, hv) * step(0.2, vf) * step(vf, 0.8) * step(h, hh);
  if(house > 0.0){
    vec3 wall = mix(vec3(0.96, 0.93, 0.86), vec3(0.98, 0.88, 0.76), hash(vec2(vi, 5.5)));
    vec3 hc = mix(tod(wall * lc), tod(vec3(0.52, 0.30, 0.24) * lc), step(hh * 0.68, h));
    float lamp = step(0.80, hash(vec2(vi, 1.3))) * step(h, hh * 0.6) * step(hh * 0.2, h);
    hc += nightW() * lamp * vec3(1.0, 0.70, 0.34) * 1.3;
    col = mix(hc, haze, 0.12);
  }

  // 5) Dunst über der Wasserlinie, ferne Hänge heller und bläulicher
  col = mix(col, mix(haze, vec3(1.0, 0.86, 0.86), 0.3 * uDawn), smoothstep(0.03, 0.0, h) * 0.30);
  return col;
}
// Nadelbäume im Vordergrund: gestufte Fichtenkronen, dunkelgrün statt schwarz; nur unten im Fensterausschnitt
vec4 foreground(float az, float h){
  if(h > -0.05) return vec4(0.0);
  float K = 9.0, ci = floor(az * K), a = 0.0, sun = 0.0;
  for(int j = -1; j <= 1; j++){
    float i = ci + float(j);
    float hs = hash(vec2(i, 21.7));
    float cx = (i + 0.2 + 0.6 * hash(vec2(i, 4.4))) / K;
    float on = step(0.22, hs) * step(0.55, abs(cx)) * step(abs(cx), 1.65);
    float top = -0.26 + 0.20 * hash(vec2(i, 9.9));
    float y = top - h;
    float tier = fract(y * 17.0 + hs * 3.0);
    float w = y * 0.36 * (0.62 + 0.38 * tier * tier) + 0.003 + 0.004 * noise(vec2(h * 160.0, i));
    float dx = az - cx;
    float m = on * step(0.0, y) * smoothstep(w + 0.003, w - 0.003, abs(dx));
    if(m > a){ a = m; sun = smoothstep(-0.3 * w, w, dx * (lightAz() > cx ? 1.0 : -1.0)) * (0.6 + 0.4 * tier); }
  }
  vec3 c = mix(vec3(0.05, 0.13, 0.09), vec3(0.12, 0.25, 0.15), sun) * mix(vec3(1.0), litCol(), 0.6);
  return vec4(tod(c), a * 0.97);
}
void main(){
  vec3 dir = normalize(vDir);
  float az = atan(dir.x, -dir.z);
  float h = dir.y / max(length(dir.xz), 0.0001);
  bool wet = h < 0.0;
  // Wasser: dieselbe Landschaft gespiegelt abfragen, damit der Shader sie nur einmal enthält
  float d = max(-h, 0.0);
  float dist = 1.0 / (d + 0.025);
  float r = wet ? fbm(vec2(az * dist * 2.2, dist * 7.0) + vec2(uTime * 0.04, uTime * 0.11)) : 0.5;
  float qa = wet ? az + (r - 0.5) * 0.02 : az;
  float qh = wet ? max(d * (1.0 + (r - 0.5) * 0.4) + (r - 0.5) * 0.008, 0.0) : h;
  vec3 col = above(qa, qh);
  float nw = nightW(), dayOnly = uDay * (1.0 - uWarm);
  if(wet){
    float k = smoothstep(0.0, 0.5, d);
    vec3 turq = mix(vec3(0.10, 0.71, 0.67), vec3(0.12, 0.62, 0.63), k);          // #19B5AA nahe Ufer, #1E9FA0 draußen
    vec3 deep = mix(vec3(0.02, 0.05, 0.10), turq, uDay);
    deep = mix(deep, vec3(0.42, 0.58, 0.68), uDawn * 0.55);
    deep = mix(deep, vec3(0.34, 0.24, 0.40), uDusk * 0.6);
    float refl = mix(0.50, 0.16, k);
    refl = mix(refl, mix(0.72, 0.40, k), max(uWarm, nw));
    col = mix(deep, col * mix(vec3(1.0), vec3(0.80, 1.02, 1.0), dayOnly), refl);
    // ruhige Wellenbänder und helle Glanzlichter
    float band = smoothstep(0.52, 0.70, noise(vec2(az * 2.5, dist * 0.8 + uTime * 0.02)));
    col += dayOnly * band * vec3(0.10, 0.14, 0.13) * smoothstep(0.015, 0.15, d);
    col += dayOnly * smoothstep(0.64, 0.80, r) * 0.16 * (1.0 - 0.6 * k);
    // ziehende Wolkenschatten (eigenes, grobes Muster auf der Wasserfläche)
    float cs = noise(vec2(az * dist * 0.35 + uTime * 0.03, dist * 0.35)) * 0.6 + noise(vec2(az * dist * 0.9 - uTime * 0.02, dist * 0.9)) * 0.4;
    col *= 1.0 - 0.16 * smoothstep(0.55, 0.72, cs) * dayOnly * smoothstep(0.03, 0.15, d);
    // Sonnenspur morgens und abends, Mondspur nachts
    float sa = az - uSunAz;
    col += uWarm * exp(-sa * sa * 14.0) * smoothstep(0.50, 0.72, r) * mix(vec3(1.0, 0.78, 0.62), vec3(1.0, 0.60, 0.28), uDusk) * 0.6 * (1.0 - 0.6 * k);
    float ma = az - MOON_AZ;
    col += nw * exp(-ma * ma * 30.0) * smoothstep(0.46, 0.66, r) * vec3(0.55, 0.62, 0.78) * 0.7 * (1.0 - 0.5 * k);
  }
  // Morgennebel über dem See
  float mist = (uDawn + 0.3 * uDusk) * smoothstep(0.07, 0.0, abs(h + 0.012)) * (0.40 + 0.60 * noise(vec2(az * 5.0 + uTime * 0.015, h * 28.0)));
  col = mix(col, vec3(0.98, 0.90, 0.88) * (0.5 + 0.5 * uDay), mist * 0.6);
  vec4 fg = foreground(az, h);
  col = mix(col, fg.rgb, fg.a);
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;   // feines Korn gegen Farbstufen
  gl_FragColor = vec4(col, 1.0);
}`;
