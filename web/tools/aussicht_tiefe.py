# Teil A2: Hilfskarten je Fensterausschnitt aus den gemalten Panoramen (Ausschnitte A1, = CROPS in web/src/aussicht-photo.js).
# Ausgabe: WebP verlustfrei 1024 px, R = Tiefe (0 nah ... 1 fern), G = Himmel (255 = Himmel), B = Wasser (255 = Seefläche).
# Beide Fenster je Jahreszeit (tiefe_<links|rechts>_<jahreszeit>.webp, = photoFiles in web/src/aussicht-photo.js):
#   links ist die Birke im Winter kahl, der See scheint durch die Äste; rechts sind die verschneiten Büsche am Ufer anders
#   gemalt (Vergleich 05.12.2026: Wasser im Winter 1,0 % der Pixel anders, Frühling/Herbst 0,1 %). Das Skript druckt den
#   Vergleich rechts gegen den Sommer bei jedem Lauf; sinkt er überall unter SAME, reicht eine gemeinsame Karte.
# Aufruf: web/tools/.venv/bin/python -I web/tools/aussicht_tiefe.py <quellordner> <modell.onnx> <ausgabeordner> [--masken DIR] [jahreszeit ...]
#   --masken DIR: zusätzlich je Jahreszeit und Fenster ein Prüfbild (Wasser blau, Himmel rot über dem Gemälde).
import sys, subprocess, numpy as np, onnxruntime as ort
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
FILES = {'fruehling': 'achensee_fruehling_variante.png', 'sommer': 'achensee_sommer.png',
         'herbst': 'achensee_herbst.png', 'winter': 'achensee_winter_korrigiert.png'}   # = aussicht_aufbereiten.sh
FRAME = (7795, 3761)        # Rechenrahmen, auf den die Gemälde (3612 × 1742) skaliert werden
CROPS = {'links': (1169, 0, 3508, 3761), 'rechts': (3048, 0, 3508, 3761)}
W, H = 1036, 504            # Modelleingang: Vielfache von 14 (Patchgroesse), Seitenverhaeltnis ~ Quelle
MEAN, STD = np.array([0.485, 0.456, 0.406]), np.array([0.229, 0.224, 0.225])
SKY_FAR = 0.995             # Himmel sättigt bei 1,0 (Berge darunter): erst ab hier gilt ein Pixel oberhalb des Seehorizonts als Himmel
SKY_ROWS = 0.47             # Seehorizont bei 0,48 von oben (HORIZON_V = 0,52 von unten); darunter nie Himmel
LAKE_ROW = 0.482            # gemaltes Ufer: darüber nie Wasser
NEAR = 0.3                  # Tiefe darunter = Vordergrund (Büsche, Wiese): nie Wasser
GLINT_FAR = 0.6             # helle Sonnenstreifen nur auf dem fernen See (Büsche mit Schnee haben ähnliche Farben, sind aber nah)
SAME = 0.01                 # rechts: höchstens 1 % abweichende Masken-Pixel gelten als gleiche Umrisse


def shift_or(m):            # 4er-Nachbarschaft: Pixel oder einer seiner Nachbarn
    o = m.copy(); o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]; return o


def box(a, r):              # Mittelwert im Fenster (2r+1)², Rand fortgesetzt
    a = np.pad(a.astype(np.float64), r, mode='edge')
    c = np.pad(a.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    k = 2 * r + 1
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def dilate(m, r): return box(m, r) > 1e-6
def erode(m, r): return box(m, r) > 1 - 1e-6


def reconstruct(seed, mask):   # alles in mask, was mit seed zusammenhängt
    cur = seed & mask
    while True:
        nxt = shift_or(cur) & mask
        if (nxt == cur).all(): return cur
        cur = nxt


def water_mask(rgb, depth):
    """Seefläche: Blau-Grün des Sees, unter dem Ufer, nicht Vordergrund. Glitzerstreifen im See werden geschlossen,
    Boot, Äste und Ufer bleiben draußen, weil sie als 'sicher kein Wasser' den Lochfüller sperren."""
    R, G, B = (rgb[..., i].astype(np.float32) for i in range(3))
    rows = np.linspace(0, 1, rgb.shape[0])[:, None] + np.zeros(rgb.shape[:2])
    below = rows > LAKE_ROW
    lum = 0.299 * R + 0.587 * G + 0.114 * B
    teal = (G - R > 35) & (B - R > 35) & (np.abs(G - B) < 45) & (B < 200) & ~((R > 90) & (B > G + 12))   # ohne Schattenseite der Birke
    glint = (G - R > 12) & (G - B > -8) & (G - B < 25) & (lum > 120) & (depth > GLINT_FAR)   # Sonnenstreifen
    snow_or_bush = (B > G + 15) & (lum > 110)            # Schnee auf Ästen und Büschen ist blau-weiß, der See nicht
    warm = (R > B + 5) | ((R > G) & (lum > 90))          # Boot, Rinde, Laub im Herbst, Wiese
    green = (G > B + 18)                                  # Laub, Wiese
    near = depth < NEAR
    sure_not = ~below | near | warm | green | snow_or_bush
    w = (teal | glint) & below & ~near
    w = dilate(erode(w, 1), 1) & w                        # einzelne Punkte entfernen
    holes = ~w & ~reconstruct(sure_not | ~below, ~w)      # Löcher ohne Verbindung zu 'sicher kein Wasser' schließen
    w |= holes & below
    return w


def maps(img, depth, side):
    cx, cy, cw, ch = CROPS[side]
    size = (1024, round(1024 * ch / cw))
    d = depth.crop((cx, cy, cx + cw, cy + ch)).resize(size, Image.BICUBIC)
    rgb = np.asarray(img.crop((cx, cy, cx + cw, cy + ch)).resize(size, Image.LANCZOS))
    a = np.asarray(d, dtype=np.float32) / 255
    rows = np.linspace(0, 1, a.shape[0])[:, None]                     # 0 = oben
    sky = ((a >= SKY_FAR) & (rows < SKY_ROWS)).astype(np.uint8) * 255
    sky = Image.fromarray(sky).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    water = Image.fromarray(water_mask(rgb, a).astype(np.uint8) * 255)
    return rgb, d, sky, water


def save(out, name, d, sky, water):
    png = f'{out}/{name}.png'
    Image.merge('RGB', (d, sky, water)).save(png)
    subprocess.run(['cwebp', '-quiet', '-lossless', png, '-o', f'{out}/{name}.webp'], check=True)
    subprocess.run(['rm', png], check=True)


def overlay(rgb, sky, water, path):
    o = rgb.astype(np.float32)
    s, w = (np.asarray(m, dtype=np.float32)[..., None] / 255 for m in (sky, water))
    o = o * (1 - 0.45 * s) + np.array([255, 40, 40]) * 0.45 * s
    o = o * (1 - 0.55 * w) + np.array([30, 80, 255]) * 0.55 * w
    Image.fromarray(o.clip(0, 255).astype(np.uint8)).save(path, quality=88)


def tiefe(sess, img):
    """Tiefe 0 nah … 255 fern als Bild in der Größe von img (Modell auf dem ganzen Gemälde, wie für die Hilfskarten)."""
    x = (np.asarray(img.resize((W, H), Image.BICUBIC), dtype=np.float32) / 255 - MEAN) / STD
    pred = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]   # gross = nah
    near = (pred - pred.min()) / (pred.max() - pred.min())
    return Image.fromarray(((1 - near) * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC)


def main():
    args = sys.argv[1:]
    proben = None
    if '--masken' in args:
        i = args.index('--masken'); proben = args[i + 1]; del args[i:i + 2]
    src, model, out, seasons = args[0], args[1], args[2], args[3:] or list(FILES)
    sess = ort.InferenceSession(model, providers=['CPUExecutionProvider'])
    right = {}
    for season in seasons:
        img = Image.open(f'{src}/{FILES[season]}').convert('RGB').resize(FRAME, Image.LANCZOS)
        depth = tiefe(sess, img)
        for side in CROPS:
            rgb, d, sky, water = maps(img, depth, side)
            if proben: overlay(rgb, sky, water, f'{proben}/{season}-{side}.jpg')
            print(season, side, 'Himmel %.1f %%, Wasser %.1f %%' % (100 * (np.asarray(sky) > 127).mean(), 100 * (np.asarray(water) > 127).mean()))
            save(out, f'tiefe_{side}_{season}', d, sky, water)
            if side == 'rechts': right[season] = (d, sky, water)
    # Rechts: Umrisse (Himmel, Wasser) gegen den Sommer vergleichen, nur zur Auskunft (siehe Kopf).
    if 'sommer' in right:
        ref = [np.asarray(m) > 127 for m in right['sommer'][1:]]
        for season, (_, sky, water) in ((k, v) for k, v in right.items() if k != 'sommer'):
            dm = [(np.asarray(m) > 127) != r for m, r in zip((sky, water), ref)]
            print('rechts %s gegen sommer: Himmel %.2f %%, Wasser %.2f %% der Pixel verschieden%s' % (season, 100 * dm[0].mean(),
                  100 * dm[1].mean(), '' if max(m.mean() for m in dm) <= SAME else ' (eigene Karte nötig)'))
            if proben: Image.fromarray(np.stack([dm[0], np.zeros_like(dm[0]), dm[1]], -1).astype(np.uint8) * 255).save(f'{proben}/rechts-{season}-gegen-sommer.png')


if __name__ == '__main__':
    main()
