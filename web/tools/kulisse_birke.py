# A3: die Birke links als echtes 3D-Objekt, aus dem Originalgemälde geschnitten (Winter: kahle, verschneite Äste).
#   <jahreszeit>_birke_aeste.webp  Atlas der Aststücke (RGBA, Gemäldeauflösung, Ränder ausgeblutet)
#   <jahreszeit>_birke_rinde.webp  Stamm und Hauptäste (Farben über den Rand fortgesetzt), für die Röhren
#   <jahreszeit>_birke.json        Stücke (Bildlage, Atlasfeld, Tiefe der vier Ecken, Wind) und Röhren (Linien mit Radius, Tiefe)
# Zerlegung (kulisse_teile.zerlegen): das Astwerk wird entlang zusammenhängender Astabschnitte geteilt, Abschnitt für Abschnitt
# im geodätischen Abstand vom Stamm. Die Schnitte laufen quer über die dünnen Äste, nie als Kachelkante. Jedes Stück reicht 2 px in
# seine Nachbarn (keine Risse beim Auseinanderlaufen). Tiefe: jeder Ast bekommt eine eigene Neigung nach vorn oder hinten, die
# Zweige erben sie mit kleiner Abweichung; so liegt die Krone ≈ 3 m tief und die Äste bleiben in sich zusammenhängend.
# Die Weltlage rechnet web/src/seewelt/birke.js aus Bildlage und Tiefe; vom Bezugspunkt aus deckt sich alles mit dem Gemälde.
# Aufruf: web/tools/.venv/bin/python -I web/tools/kulisse_birke.py --jahreszeit winter [--pruefbilder DIR] [--quelle DIR] [--ausgabe DIR]
# Mit Laub (Sommer, Frühling, Herbst): eigene Linien und Kronenumriss (LEAF_LINES, CROWN_POLY), Stücke = Blätterbüschel (laub).
import sys, os, json, argparse, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from aussicht_tiefe import dilate   # noqa: E402
from kulisse_platten import load, clump_map, push_pull, gray, PW, PH, HERE, SEASONS   # noqa: E402
from kulisse_teile import zerlegen, label   # noqa: E402

STEP = 38             # Länge eines Aststücks entlang des Astes (Pixel geodätisch)
HALF_DEPTH = 1.5      # halbe Kronentiefe (m)
SLOPE = 0.0048        # größte Neigung eines Astes nach vorn/hinten (m je Pixel Astlänge)
OVERLAP = 2           # so weit reicht jedes Stück in seine Nachbarn (Pixel)
PAD = 4               # Rand je Atlasfeld


def pack(sizes, width):
    order = sorted(range(len(sizes)), key=lambda i: -sizes[i][1])
    pos = [None] * len(sizes); x = y = rowh = 0
    for i in order:
        w, h = sizes[i]
        if x + w > width: x = 0; y += rowh; rowh = 0
        pos[i] = (x, y); x += w; rowh = max(rowh, h)
    return pos, y + rowh


def depths(lab, parent, dist, lines, rng):
    """Tiefe (m, + = weiter weg) je Astpixel: Wurzelstücke beginnen in der Tiefe der Röhre, an der sie hängen; jedes Stück hat eine
    Neigung (m je Pixel), Kinder erben sie mit kleiner Abweichung. Begrenzt auf ±HALF_DEPTH."""
    n = lab.max()
    slope = np.zeros(n + 1); d0 = np.zeros(n + 1); g0 = np.zeros(n + 1)
    pts = np.concatenate([np.c_[p[:, :2], np.linspace(dz[0], dz[1], len(p))] for _, p, dz in lines])
    ys, xs = np.nonzero(lab)
    gmin = np.full(n + 1, np.inf); at = np.zeros((n + 1, 2))
    for y, x in zip(ys, xs):
        l = lab[y, x]
        if dist[y, x] < gmin[l]: gmin[l] = dist[y, x]; at[l] = (x, y)
    order = np.argsort(gmin[1:]) + 1
    for l in order:
        p = parent[l]
        if p == 0:
            k = np.argmin(((pts[:, :2] - at[l]) ** 2).sum(1))
            d0[l] = pts[k, 2]; slope[l] = rng.uniform(-SLOPE, SLOPE)
        else:
            d0[l] = d0[p] + slope[p] * (gmin[l] - g0[p]); slope[l] = np.clip(slope[p] + rng.normal(0, SLOPE * 0.4), -SLOPE, SLOPE)
        g0[l] = gmin[l]
    out = np.zeros(lab.shape)
    m = lab > 0
    out[m] = np.clip(d0[lab[m]] + slope[lab[m]] * (dist[m] - g0[lab[m]]), -HALF_DEPTH, HALF_DEPTH)
    return out


def laub(img, mask, foot, lines, rng):
    """Laubkrone: je Blätterbüschel (helle Flächen, durch dunkle Lücken getrennt) ein Stück, so verlaufen die Schnitte an gemalten
    Umrissen. Jedes Büschel hat eine eigene Tiefe: Kuppelform der Krone, helle (angestrahlte) weiter vorn, dazu etwas Streuung;
    über Stamm und Ästen liegende Büschel vor der Röhre. Liefert Marken, Tiefe (m) und Abstand von den Ästen (Pixel, für den Wind)."""
    lab, _ = clump_map(img, mask, 0, mask.shape[1])
    lab = lab * mask
    rest, _ = label(mask & (lab == 0))
    lab = np.where(rest > 0, rest + lab.max(), lab)
    used, lab = np.unique(lab, return_inverse=True)
    lab = lab.reshape(mask.shape).astype(np.int32) + (0 if used[0] == 0 else 1)
    n = lab.max()
    ys, xs = np.nonzero(mask)
    l = lab[ys, xs]
    cnt = np.maximum(np.bincount(l, minlength=n + 1), 1)
    mean = lambda v: np.bincount(l, v, minlength=n + 1) / cnt
    cx, cy, lum = mean(xs), mean(ys), mean(gray(img)[ys, xs])
    rx, ry = np.ptp(xs) / 2, np.ptp(ys) / 2
    dome = np.sqrt(np.clip(1 - ((cx - (xs.min() + rx)) / rx) ** 2 - ((cy - (ys.min() + ry)) / ry) ** 2, 0, 1))
    lo, hi = np.percentile(lum[1:], [5, 95])
    lit = np.clip((lum - lo) / max(hi - lo, 1), 0, 1)
    d = 0.9 - 1.0 * dome - 1.0 * lit + rng.normal(0, 0.2, n + 1)
    pts = np.concatenate([np.c_[p[:, :2], np.linspace(dz[0], dz[1], len(p))] for _, p, dz in lines])
    near = np.array([np.argmin((pts[:, 0] - x) ** 2 + (pts[:, 1] - y) ** 2) for x, y in zip(cx, cy)])
    on_tube = np.bincount(l, foot[ys, xs].astype(float), minlength=n + 1) > 0
    front = np.full(n + 1, np.inf)
    for k in np.nonzero(on_tube)[0]:
        sel = (l == k) & foot[ys, xs]
        front[k] = min(pts[np.argmin((pts[:, 0] - x) ** 2 + (pts[:, 1] - y) ** 2), 2] for x, y in zip(xs[sel], ys[sel])) - 0.3
    d = np.clip(np.minimum(d, front), -HALF_DEPTH, HALF_DEPTH)
    dist = np.hypot(pts[near, 0] - cx, pts[near, 1] - cy)
    return lab, d[lab] * mask, dist[lab] * mask


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--jahreszeit', required=True, choices=list(SEASONS))
    p.add_argument('--quelle', default=os.path.join(HERE, '../../../../../Aussicht/neu'))
    p.add_argument('--ausgabe', default=os.path.join(HERE, '../public/aussicht/kulisse'))
    p.add_argument('--modell', default=os.path.join(HERE, '.modell/depth_anything_v2_small.onnx'))
    p.add_argument('--pruefbilder')
    o = p.parse_args()
    rng = np.random.default_rng(31)
    img, mk = load(o.jahreszeit, o.quelle, o.modell, 'links')
    birch, foot, lines = mk['birch'], mk['foot'], mk['lines']
    # Arbeitsausschnitt um die Birke
    ys, xs = np.nonzero(dilate(birch, 20))
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    B = birch[y0:y1, x0:x1]; F = foot[y0:y1, x0:x1]; I = img[y0:y1, x0:x1]
    lines_px = [(nm, pts - np.array([x0, y0, 0]), dz) for nm, pts, dz in lines]
    if mk.get('leafy'):
        bark_m = mk['bark']
        branches = B & ~bark_m[y0:y1, x0:x1]                 # Laub über Stamm und Ästen gehört zu den Stücken, nicht zur Röhre
        lab, D, dist = laub(mk['ref'][y0:y1, x0:x1], branches, F, lines_px, rng)
    else:
        bark_m = foot & birch
        branches = B & ~F
        lab, parent, dist = zerlegen(branches, dilate(F, 1) & B, STEP)
        lab[~np.isfinite(dist)] = 0
        # Stücke ohne Verbindung zum Stamm (zerlegen lässt sie weg): je eigenes Stück, Tiefe wie das nächste Nachbarstück
        lone, nl = label(branches & (lab == 0))
        n0 = lab.max()
        lab[lone > 0] = lone[lone > 0] + n0
        parent = np.r_[parent, np.zeros(nl, np.int64)]
        dist = np.where(np.isfinite(dist), dist, 0)
        D = depths(lab, parent, dist, lines_px, rng)
    n = lab.max()
    # Atlas
    sizes, boxes, keep = [], [], []
    for l in range(1, n + 1):
        yy, xx = np.nonzero(lab == l)
        if yy.size < 6: continue
        bx = (max(0, xx.min() - PAD), max(0, yy.min() - PAD), min(B.shape[1], xx.max() + 1 + PAD), min(B.shape[0], yy.max() + 1 + PAD))
        boxes.append(bx); sizes.append((bx[2] - bx[0], bx[3] - bx[1])); keep.append(l)
    AW = 2048
    pos, AH = pack(sizes, AW)
    AH = int(np.ceil(AH / 4) * 4)
    atlas = np.zeros((AH, AW, 4))
    pieces = []
    outline = dilate(B, 1)                                   # weicher Rand der gemalten Äste gehört dazu
    for l, (bx0, by0, bx1, by1), (ax, ay) in zip(keep, boxes, pos):
        sl = (slice(by0, by1), slice(bx0, bx1))
        own = lab[sl] == l
        m = (dilate(own, OVERLAP) & outline[sl]) | own        # 2 px in die Nachbarn und die Röhre, 1 px weicher Umriss
        a = np.asarray(Image.fromarray(m.astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float64)
        col = push_pull(I[sl], m, 6)
        h, w = m.shape
        atlas[ay:ay + h, ax:ax + w, :3] = col; atlas[ay:ay + h, ax:ax + w, 3] = a
        # Tiefe als Ebene über das Stück (kleinste Quadrate), an den vier Ecken des Feldes
        py, px = np.nonzero(own)
        A = np.c_[np.ones(py.size), px, py]
        coef = np.linalg.lstsq(A, D[sl][own], rcond=None)[0] if py.size >= 3 else np.array([D[sl][own].mean(), 0, 0])
        corners = [(0, h), (w, h), (w, 0), (0, 0)]                 # unten links, unten rechts, oben rechts, oben links (Bild y nach unten)
        dz = [float(np.clip(coef[0] + coef[1] * cx + coef[2] * cy, -HALF_DEPTH - 0.3, HALF_DEPTH + 0.3)) for cx, cy in corners]
        X0, Y0 = x0 + bx0, y0 + by0
        g = float(dist[sl][own].mean())
        pieces.append({'r': [round(X0 / PW, 6), round(1 - (Y0 + h) / PH, 6), round((X0 + w) / PW, 6), round(1 - Y0 / PH, 6)],
                       'a': [int(ax), int(AH - ay - h), int(ax + w), int(AH - ay)], 'dz': [round(d, 3) for d in dz], 'g': round(g, 1)})
    atlas[..., :3] = push_pull(atlas[..., :3], atlas[..., 3] > 0, 4)
    # Rinde: Ausschnitt um die Röhren, Farben aus den Rindenpixeln nach aussen fortgesetzt
    fy, fx = np.nonzero(dilate(foot, 10))
    ry0, ry1, rx0, rx1 = fy.min(), fy.max() + 1, fx.min(), fx.max() + 1
    bark = bark_m[ry0:ry1, rx0:rx1]
    rinde = push_pull(img[ry0:ry1, rx0:rx1], bark, 40)
    assert len(pieces) > 50 and AH <= 2048, (len(pieces), AH)
    # Selbstprüfung: jedes Astpixel ausserhalb der Röhren liegt in einem Stück; Atlasfelder überlappen nicht
    assert ((lab > 0) == branches).all()
    rects = [(ax, ay, ax + w, ay + h) for (ax, ay), (w, h) in zip(pos, sizes)]
    for k, a in enumerate(rects):
        for b in rects[k + 1:]:
            assert a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1], 'Atlasfelder überlappen'
    gmax = max(pc['g'] for pc in pieces)
    for pc in pieces: pc['g'] = round(pc['g'] / gmax, 3)          # 0 am Stamm … 1 an den äussersten Spitzen (für den Wind)
    js = {'atlas': [AW, AH], 'rinde': [float(rx0 / PW), float(1 - ry1 / PH), float(rx1 / PW), float(1 - ry0 / PH)], 'stuecke': pieces,
          'linien': [{'name': nm, 'dz': list(dz), 'p': [[round(float(x) / PW, 6), round(1 - float(y) / PH, 6), round(float(r) / PW, 6)] for x, y, r in pts]}
                     for nm, pts, dz in lines]}
    save = lambda a, name, d=o.ausgabe, **kw: Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(f'{d}/{name}', **kw)
    pre = f'{o.jahreszeit}_birke'
    save(atlas, pre + '_aeste.webp', quality=90, method=6, alpha_quality=100, exact=True)
    save(rinde, pre + '_rinde.webp', quality=88, method=6)
    with open(f'{o.ausgabe}/{pre}.json', 'w') as fh: json.dump(js, fh, separators=(',', ':'))
    print(f'Stücke {len(pieces)}  Atlas {AW}×{AH}  Rinde {rinde.shape[1]}×{rinde.shape[0]}  Tiefe {D[lab > 0].min():.2f}…{D[lab > 0].max():.2f} m')
    for nm in ('_aeste.webp', '_rinde.webp', '.json'): print(pre + nm, os.path.getsize(f'{o.ausgabe}/{pre}{nm}') // 1024, 'KB')
    if o.pruefbilder:
        d = o.pruefbilder; os.makedirs(d, exist_ok=True)
        pal = np.random.default_rng(1).integers(60, 255, (n + 1, 3)); pal[0] = 0
        ov = I * 0.35
        ov[lab > 0] = I[lab > 0] * 0.3 + pal[lab[lab > 0]] * 0.7
        ov[F] = [255, 250, 240]
        save(ov, f'{o.jahreszeit}_birke_stuecke.png', d)
        dv = I * 0.3
        t = (D + HALF_DEPTH) / (2 * HALF_DEPTH)
        dv[lab > 0] = np.stack([t * 255, 80 + 0 * t, (1 - t) * 255], -1)[lab > 0]
        save(dv, f'{o.jahreszeit}_birke_tiefe.png', d)
        save(atlas[..., :3] * (atlas[..., 3:] / 255) + 40 * (1 - atlas[..., 3:] / 255), f'{o.jahreszeit}_birke_atlas.jpg', d, quality=85)


if __name__ == '__main__':
    main()
