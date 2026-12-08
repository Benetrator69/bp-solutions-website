# A3: Bilder der 3D-Kulisse je Jahreszeit und Fenster aus dem Originalgemälde (3612 × 1742).
#   <jahreszeit>_<seite>_platte.webp  Hintergrund ohne nahe Dinge über den ganzen Halbraum (az −π…0 links, 0…π rechts, TEX_COLS):
#                                     im Bildbereich das Gemälde mit gefüllten Löchern, jenseits davon fortgesetzt aus Stücken desselben
#                                     Stoffs in derselben Zeilenlage (kulisse_teile.fortsetzen). Alpha = 0 Himmel, 255 Hang/See.
#   <jahreszeit>_<seite>_nah.webp     Gemälde im Bildbereich RANGE, nur die unteren NEAR_TOP; Farben über die Umrisse hinaus fortgesetzt
#                                     (keine hellen Säume). Alpha = Ebene: 255 vorn, 191 Mitte, 128 hinten (geschachtelt: jede hintere
#                                     Ebene reicht unter die vorderen), 64 Boot, 0 nichts.
#   <jahreszeit>_<seite>_nah.json     Stücke der nahen Ebenen für die Fortsetzung jenseits des Bildbereichs (Ränder entlang dunkler
#                                     Umrisse) und ihre Plätze (Spalte, Maßstab, Abstand), fest ausgewürfelt.
# Die Birke (links) schneidet kulisse_birke.py aus; hier wird nur ihr Platz in der Platte gefüllt und aus den Büschen genommen.
# Aufruf: web/tools/.venv/bin/python -I web/tools/kulisse_platten.py --jahreszeit winter --seite links|rechts [--pruefbilder DIR]
#   [--quelle DIR] [--ausgabe DIR]   (Standard: Aussicht/neu neben room3d, web/public/aussicht/kulisse)
# shortcut: Masken-Regeln (LINES, BIRCH_BOX, CROWN, BOOT, Quellbereiche) sind am Winterbild abgelesen; für die anderen Jahreszeiten
# je Bild prüfen und ergänzen.
import sys, os, json, argparse, numpy as np, onnxruntime as ort
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from aussicht_tiefe import FILES, water_mask, tiefe, dilate, erode, reconstruct, SKY_FAR, SKY_ROWS, LAKE_ROW   # noqa: E402
from kulisse_teile import box, blur, label, naht_quer, fortsetzen, tiefpass_angleichen   # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
# Masken-Regeln, Röhrenlinien und Quellbereiche sind nur für diese Gemälde abgelesen; jede weitere Jahreszeit braucht eigene Werte
# (sonst entstünde stillschweigend Unsinn), darum nimmt das Werkzeug nur diese an.
SEASONS = ('winter', 'sommer', 'fruehling', 'herbst')
# Sommer, Frühling, Herbst (mit Laub) sind pixelgleich gemalt, nur anders gefärbt: alle Masken kommen aus dem Herbstbild (Laub hebt
# sich dort am klarsten von Wald und See ab), so haben die drei dieselbe Geometrie.
LEAFY = ('sommer', 'fruehling', 'herbst')
PW, PH = 3612, 1742
RANGE = {'links': (0.0, 0.6), 'rechts': (0.39, 1.0)}   # echtes Gemälde je Fenster (Anteil der Breite), = RANGE in index.js
# Texturspalten der Platte in Gemäldepixeln: deckt den ganzen Halbraum (az −π…0 bzw. 0…π, = TEX_COLS in index.js)
TEX_COLS = {'links': (-1783, 2864), 'rechts': (715, 5363)}
NEAR_TOP = {'links': 0.68, 'rechts': 0.46}             # nah.webp: Höhe ab unten (v), = NEAR_TOP in index.js
NEAR_BELOW = 200                                        # nah.webp: so viele Zeilen unter dem Gemälde (senkrecht gespiegelt), = NEAR_BELOW
CODES = (255, 191, 128)                                 # Alpha der Ebenen vorn, Mitte, hinten (= LAYER_A in index.js)
BOAT_CODE = 64
# Baumstamm mit Herz und Schneezunge (rechts): Gemäldespalten, in denen oberhalb eines dunklen Wegs zwischen diesen Zeilen alles auf
# der hinteren Ebene liegt
LOG_COLS, LOG_SEAM = (2780, 3612), (1265, 1330)
LEAF_LOG_SEAM = (1335, 1395)     # mit Laub auch der Kiesweg hinten: ein Schnitt darin klafft von nah als Schlitz, im Buschwerk nicht
# Schneezunge: Löcher darin schließen (Zeilen, Spalten) und rechts schräg entlang des Buschrands auslaufen lassen (Spalte bei Zeile
# TONGUE_END[1], 1 Spalte je Zeile), sonst ragen dünne Balken ins Wasser. Rechts der Startansicht (bis Spalte 1856)
TONGUE_FILL, TONGUE_END = ((1180, 1300), (3200, 3612)), (3455, 1215)
SEAMS = (0.55, 0.22)                                    # Schnitte vorn|Mitte und Mitte|hinten: Anteil zwischen Buschoberkante und Bildunterkante
# Birke, in Gemäldepixeln (x, y von oben), am Winterbild abgelesen und von trace() nachgeführt: Stämme und Hauptäste als Röhren.
# (Name, Punkte vom Fuß zur Spitze, Tiefenversatz m am Anfang und Ende)
LINES = [
    ('stamm_rechts', [(915, 1500), (945, 1370), (978, 1260), (995, 1180), (990, 1090), (982, 1000), (970, 940), (958, 880),
                      (946, 820), (932, 760), (920, 700)], (0.0, 0.5)),
    ('stamm_links', [(905, 1500), (880, 1380), (835, 1280), (785, 1200), (752, 1130), (727, 1060), (708, 1000), (692, 950)], (0.0, -0.6)),
    ('stamm_mitte', [(930, 1345), (905, 1290), (880, 1240), (855, 1190), (835, 1150)], (0.3, 0.8)),
    ('ast_links', [(718, 1110), (630, 1082), (530, 1052), (430, 1042), (340, 1050)], (-0.4, -1.0)),
    ('ast_oben', [(968, 935), (870, 856), (780, 810), (680, 770)], (0.4, -0.3)),
    ('ast_rechts', [(1005, 1118), (1090, 1062), (1160, 1036), (1230, 1026), (1310, 1042)], (0.2, 0.9)),
]
# Belaubte Birke: Stämme und Hauptäste (x, y, halbe Breite), am Herbstbild abgelesen; sichtbar nur zwischen dem Laub
LEAF_LINES = [
    ('stamm_rechts', [(906, 1500, 24), (925, 1403, 24), (946, 1339, 22), (964, 1296, 21), (986, 1239, 18), (999, 1189, 15),
                      (1006, 1131, 13), (1004, 1074, 11), (993, 1024, 9), (980, 974, 8), (970, 931, 7), (964, 867, 4), (955, 805, 3)], (0.0, 0.5)),
    ('stamm_links', [(902, 1500, 20), (911, 1396, 19), (889, 1346, 19), (857, 1296, 18), (829, 1253, 17), (804, 1217, 15),
                     (782, 1189, 13), (761, 1160, 11), (743, 1131, 10), (725, 1096, 8), (707, 1060, 6), (695, 1035, 4)], (0.0, -0.6)),
    ('stamm_mitte', [(925, 1335, 8), (911, 1274, 8), (886, 1239, 7), (864, 1203, 5), (850, 1174, 3)], (0.3, 0.8)),
    ('ast_links', [(779, 1189, 8), (721, 1153, 7), (671, 1128, 5), (621, 1114, 3)], (-0.4, -1.0)),
    ('ast_oben', [(971, 949, 5), (936, 924, 4), (914, 896, 3)], (0.4, -0.3)),
    ('ast_rechts', [(1007, 1196, 8), (1043, 1160, 6), (1071, 1124, 5), (1100, 1081, 3)], (0.2, 0.9)),
]
# Umriss der Laubkrone (Gemäldepixel), mit wenig Luft: trennt sie vom Wald (Herbstflecken) und von den Büschen darunter
CROWN_POLY = [(858, 610), (920, 608), (1010, 632), (1015, 650), (1080, 662), (1105, 695), (1195, 712), (1232, 740), (1222, 750),
              (1165, 762), (1150, 792), (1155, 835), (1200, 850), (1265, 858), (1310, 878), (1300, 908), (1262, 928), (1245, 950), (1240, 975),
              (1305, 975), (1335, 1000), (1355, 1022), (1398, 1062), (1375, 1090), (1325, 1105), (1305, 1138), (1270, 1155),
              (1258, 1185), (1232, 1220), (1190, 1210), (1130, 1225), (1095, 1250), (1075, 1325), (1010, 1335), (940, 1270), (880, 1295),
              (790, 1285), (720, 1290), (665, 1305), (590, 1315), (515, 1305), (500, 1262), (465, 1245), (415, 1240), (395, 1202),
              (375, 1182), (378, 1138), (340, 1122), (335, 1088), (300, 1085), (296, 1040), (298, 1008), (328, 985), (392, 980),
              (418, 955), (415, 918), (445, 888), (450, 858), (488, 832), (545, 826), (580, 810), (628, 795), (640, 765),
              (652, 755), (700, 745), (752, 728), (752, 702), (798, 682), (800, 640)]
BIRCH_BOX = (0.07, 0.38, 0.12, 0.68)         # Birke: f von, f bis, v von, v bis
SHORE_STRIP = 22                             # Ufersaum über der ersten Seezeile (Pixel): Äste nur hindurch, wo sie darunter weiterlaufen
CROWN_SHIFT = (300, 189)                     # Quelle für den Hang hinter der Krone: so weit links und oben (Gemäldepixel, Gratneigung 0,63)
BOOT = (0.705, 0.735, 0.405, 0.445)          # Papierboot: f von, f bis, v von, v bis (nur der Rumpf, Wellenringe bleiben im See)
BOOT_RINGE = (0.69, 0.755, 0.395, 0.45)      # Ringe ums Boot: bleiben in der Platte, dienen aber nicht als Quelle
# Fortsetzung: Quellen nur aus Stoffen ohne Wahrzeichen. Hang nur bewaldet (links, Flanke vor dem Gipfel, rechts), See ohne
# Sonnenstreifen, Boot, Bojen; Himmel ohne Wolken. Gipfel, Taleinschnitt, Dorf, Birke, Boot und Baumstamm kommen nicht vor.
LAND_SRC = [(0.0, 0.42), (0.47, 0.62), (0.86, 1.0)]
GLITTER = (0.36, 0.50, 0.30, 0.52)           # Sonnenstreifen im See: f von, f bis, v von, v bis
VILLAGE = (0.69, 0.81, 0.50, 0.58)
# Nur mit Laub keine Quellen: der blasse ferne Kamm rechts (wiederholt sich sonst als Kachelband) und die einzeln gemalten Blätter im
# linken Hang (f von, f bis, v von, v bis); die Laubkrone selbst (CROWN_POLY)
LEAF_NOSRC = [(0.76, 0.945, 0.69, 0.80), (0.015, 0.047, 0.825, 0.86), (0.105, 0.145, 0.53, 0.72)]
# Himmelslinie jenseits des Gemäldes je Ende: (Zeile am Ziel, Weite) – Anstieg/Abfall weich, mit leichtem Wellen
SKYLINE = {('links', 'innen'): 430, ('rechts', 'innen'): 520, ('rechts', 'aussen'): 300}
# Schnitt der nahen Ebenen am Rand des Bildbereichs (Gemäldespalten von, bis je Anfang und Ende): ausserhalb der Spalten, die man
# vom Startplatz sieht (links 1724–2064, rechts 1516–1856), damit dort alles das Gemälde bleibt
CUT_ZONE = {'links': ((60, 240), (2098, 2158)), 'rechts': ((1418, 1498), (3372, 3552))}
SLAB_W = 230                                 # Breite der Stücke für die Fortsetzung der nahen Ebenen (Gemäldepixel)
RADII = (6.5, 9.0, 12.0)                     # Abstand der Ebenen vorn, Mitte, hinten (m), = RADII in index.js


def gray(img): return img @ np.array([0.299, 0.587, 0.114])


def resample(pts, step=6.0):
    p = np.array(pts, float); seg = np.linalg.norm(np.diff(p, axis=0), axis=1); s = np.r_[0, np.cumsum(seg)]
    t = np.linspace(0, s[-1], max(2, int(s[-1] / step) + 1))
    return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1)


def barkish(img):
    """Rinde und Schnee auf den Ästen: neutral bis warm (R nahe B oder darüber); Hang, Büsche, See sind deutlich blauer."""
    R, B = img[..., 0], img[..., 2]
    return (R - B > -22) & (gray(img) > 30)


def trace(img, pts, search=34, rmax=30):
    """Linie im Bild nachführen: quer zur Linie den zusammenhängenden Rindenlauf um die Mitte suchen, Mitte und halbe Breite übernehmen."""
    H, W = img.shape[:2]
    bark = barkish(img)
    p = resample(pts); out = []
    for i, c in enumerate(p):
        t = p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]; t /= np.linalg.norm(t); n = np.array([-t[1], t[0]])
        offs = np.arange(-search, search + 1)
        q = np.rint(c[None] + offs[:, None] * n[None]).astype(int)
        ok = (q[:, 0] >= 0) & (q[:, 0] < W) & (q[:, 1] >= 0) & (q[:, 1] < H)
        hit = np.zeros(offs.size, bool); hit[ok] = bark[q[ok, 1], q[ok, 0]]
        # zusammenhängender Lauf, der der Mitte am nächsten liegt (Lücken bis 9 px: dunkle Rindenflecken)
        idx = np.nonzero(hit)[0]
        if idx.size >= 3:
            runs = np.split(idx, np.nonzero(np.diff(idx) > 10)[0] + 1)
            r = min(runs, key=lambda r: np.abs(offs[r]).min())
            a, b = offs[r].min(), offs[r].max()
            out.append([*(c + n * (a + b) / 2), max(2.0, (b - a + 1) / 2)] if b - a >= 2 else [*c, np.nan])
        else:
            out.append([*c, np.nan])
    out = np.array(out)
    r = out[:, 2]; good = ~np.isnan(r)
    r[~good] = np.interp(np.nonzero(~good)[0], np.nonzero(good)[0], r[good]) if good.any() else 4.0
    k = np.ones(5) / 5
    for j in range(3):
        col = np.pad(out[:, j], 2, mode='edge'); out[:, j] = np.convolve(col, k, 'valid')
    out[:, 2] = np.minimum(out[:, 2], rmax)
    return out


def footprint(lines, shape, grow=0.0):
    """Fläche der Röhren im Bild (wie sie vom Bezugspunkt aus erscheinen), Radius um grow Pixel vergrößert."""
    im = Image.new('L', (shape[1], shape[0]), 0); d = ImageDraw.Draw(im)
    for pts in lines:
        for a, b in zip(pts[:-1], pts[1:]):
            r = (a[2] + b[2]) / 2 + grow
            d.line([tuple(a[:2]), tuple(b[:2])], fill=255, width=max(1, int(round(2 * r))))
            d.ellipse([a[0] - a[2] - grow, a[1] - a[2] - grow, a[0] + a[2] + grow, a[1] + a[2] + grow], fill=255)
        e = pts[-1]; d.ellipse([e[0] - e[2] - grow, e[1] - e[2] - grow, e[0] + e[2] + grow, e[1] + e[2] + grow], fill=255)
    return np.asarray(im) > 127


def traced_lines(img):
    return [(name, trace(img, pts), dz) for name, pts, dz in LINES]


def leaf_masks(img, dep, side, leaf):
    """Wie masks, für die Jahreszeiten mit Laub: img = Herbstbild, leaf = Pixel, die sich zwischen Sommer und Herbst verfärben (Laub,
    nicht Rinde). Birke: alles im Kronenumriss, was über dem See nicht Wasser und über dem Hang Herbstlaub ist, dazu die Röhren."""
    out = masks(img, dep, 'rechts')                       # Himmel, Wasser, Nahes
    near, lake_row = out['near'], out['lake_row']
    del out['boat']
    H, W = img.shape[:2]
    r = np.arange(H)[:, None]
    lines = [(nm, trunk_line(p), dz) for nm, p, dz in LEAF_LINES]
    foot = footprint([p for _, p, _ in lines], (H, W))
    poly = polygon(CROWN_POLY, (H, W))
    R, G, B = img[..., 0], img[..., 1], img[..., 2]
    glint = (R - B < 10) & (gray(img) > 115)
    cand = poly & np.where(r >= lake_row, (R - B > -45) & ~glint, (R - B > 30) & (R > G))
    strip = np.abs(r - (lake_row - SHORE_STRIP / 2)) <= SHORE_STRIP / 2 + 3      # heller Ufersaum: nur wo die Krone hindurchgeht
    under = dilate(cand[lake_row + 4:lake_row + 12], 5).any(0)
    sand = (R - B > 30) & (R - G <= 35) & (gray(img) > 125)                     # Sand am Ufer ist heller und weniger rot als Laub
    cand &= ~strip | (under[None, :] & ~sand)
    closed = erode(dilate(cand, 3), 3) & poly                                    # am Hang: eingeschlossene dunkle Lücken gehören dazu
    outside = reconstruct(~poly & ~closed, ~closed)
    crown = np.where(r >= lake_row + 4, cand, closed | (~outside & poly))
    lab, n = label(crown)
    cnt = np.bincount(lab.ravel(), minlength=n + 1); keep = cnt >= 250; keep[0] = False
    crown = keep[lab]
    bark = foot & ~leaf
    bottom = np.zeros((H, W), bool); bottom[-4:] = True
    plant = near & ~crown & ~bark
    body = reconstruct(bottom & plant, dilate(erode(plant, 2), 2) & plant)
    bushes = near & dilate(body, 3) & ~crown
    stem = bark & bushes
    bushes &= ~stem
    birch = crown | (foot & ~bushes)
    out.update(birch=birch, stem=stem, bushes=bushes, foot=foot, lines=lines, bark=bark & birch, leafy=True)
    return out


def polygon(pts, shape):
    im = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.asarray(im) > 127


def trunk_line(pts, step=6.0):
    p = np.array(pts, float); xy = resample(p[:, :2], step)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1))]
    return np.c_[xy, np.interp(np.linspace(0, s[-1], len(xy)), s, p[:, 2])]


def load(season, quelle, modell, side):
    """Gemälde der Jahreszeit (float) und seine Masken."""
    sess = ort.InferenceSession(modell, providers=['CPUExecutionProvider'])
    def painting(s):
        im = Image.open(os.path.join(quelle, FILES[s])).convert('RGB')
        assert im.size == (PW, PH), im.size
        return im
    def depth(im): return np.asarray(tiefe(sess, im)).astype(np.float64)
    arr = lambda im: np.asarray(im).astype(np.float64)
    src = painting(season)
    if season not in LEAFY: return arr(src), masks(arr(src), depth(src), side)
    ref, so = painting('herbst'), arr(painting('sommer'))
    img = arr(ref)
    if side != 'links': return arr(src), dict(masks(img, depth(ref), side), leafy=True, ref=img)
    leaf = (img[..., 0] - img[..., 1]) - (so[..., 0] - so[..., 1]) > 22
    return arr(src), dict(leaf_masks(img, depth(ref), side, leaf), ref=img)


def masks(img, dep, side):
    """Himmel, Wasser, Nahes und je Seite: links Birke (zusammenhängend mit den Röhren), Stamm im Busch, Büsche; rechts Boot, Ufer."""
    H, W = img.shape[:2]
    rows = (np.arange(H)[:, None] + 0.5) / H + np.zeros((1, W))     # 0 = oben
    v = 1 - rows
    f = np.zeros((H, 1)) + (np.arange(W)[None, :] + 0.5) / W
    a = dep / 255
    water = water_mask(img.astype(np.uint8), a)
    sky = (a >= SKY_FAR) & (rows < SKY_ROWS)
    sky = np.asarray(Image.fromarray(sky.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))) > 127
    below = rows > LAKE_ROW
    lake_row = int(np.nonzero(below[:, 0])[0][0])
    near = erode(dilate(below & ~water, 1), 1)
    bark = barkish(img)
    out = dict(sky=sky, water=water, below=below, lake_row=lake_row, near=near)
    bottom = np.zeros((H, W), bool); bottom[-4:] = True
    if side == 'links':
        lines = traced_lines(img)
        foot = footprint([p for _, p, _ in lines], (H, W))
        # Büsche: der blaue Blätterhaufen, der mit dem unteren Rand zusammenhängt; dünne Äste und Zweige fallen durch das Öffnen weg
        leaf = near & ~dilate(foot, 3)
        body = reconstruct(bottom & leaf, dilate(erode(leaf, 6), 6))
        bushes = near & dilate(body, 4)
        # Birke: neutrale bis warme Äste im Kronenbereich, die mit den Röhren zusammenhängen. Über dem Ufer nur Helles; durch den
        # hellen Ufersaum nur dort, wo direkt darunter Birke liegt (sonst wüchse sie am Saum entlang).
        x0, x1 = int(BIRCH_BOX[0] * W), int(BIRCH_BOX[1] * W); y0, y1 = int((1 - BIRCH_BOX[3]) * H), int((1 - BIRCH_BOX[2]) * H)
        box_m = np.zeros((H, W), bool); box_m[y0:y1, x0:x1] = True
        lum = gray(img)
        R, B = img[..., 0], img[..., 2]
        r = np.arange(H)[:, None]
        # über dem See: alles Nicht-Wasser im Kronenbereich ausser dem Blätterhaufen (auch die blassen, schattigen Zweige unten);
        # über dem Hang: helle oder rindenfarbene Äste, dazu ihre bläuliche Schattenseite direkt daneben (nicht der blaue Wald)
        lake_part = near & box_m & (r >= lake_row) & ~(body & ~foot)
        slope_part = bark & box_m & ~sky & (r < lake_row) & ((lum > 95) | (R - B > -15))
        slope_part |= dilate(slope_part, 2) & (B - R < 60) & ~sky & (r < lake_row) & box_m
        cand = lake_part | slope_part
        strip = np.abs(r - (lake_row - SHORE_STRIP / 2)) <= SHORE_STRIP / 2
        under = dilate(cand[lake_row:lake_row + 6], 3).any(0)
        over = dilate(cand[lake_row - SHORE_STRIP - 6:lake_row - SHORE_STRIP], 3).any(0)
        cand &= ~strip | (under & over)[None, :]
        birch = reconstruct(foot & cand, cand | (foot & box_m)) | (foot & ~bushes)
        # Aststücke ohne sichtbare Verbindung (Schattenseite verdeckt): dazu, wenn sie rindenfarben sind und nah an der Krone liegen
        lab, n = label(cand[y0:y1, x0:x1] & ~birch[y0:y1, x0:x1])
        if n:
            cnt = np.bincount(lab.ravel(), minlength=n + 1)
            brk = np.bincount(lab.ravel(), (bark & (lum > 60))[y0:y1, x0:x1].ravel(), minlength=n + 1)
            nearc = np.bincount(lab.ravel(), dilate(birch, 40)[y0:y1, x0:x1].ravel(), minlength=n + 1)
            low = np.bincount(lab.ravel(), np.broadcast_to(r >= lake_row - SHORE_STRIP, (H, W))[y0:y1, x0:x1].ravel(), minlength=n + 1)
            keep = (cnt >= 40) & (brk >= 0.3 * cnt) & (nearc > 0) & (low == cnt); keep[0] = False   # nur über dem See (am Hang: Schneeflecken)
            birch[y0:y1, x0:x1] |= keep[lab]
        birch = erode(dilate(birch, 1), 1) & (cand | foot)
        stem = foot & bark & bushes                     # Stamm zwischen den Büschen: gehört der Röhre, nicht dem Busch
        bushes &= ~birch & ~stem
        out.update(birch=birch, stem=stem, bushes=bushes, foot=foot, lines=lines)
    else:
        boat = (f > BOOT[0]) & (f < BOOT[1]) & (v > BOOT[2]) & (v < BOOT[3]) & near
        y0 = lake_row
        bushes = np.zeros((H, W), bool)
        bushes[y0:] = reconstruct(near[y0:] & bottom[y0:], near[y0:] & ~boat[y0:])
        out.update(boat=boat, bushes=bushes)
    return out


def clump_map(img, bushes, xa, xb):
    """Blätterbüschel in den Spalten xa…xb: helle Flächen (über dem örtlichen Mittel), durch dunkle Lücken getrennt, dann jedes
    Buschpixel dem nächsten Büschel zugeschlagen (Grenzen mitten in den Lücken). Liefert Marken (Ausschnitt) und Anzahl."""
    lum = blur(gray(img), 1, 1)
    bright = bushes[:, xa:xb] & (lum[:, xa:xb] > blur(lum, 12, 2)[:, xa:xb] + 4)
    lab, n = label(erode(dilate(bright, 1), 2))
    region = bushes[:, xa:xb]
    g = lab.copy()
    for _ in range(80):
        if not (region & (g == 0)).any(): break
        for sh in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            c = np.roll(g, sh, (0, 1)); take = (g == 0) & (c > 0) & region; g[take] = c[take]
    return g, n


def layers(img, bushes, side, c0, c1, rng):
    """Gestaffelte Ebenen der Büsche (geschachtelt: 1 vorn ⊂ 2 Mitte ⊂ 3 hinten), getrennt entlang dunkler Umrisse; am Rand des
    Bildbereichs entlang eines senkrechten dunklen Wegs beendet. Liefert Ebenen-Nummer je Pixel (0 = keine) und die Schnitte."""
    H, W = bushes.shape
    lum = blur(gray(img), 1, 1)
    cost = (lum / 255) ** 4 * 80 + 0.3                   # helle Blätter sehr teuer: Schnitte laufen durch dunkle Lücken
    has = bushes.any(0)
    top = np.where(has, np.argmax(bushes, 0), H)
    xs = np.arange(W)
    top = np.interp(xs, xs[has], top[has]).astype(np.int64)
    top_s = np.round(blur(top[None, :].astype(float), 25, 2)[0]).astype(np.int64)
    seams = []
    for frac in SEAMS:
        t = top_s + frac * (H - top_s)
        lo = np.clip(t - 110, top_s + 20, H - 30).astype(np.int64); hi = np.clip(t + 110, lo, H - 10).astype(np.int64)
        seams.append(naht_quer(cost, lo, hi, step=10, pen=1.5))
    r = np.arange(H)[:, None]
    lay = np.zeros((H, W), np.int64)
    lay[bushes] = 3
    lay[bushes & (r > seams[1][None, :])] = 2
    lay[bushes & (r > seams[0][None, :])] = 1
    # Blätterbüschel nicht zerschneiden: helle Büschel (durch dunkle Lücken getrennt) kommen ganz in die Ebene, in der ihr
    # Schwerpunkt liegt; so laufen die Kanten der vorderen Ebenen an gemalten Umrissen statt quer durch ein Blatt.
    xa, xb = max(0, c0 - 60), min(W, c1 + 60)
    sub = lay[:, xa:xb]
    g, n = clump_map(img, bushes, xa, xb)
    if n:
        flat = g.ravel()
        cnt = np.bincount(flat, minlength=n + 1)
        cy = np.bincount(flat, np.broadcast_to(np.arange(H)[:, None], g.shape).ravel(), minlength=n + 1) / np.maximum(cnt, 1)
        cx = np.bincount(flat, np.broadcast_to(np.arange(xb - xa)[None, :], g.shape).ravel(), minlength=n + 1) / np.maximum(cnt, 1)
        ci = np.clip(np.round(cx).astype(int), 0, xb - xa - 1) + xa
        want = np.where(cy > seams[0][ci], 1, np.where(cy > seams[1][ci], 2, 3)); want[0] = 0
        sel = g > 0
        sub[sel] = want[g[sel]]
        lay[:, xa:xb] = sub
    G = np.zeros((H, W), np.int64); G[:, xa:xb] = g
    gcx = np.r_[-1e9, (cx[1:] + xa)] if n else np.array([-1e9]); gcy = np.round(cy).astype(int) if n else np.array([0])
    # Rand des Bildbereichs: senkrechter Weg durch dunkle Lücken, 60–240 px innerhalb; außerhalb davon keine Ebenen
    cuts = {}
    for end, (xa, xb) in zip(('anfang', 'ende'), CUT_ZONE[side]):
        y_top = max(0, int(top[max(0, xa):min(W, xb)].min()) - 10)
        sub = cost[y_top:].T.copy()                           # Spalten × Zeilen
        path = naht_quer(sub, np.full(H - y_top, max(0, xa)), np.full(H - y_top, min(W - 1, xb)), step=3, pen=2.0)
        xcut = np.full(H, path[0]); xcut[y_top:] = path
        # ganze Büschel: eines gehört nach aussen, wenn sein Schwerpunkt jenseits des Wegs liegt (Kante folgt seinem Umriss)
        cols = np.arange(W)[None, :]
        beyond = cols < xcut[:, None] if end == 'anfang' else cols > xcut[:, None]
        c_out = (gcx < xcut[np.clip(gcy, 0, H - 1)]) if end == 'anfang' else (gcx > xcut[np.clip(gcy, 0, H - 1)])
        c_out[0] = False
        out_m = np.where(G > 0, c_out[G], beyond)
        lay[out_m] = 0
        cuts[end] = xcut
    lay[:, :c0 + 2] = 0; lay[:, c1 - 2:] = 0                # Texturrand des Nahen frei (der Sampler klemmt dort)
    return lay, seams, cuts, top


def push_pull(img, m, iters=40):
    """Farben ausserhalb der Maske aus den nächsten Maskenpixeln fortsetzen (gegen Säume beim Filtern)."""
    out, have = img.copy(), m.copy()
    for _ in range(iters):
        col = out * have[..., None]
        s = box(col, 2)
        n = box(have.astype(np.float64), 2)
        new = (n > 1e-6) & ~have
        if not new.any(): break
        out[new] = s[new] / n[new, None]
        have = have | new
    out[~have] = (img[m].mean(0) if m.any() else 128)
    return out


def fill_rows(img, hole, rows, region, nosrc, min_valid):
    """Löcher je Zeile aus gültigen Pixeln derselben Zeile spiegeln, von beiden Seiten, quer über das Loch überblendet (keine Naht an
    den Lochkanten). Liefert Zeilen ohne genug Quelle."""
    out = img.copy(); missing = []
    def mirrored(y, src, idx):
        n = src.size; p = idx % (2 * n)
        return img[y, src[np.where(p < n, p, 2 * n - 1 - p)]]
    for y in rows:
        h = hole[y] & region[y]
        if not h.any(): continue
        valid = np.nonzero(~hole[y] & region[y] & ~nosrc[y])[0]
        if valid.size < min_valid: missing.append(y); continue
        xs = np.nonzero(h)[0]
        starts = xs[np.r_[True, np.diff(xs) > 1]]; ends = xs[np.r_[np.diff(xs) > 1, True]] + 1
        for a, b in zip(starts, ends):
            right = valid[valid >= b]; left = valid[valid < a][::-1]
            fr = mirrored(y, right, b - 1 - np.arange(a, b)) if right.size else None
            fl = mirrored(y, left, np.arange(a, b) - a) if left.size else None
            if fr is None or fl is None: out[y, a:b] = fl if fr is None else fr; continue
            w = ((np.arange(a, b) - a + 0.5) / (b - a))[:, None]
            out[y, a:b] = fl * (1 - w) + fr * w
    return out, missing


def fill_lake(img, rowfill, hole, below, clean, rng, chunk=180, fade=40, edge=80):
    """Löcher im See zweidimensional füllen. Der See ist waagrecht gleichartig (Wellengröße hängt nur an der Zeile), darum wird
    um die Löcher herum der ganze Seestreifen (von der ersten bis zur letzten Lochspalte, Zeilen mit genug freiem See) neu aus
    senkrechten Streifen desselben Sees in denselben Zeilen zusammengesetzt (zufällige freie Stellen, weich überblendet). Die
    grobe Helligkeit kommt aus dem Gemälde selbst (freie Seepixel zwischen den Ästen, normierte Faltung). Nur an den beiden
    senkrechten Enden wird über edge px ins Gemälde übergeblendet; so entstehen keine Lochumrisse im Wasser. Wo keine Quelle frei
    ist (Zeilen hinter den Büschen), bleibt die zeilenweise Füllung rowfill."""
    H, W = hole.shape
    rows_ok = (clean.mean(1) > 0.3)[:, None]
    todo = hole & below & rows_ok
    # nur grosse Löcher (Krone, Boot): Spalten mit mehr als 40 Lochpixeln; Säume an den Buschspitzen bleiben zeilenweise gefüllt
    heavy = dilate((todo.sum(0) > 40)[None, :], 50)[0]
    if not heavy.any(): return rowfill, np.zeros_like(hole)
    d = np.diff(np.r_[0, heavy.astype(int), 0]); runs = list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))
    todo &= heavy[None, :]
    acc = np.zeros_like(img); wsum = np.zeros((H, W)); kk = np.zeros((H, W))
    ramp = np.minimum(1, np.minimum(np.arange(chunk) + 1, chunk - np.arange(chunk)) / fade)
    src_ok = clean.copy()
    for ra, rb in runs: src_ok[:, max(0, ra - edge - chunk):rb + edge + chunk] = False
    cand = np.nonzero(src_ok.sum(0) > 0.3 * rows_ok.sum())[0]
    cand = cand[cand < W - chunk]
    assert cand.size, 'keine freie Seequelle'
    xs = np.arange(W)
    for ra, rb in runs:
        xa, xb = max(0, ra - edge), min(W, rb + edge)
        for x in range(xa - fade, xb + 1, chunk - fade):
            x0, x1 = max(0, x), min(W, x + chunk)
            if x1 <= x0: continue
            need = below[:, x0:x1] & rows_ok
            best, bsx = -1, None
            for sx in rng.choice(cand, min(60, cand.size), replace=False):
                score = (src_ok[:, sx + (x0 - x):sx + (x1 - x)] & need).sum()
                if score > best: best, bsx = score, int(sx)
            sl = slice(bsx + (x0 - x), bsx + (x1 - x))
            w = ramp[x0 - x:x1 - x][None, :] * src_ok[:, sl]
            acc[:, x0:x1] += img[:, sl] * w[..., None]; wsum[:, x0:x1] += w
        kk = np.maximum(kk, np.clip(np.minimum(xs - xa, xb - xs) / edge, 0, 1)[None, :] * (below & rows_ok))
    have = wsum > 0.05
    lc = push_pull(acc / np.maximum(wsum, 1e-6)[..., None], have, 20)
    # grobe Helligkeit: Gemälde (freie Seepixel, auch zwischen den Ästen) statt der fernen Quelle
    def lf(a, m):                        # normierte Faltung, Fenster wächst, wo zu wenige Pixel frei sind
        out = None
        for r, t in ((250, 1e-9), (90, 0.03), (30, 0.12)):   # vom groben zum feinen, weich überblendet (keine Kanten)
            den = blur(m.astype(float), r, 2)
            val = blur(a * m[..., None], r, 2) / np.maximum(den, 1e-9)[..., None]
            c = np.clip(den / t, 0, 1)[..., None]
            out = val if out is None else val * c + out * (1 - c)
        return out
    free = below & ~hole & rows_ok
    lc = lc - lf(lc, below & rows_ok) + lf(img, free)
    assert np.isfinite(lc).all()
    k = np.maximum(kk, todo)[..., None]                        # Löcher selbst immer ganz
    region = (k[..., 0] > 0)
    return rowfill * (1 - k) + lc * k, region


def fill_land(img, hole, land, shore_row):
    """Reste am Hang: Stücke desselben Hangs (parallel zum Grat) einsetzen, am Ufersaum waagrecht."""
    H, W = hole.shape
    out = img.copy(); todo = hole & land
    ok_src = land & ~hole
    ys, xs = np.nonzero(todo)
    done = np.zeros(ys.size, bool)
    shore = shore_row - 56
    offs = [(s, round(0.63 * s)) for s in (210, 300, 410, 560, 720)] + [(s, 0) for s in (240, 360, 520, 720, 960)]
    offs += [(-dx, -dy) for dx, dy in offs]
    for dx, dy in offs:
        sy, sx = ys + dy, xs + dx
        good = ~done & (sx >= 0) & (sx < W) & (sy >= 0) & (sy < H)
        good[good] = ok_src[sy[good], sx[good]]
        if dy: good &= (sy < shore)
        else: good &= (ys >= shore - 32) | (sy < shore)
        out[ys[good], xs[good]] = img[sy[good], sx[good]]
        done |= good
    print('Hang ohne Quelle:', int((~done).sum()))
    return out


def plate(img, mk, near_any):
    """Gemälde ohne nahe Dinge: See zeilenweise, Hang hinter der Krone als ein zusammenhängendes Stück, Rest aus der Nachbarschaft."""
    H, W = img.shape[:2]
    sky, below = mk['sky'], mk['below']
    lum = gray(img)
    blue = img[..., 2] > img[..., 1] + 8
    hole = dilate(near_any, 2) | (dilate(near_any, 40) & below & ((lum < 95) | blue))
    # alles Nahe, das zu keiner Ebene gehört, in der Nähe der Ebenen (blasse Zweige, Schatten am Stamm), auch füllen
    hole |= mk['near'] & dilate(near_any, 60)
    teal0 = (img[..., 1] - img[..., 0] > 30) & (img[..., 2] - img[..., 0] > 30)
    if 'foot' in mk: hole |= below & ~teal0 & dilate(mk['foot'], 40)      # Schatten am Stammfuß
    hole |= below & ~teal0 & (lum < 110) & dilate(near_any, 120)                   # dunkle Schattenblätter über den Büschen
    if 'bark' in mk: hole |= below & dilate(mk['birch'], 8)                          # weiche Laubränder, sonst Schatten der Krone im See
    v = 1 - (np.arange(H)[:, None] + 0.5) / H + np.zeros((1, W))
    f = np.zeros((H, 1)) + (np.arange(W)[None, :] + 0.5) / W
    teal = (img[..., 1] - img[..., 0] > 30) & (img[..., 2] - img[..., 0] > 30)
    nosrc = dilate(mk['near'], 4) | ~teal | ((f > BOOT_RINGE[0]) & (f < BOOT_RINGE[1]) & (v > BOOT_RINGE[2]) & (v < BOOT_RINGE[3]))
    lake_rows = np.nonzero(below[:, 0])[0]
    out, miss = fill_rows(img, hole, lake_rows, below, nosrc, 400)
    clean = below & ~hole & ~dilate(mk['near'], 4) & ~((f > BOOT_RINGE[0]) & (f < BOOT_RINGE[1]) & (v > BOOT_RINGE[2]) & (v < BOOT_RINGE[3])) \
        & ~((f > GLITTER[0]) & (f < GLITTER[1]) & (v > GLITTER[2]) & (v < GLITTER[3]))
    out, region = fill_lake(img, out, hole, below, clean, np.random.default_rng(7))
    hole = hole | region
    land = ~below & ~sky
    if 'birch' in mk:
        # Hang hinter der Krone: die ganze Krone (Äste und die Lücken dazwischen, geschlossen) neu aus demselben Hang, entlang des Grats
        # verschoben (CROWN_SHIFT, Zeile für Zeile von oben, so dass auch schon kopierte Zeilen weitergereicht werden): Baumreihen
        # und Schneestreifen laufen durch, es bleiben keine astförmigen Brüche im Wald („Geisteräste“). Am Ufersaum waagrecht.
        # Rand der Fläche weich und weit weg von den Ästen.
        crown = mk['birch'] & land
        closed = (erode(dilate(crown, 22), 18) | dilate(crown, 3)) & land
        dx, dy = CROWN_SHIFT
        shore = lake_rows[0] - SHORE_STRIP - 10
        # Hang: aus (y − dy, x − dx); liegt die Quelle selbst in der Krone, die schon kopierte Fassung (weich überblendet, sonst
        # entstünde eine Kante dort, wo die Kette beginnt)
        soft = blur(closed.astype(np.float64), 6, 2)[..., None]
        cp = out.copy()
        for y in range(dy, H):
            ws = soft[y - dy, :W - dx]
            cp[y, dx:] = ws * cp[y - dy, :W - dx] + (1 - ws) * out[y - dy, :W - dx]
        # Ufersaum: Spalten, über oder unter denen Krone liegt, aus Stücken (120 px, weich überblendet) des freien Saums links und
        # rechts der Krone, zufällig gewählt (nicht periodisch)
        cols = dilate((closed[shore - 30:shore].any(0) | mk['birch'][lake_rows[0]:lake_rows[0] + 12].any(0))[None, :], 10)[0]
        xs_c = np.nonzero(cols)[0]
        lv = out.copy()
        if xs_c.size:
            free = np.r_[np.arange(20, max(21, xs_c.min() - 140)), np.arange(xs_c.max() + 20, min(W - 140, xs_c.max() + (200 if 'bark' in mk else 600)))]
            rng = np.random.default_rng(5)
            x = xs_c.min() - 20
            prev = None
            while x < xs_c.max() + 20:
                sx = int(free[rng.integers(free.size)])
                for i in range(140):
                    t = min(1.0, i / 20) if prev is not None else 1.0
                    if 0 <= x + i < W: lv[:, x + i] = lv[:, x + i] * (1 - t) + out[:, sx + i] * t
                prev = sx; x += 120
        k = np.clip((np.arange(H) - shore) / 10, 0, 1)[:, None, None]
        src_c = cp * (1 - k) + lv * k
        w = np.maximum(blur(dilate(closed, 4).astype(np.float64), 3, 2), closed)
        # Saumband: oben weich (16 px, leicht gewellt), damit keine waagrechte Kante im Wald entsteht
        rr = np.arange(H)[:, None] - (shore - 6 + 5 * np.sin(np.arange(W) / 37.0))[None, :]
        band = np.clip(rr / 16, 0, 1) * (np.arange(H)[:, None] <= lake_rows[0] + 2) * blur(cols[None, :].astype(float), 6, 2)
        w = np.maximum(w, band) * land
        w = np.where(w > 1e-3, w, 0)[..., None]            # Rundungsreste der Kastenfilter (Summenbild) nicht als Loch zählen
        out = out * (1 - w) + src_c * w
        hole = hole | (w[..., 0] > 0)
    out = fill_land(out, hole & land & ~((out != img).any(-1)), land, lake_rows[0])
    good = sorted(set(lake_rows) - set(miss))
    top = lake_rows[0]
    # Zeilen ohne freien See (unten, hinter den Büschen): ganze Zeile senkrecht an der letzten guten Zeile gespiegelt (auch die
    # Lücken zwischen den Blättern, sonst stünden Blattreste im See)
    y0 = max([g for g in good if g < min(miss)], default=top) if miss else top
    for y in miss:
        ys = 2 * y0 - y
        while ys < top: ys += (y0 - top)
        out[y] = out[ys]; hole[y] = True
    print('See-Zeilen ohne freien See:', len(miss))
    return out, hole


def skyline_target(edge_row, n, kind, rng):
    """Himmelslinie über n Spalten vom Gemälderand weg (Zeile je Spalte, kleiner = höher)."""
    d = np.arange(n, dtype=float)
    wav = 14 * np.sin(d / 150 + rng.uniform(0, 6)) + 8 * np.sin(d / 61 + rng.uniform(0, 6))
    ramp = np.clip(d / 220, 0, 1)
    if kind is None: return np.full(n, -1.0)
    s = edge_row + (kind - edge_row) * (1 - np.exp(-d / max(1, n / 2.5)))
    return s + wav * ramp


def glatte_himmelslinie(img, mat, x0, r=40, band=70, form=None):
    """Die Stücke setzen die Himmelslinie in Stufen von Stückgröße fort. Je Spalte ab x0 wird der Streifen um die Linie senkrecht so
    verschoben, dass sie der geglätteten Linie folgt (weich auslaufend, band Zeilen ober- und unterhalb). form: zusätzliche
    Zeilen je Spalte ab x0 auf die geglättete Linie (Kuppen, Wipfel)."""
    H, W = mat.shape
    land = (mat != 0)
    has = land[:, x0:].any(0) & ~land[:, x0:].all(0)
    if not has.any(): return img, mat
    s = np.where(has, np.argmax(land[:, x0:], 0), -1).astype(float)
    xs = np.arange(s.size)
    s = np.interp(xs, xs[has], s[has])
    edge = np.argmax(land[:, x0 - 1]) if land[:, x0 - 1].any() and not land[:, x0 - 1].all() else s[0]
    full = np.r_[np.full(r * 3, edge), s]
    sm = blur(full[None, :], r, 3)[0][r * 3:]
    if form is not None: sm[:form.size] += form[:s.size]
    out, om = img.copy(), mat.copy()
    rows = np.arange(H)
    for i in range(s.size):
        d = sm[i] - s[i]
        if abs(d) < 0.5: continue
        w = np.clip(1 - np.abs(rows - sm[i]) / band, 0, 1)
        src = np.clip(rows - d * w, 0, H - 1)
        x = x0 + i
        lo = np.floor(src).astype(int); hi = np.minimum(lo + 1, H - 1); t = (src - lo)[:, None]
        out[:, x] = img[lo, x] * (1 - t) + img[hi, x] * t
        om[:, x] = mat[np.round(src).astype(int), x]
    return out, om


def wald_kamm(n, rng):
    """Kamm eines bewaldeten Rückens (Zeilen, minus = höher): Kuppen und Wipfelzacken, am Gemälderand weich von 0. Nur mit Laub: die
    dunklen Hänge haben jenseits des Gemäldes keine Quelle für eine gemalte Himmelslinie, sie wäre sonst wie mit dem Lineal gezogen."""
    d = np.arange(n, dtype=float)
    hills = 34 * np.sin(d / 137 + rng.uniform(0, 6)) + 17 * np.sin(d / 53 + rng.uniform(0, 6))
    x = np.cumsum(rng.uniform(9, 17, n // 9 + 2))
    teeth = np.interp(d, np.sort(np.r_[x, (x[1:] + x[:-1]) / 2]), np.resize([0.0, -1.0], 2 * x.size - 1)) * 9
    return (hills + teeth) * np.clip(d / 260, 0, 1)


def materials(mk):
    H, W = mk['sky'].shape
    m = np.ones((H, W), np.int64)
    m[mk['sky']] = 0
    m[mk['lake_row']:] = 2
    return m


def continuation(pl, mat, mk, side, rng, P=48, O=16):
    """Platte über den Halbraum: Gemälde im Bildbereich, jenseits davon Stücke aus demselben Stoff und derselben Zeilenlage."""
    H, W = mat.shape
    a, b = TEX_COLS[side]
    c0, c1 = int(np.floor(RANGE[side][0] * PW)), int(np.ceil(RANGE[side][1] * PW))
    f = (np.arange(W) + 0.5) / W
    v = 1 - (np.arange(H) + 0.5) / H
    lake_row = mk['lake_row']
    # Quellen: Wahrzeichen ausgenommen
    ok = np.ones((H, W), bool)
    lum = gray(pl)
    cloud = mk['sky'] & (pl[..., 0] > 165)
    ok &= ~dilate(cloud, 30)
    land_ok = np.zeros(W, bool)
    for fa, fb in LAND_SRC: land_ok |= (f >= fa) & (f < fb)
    ok &= ~((mat == 1) & ~land_ok[None, :])
    def boxm(bx): return (f[None, :] > bx[0]) & (f[None, :] < bx[1]) & (v[:, None] > bx[2]) & (v[:, None] < bx[3])
    ok &= ~boxm(GLITTER) & ~boxm(VILLAGE) & ~boxm(BOOT_RINGE)
    ok &= ~dilate(mk['near'] & ~mk['hole'], 6)                       # Bojen und Reste, die in der Platte stehen blieben
    if 'foot' in mk: ok &= ~dilate(mk['foot'], 30)
    if mk.get('leafy'):
        for bx in LEAF_NOSRC: ok &= ~boxm(bx)
        ok &= ~dilate(polygon(CROWN_POLY, (H, W)), 10)
    def tol(y, stoffe):
        if y + P > lake_row - 30 and y < lake_row + 12: return 2     # Ufersaum: genau auf der Uferzeile bleiben
        if 2 in stoffe: return 3                                     # See: Wellengröße hängt an der Entfernung, also an der Zeile
        if 1 in stoffe: return 50
        return 60
    canvas = np.zeros((H, b - a, 3)); cm = np.full((H, b - a), -1, np.int64)
    canvas[:, c0 - a:c1 - a] = pl[:, c0:c1]; cm[:, c0 - a:c1 - a] = mat[:, c0:c1]
    for end in ('innen', 'aussen'):
        right_end = (side == 'links') == (end == 'innen')             # links innen = rechts vom Gemälde (az → 0)
        n = (b - c1) if right_end else (c0 - a)
        if n <= 0: continue
        edge = c1 - 1 if right_end else c0
        sky_rows = np.nonzero(mat[:, edge] == 0)[0]
        er = sky_rows.max() + 1 if sky_rows.size else -1
        kind = SKYLINE.get((side, end))
        sline = skyline_target(er, n, kind if er >= 0 else None, rng)
        if right_end:
            img, m_, x0 = canvas, cm, c1 - a
            src, smat, sok = pl, mat, ok
        else:   # nach links: alles spiegeln, rechts anfügen, zurückspiegeln (die Stücke selbst bleiben ungespiegelt)
            img, m_, x0 = canvas[:, ::-1], cm[:, ::-1], (b - a) - (c0 - a)
            src, smat, sok = pl[:, ::-1], mat[:, ::-1], ok[:, ::-1]
        ziel = np.full(m_.shape, -1, np.int64)
        rr = np.arange(H)[:, None]
        zz = np.where(rr >= lake_row, 2, np.where(rr >= sline[None, :], 1, 0))
        ziel[:, x0:x0 + n] = zz
        out, om, _ = fortsetzen(np.ascontiguousarray(img), np.ascontiguousarray(m_), x0, ziel, np.ascontiguousarray(src),
                                np.ascontiguousarray(smat), np.ascontiguousarray(sok), rng, P=P, O=O, tol=tol)
        out, om = glatte_himmelslinie(out, om, x0, band=120, form=wald_kamm(n, rng)) if mk.get('leafy') else glatte_himmelslinie(out, om, x0)
        # grobe Farbe je Stoff und Zeile wie am Gemälderand (200 px), damit nichts wegdriftet
        mittel = {}
        band = slice(x0 - 200, x0)
        for s in (0, 1, 2):
            sel = (om[:, band] == s)
            cnt = sel.sum(1)
            if not cnt.any(): continue
            mean = (out[:, band] * sel[..., None]).sum(1) / np.maximum(cnt, 1)[:, None]
            have = cnt > 20
            if not have.any(): continue
            idx = np.arange(H)
            mean = np.stack([np.interp(idx, idx[have], mean[have, c]) for c in range(3)], 1)
            mittel[s] = mean
        out = tiefpass_angleichen(out, om, x0, mittel, r=24, rampe=160)
        if not right_end: out, om = out[:, ::-1], om[:, ::-1]
        canvas, cm = np.ascontiguousarray(out), np.ascontiguousarray(om)
    assert (cm >= 0).all()
    return canvas, cm


def slabs(img, lay, top, cuts, side, c0, c1, avoid, rng, leafy=False):
    """Stücke der nahen Ebenen für die Fortsetzung: zwischen senkrechten dunklen Wegen, je Ebene von über ihrer Oberkante bis
    zum unteren Bildrand. Wahrzeichen (Stamm, Baumstamm am Ufer, Boot) und Schnittränder werden nicht verwendet."""
    H, W = lay.shape
    lum = blur(gray(img), 1, 1); cost = (lum / 255) ** 4 * 80 + 0.3
    xa, xb = int(np.max(cuts['anfang'])) + 20, int(np.min(cuts['ende'])) - 20
    out = []
    centers = np.arange(xa + SLAB_W // 2, xb - SLAB_W // 2, SLAB_W)
    if len(centers) < 2: return out
    y_top = max(0, int(top[xa:xb].min()) - 12)
    paths = []
    for c in np.r_[centers - SLAB_W // 2, centers[-1] + SLAB_W // 2]:
        sub = cost[y_top:].T.copy()
        p = naht_quer(sub, np.full(H - y_top, max(0, c - 40)), np.full(H - y_top, min(W - 1, c + 40)), step=3, pen=2.0)
        paths.append(p)
    g, n = clump_map(img, lay > 0, xa, xb)
    cnt = np.bincount(g.ravel(), minlength=n + 1)
    ccx = np.bincount(g.ravel(), np.broadcast_to(np.arange(xa, xb)[None, :], g.shape).ravel(), minlength=n + 1) / np.maximum(cnt, 1)
    ccx[0] = -1
    step = 8
    ys = np.r_[np.arange(y_top, H - 1, step), H, H + NEAR_BELOW]   # bis unter den Bildrand (gespiegelte Zeilen im Nahen)
    for i in range(len(paths) - 1):
        l, r = paths[i], paths[i + 1]
        xl, xr = int(l.min()), int(r.max())
        if avoid[y_top:, xl:xr + 1].any(): continue
        if not (lay[:, xl:xr + 1] > 0).any(): continue
        tops = [int(np.argmax(lay[:, xl:xr + 1] == k, 0)[(lay[:, xl:xr + 1] == k).any(0)].min()) if (lay[:, xl:xr + 1] == k).any() else H
                for k in (1, 2, 3)]
        li = np.interp(ys, np.arange(y_top, H), l); ri = np.interp(ys, np.arange(y_top, H), r)
        # Ränder an die Umrisse der äussersten Büschel legen (statt gerade durch helles Laub oder Schnee): Büschel, deren
        # Schwerpunkt zwischen den beiden Wegen liegt, gehören dem Stück; je Zeilenband sein äusserstes Pixel
        own = np.isin(g, np.nonzero((ccx >= l.mean()) & (ccx < r.mean()))[0]) & (g > 0)
        for j, y in enumerate(ys):
            band = own[min(y, H - 1):min(y + step, H)]
            cols = np.nonzero(band.any(0))[0]
            if cols.size:   # höchstens 50 px über den dunklen Weg hinaus (grosse Büschel würden das Stück sonst aufblähen)
                li[j] = np.clip(cols.min() + xa, li[j] - 50, li[j] + 50); ri[j] = np.clip(cols.max() + xa, ri[j] - 50, ri[j] + 50)
        if leafy:   # Laub: statt gerader Kanten gezackt und zur Oberkante hin einwärts (Buschform), sonst ragen Keile ins Wasser
            inset = 70 * np.clip(1 - (ys - min(tops)) / 220, 0, 1) ** 2
            li = li + inset + 11 * np.sin(ys / 7.0 + i) + 8 * np.sin(ys / 19.0 + 2 * i)
            ri = ri - inset + 11 * np.sin(ys / 8.0 + 3 * i) + 8 * np.sin(ys / 23.0 + i)
        m = float((li[-1] + ri[-1]) / 2)
        out.append({'x': [[round(float(a), 1), round(float(b), 1)] for a, b in zip(li, ri)], 'y': [int(y) for y in ys],
                    'oben': tops, 'mitte': round(m, 1), 'links': round(float(li.min()) - m, 1), 'rechts': round(float(ri.max()) - m, 1)})
    return out


def placements(pieces, side, cuts, rng):
    """Plätze der Stücke jenseits des Bildbereichs (Gemäldespalten, auch < 0 und > Breite), je Ebene, Maßstab 0,85–1,15 um den
    unteren Rand, Abstand leicht gestreut. Das erste Stück überdeckt den Schnitt am Rand des Bildbereichs."""
    a, b = TEX_COLS[side]
    res = []
    if not pieces: return res
    for k in (1, 2, 3):
        ok = [i for i, p in enumerate(pieces) if p['oben'][k - 1] < PH]
        if not ok: continue
        for end, stop, sgn in (('anfang', a, -1), ('ende', b, 1)):
            # erstes Stück: seine innere Kante 12 px innerhalb des Schnitts (der Schnitt liegt ausserhalb der Startansicht)
            cut = float(cuts[end].min() if sgn > 0 else cuts[end].max())
            first = True
            x = cut
            while (x - stop) * sgn < SLAB_W * 0.6:
                i = ok[int(rng.integers(len(ok)))]
                s = float(rng.uniform(0.85, 1.15))
                if first: x = cut - (pieces[i]['links'] if sgn > 0 else pieces[i]['rechts']) * s - sgn * 12; first = False
                res.append({'stueck': i, 'ebene': k, 'x': round(x, 1), 'mass': round(s, 3), 'dr': round(float(rng.uniform(-0.35, 0.35)), 2)})
                x += sgn * SLAB_W * s * float(rng.uniform(0.62, 0.78))
    return res


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--jahreszeit', required=True, choices=list(SEASONS))
    p.add_argument('--seite', required=True, choices=list(RANGE))
    p.add_argument('--quelle', default=os.path.join(HERE, '../../../../../Aussicht/neu'))
    p.add_argument('--ausgabe', default=os.path.join(HERE, '../public/aussicht/kulisse'))
    p.add_argument('--modell', default=os.path.join(HERE, '.modell/depth_anything_v2_small.onnx'))
    p.add_argument('--pruefbilder')
    o = p.parse_args()
    rng = np.random.default_rng({'links': 11, 'rechts': 23}[o.seite])
    full, mk = load(o.jahreszeit, o.quelle, o.modell, o.seite)
    c0, c1 = int(np.floor(RANGE[o.seite][0] * PW)), int(np.ceil(RANGE[o.seite][1] * PW))
    form = mk.get('ref', full)                     # Bild, an dessen Helligkeit die Schnitte laufen
    if o.seite == 'rechts':
        (ya, yb), (xa, xb) = TONGUE_FILL
        b = mk['bushes']
        shore = b.copy()
        b[ya:yb, xa:xb] |= erode(dilate(b, 12), 12)[ya:yb, xa:xb]
        rows, cols = np.mgrid[1000:yb, 0:PW]
        b[1000:yb] &= cols < TONGUE_END[0] + (rows - TONGUE_END[1]) + 6 * np.sin(rows / 5.0)
    lay, seams, cuts, top = layers(form, mk['bushes'], o.seite, c0, c1, rng)
    if o.seite == 'rechts':
        xa, xb = LOG_COLS
        cost = (blur(gray(form), 1, 1)[:, xa:xb] / 255) ** 4 * 80 + 0.3
        lo, hi = LEAF_LOG_SEAM if mk.get('leafy') else LOG_SEAM
        seam = naht_quer(cost, np.full(xb - xa, lo), np.full(xb - xa, hi), step=3, pen=2.0)
        part = lay[:, xa:xb]
        part[(part > 0) & (np.arange(PH)[:, None] < seam[None, :])] = 3
    near_layers = lay > 0
    boat = mk.get('boat', np.zeros_like(near_layers))
    near_any = mk['bushes'] | boat | mk.get('birch', np.zeros_like(boat)) | mk.get('stem', np.zeros_like(boat))
    # mit Laub auch das an der Zunge Abgeschnittene aus der Platte nehmen (Kiesel stünden sonst als Flecken im See)
    pl, hole = plate(full, mk, near_any | shore if mk.get('leafy') and o.seite == 'rechts' else near_any)
    mk['hole'] = hole
    assert np.abs(pl[~hole] - full[~hole]).max() == 0                # ausserhalb der Löcher bleibt die Platte das Gemälde
    mat = materials(mk)
    canvas, cm = continuation(pl, mat, mk, o.seite, rng)
    alpha = np.where(cm == 0, 0, 255)
    # Nahes: Farben über die Umrisse fortgesetzt, Alpha = Ebene (geschachtelt) bzw. Boot
    near_rgb = push_pull(full[:, c0:c1], (near_layers | boat)[:, c0:c1])
    code = np.zeros(lay.shape)
    for k, c in zip((1, 2, 3), CODES): code[lay == k] = c
    code[boat] = BOAT_CODE
    code = code[:, c0:c1]
    top_row = int(round((1 - NEAR_TOP[o.seite]) * PH))
    assert not (code[:top_row] > 0).any(), 'Nahes über NEAR_TOP'
    avoid = mk.get('foot', np.zeros_like(boat)) | dilate(boat, 30)
    if o.seite == 'rechts':
        log = np.zeros_like(boat); log[1080:1300, 2850:3420] = True   # Baumstamm mit Herz am Ufer: Wahrzeichen, nicht wiederholen
        avoid |= log
    pieces = slabs(form, lay, top, cuts, o.seite, c0, c1, avoid, rng, mk.get('leafy', False))
    places = placements(pieces, o.seite, cuts, rng)
    info = {'jahreszeit': o.jahreszeit, 'seite': o.seite, 'spalten': [c0, c1], 'hoehe': PH, 'oben': top_row, 'stuecke': pieces,
            'plaetze': places}
    save = lambda a: Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8))
    pre = os.path.join(o.ausgabe, f'{o.jahreszeit}_{o.seite}_')
    os.makedirs(o.ausgabe, exist_ok=True)
    save(np.dstack([canvas, alpha])).save(pre + 'platte.webp', quality=86, method=6, alpha_quality=100, exact=True)
    # unter dem Bildrand: Büsche senkrecht gespiegelt fortgesetzt (wer steil nach unten sieht, sieht keine Lücke über dem See)
    nr = np.dstack([near_rgb, code])
    nr = np.concatenate([nr, nr[-1:-NEAR_BELOW - 1:-1]], 0)
    save(nr[top_row:]).save(pre + 'nah.webp', quality=88, method=6, alpha_quality=100, exact=True)
    with open(pre + 'nah.json', 'w') as fh: json.dump(info, fh, separators=(',', ':'))
    print(f'{o.jahreszeit} {o.seite}: Spalten {c0}…{c1}, Textur {canvas.shape[1]}×{canvas.shape[0]}, Ebenen '
          + ' '.join(f'{(lay == k).mean():.3f}' for k in (1, 2, 3)) + f', Stücke {len(pieces)}, Plätze {len(places)}')
    for n in ('platte.webp', 'nah.webp', 'nah.json'): print(n, os.path.getsize(pre + n) // 1024, 'KB')
    if o.pruefbilder:
        d = o.pruefbilder; os.makedirs(d, exist_ok=True); q = f'{d}/{o.jahreszeit}_{o.seite}_'
        ov = full.copy()
        for k, col in zip((1, 2, 3), ([60, 120, 255], [60, 220, 120], [255, 200, 40])):
            ov[lay == k] = ov[lay == k] * 0.5 + np.array(col) * 0.5
        if 'birch' in mk: ov[mk['birch']] = ov[mk['birch']] * 0.4 + np.array([255, 60, 60]) * 0.6
        if 'stem' in mk: ov[mk['stem']] = ov[mk['stem']] * 0.4 + np.array([255, 0, 255]) * 0.6
        ov[boat] = ov[boat] * 0.4 + np.array([255, 60, 60]) * 0.6
        ov[mk['sky']] = ov[mk['sky']] * 0.7 + np.array([255, 230, 80]) * 0.3
        save(ov[:, c0:c1]).save(q + 'masken.jpg', quality=85)
        save(canvas).save(q + 'platte.jpg', quality=88)
        save(near_rgb * (code[..., None] > 0) + 40 * (code[..., None] == 0)).save(q + 'nah.jpg', quality=85)
        mv = np.stack([cm == 0, cm == 1, cm == 2], -1) * np.array([200, 120, 60])
        save(canvas * 0.6 + mv * 0.4).save(q + 'stoffe.jpg', quality=80)


if __name__ == '__main__':
    main()
