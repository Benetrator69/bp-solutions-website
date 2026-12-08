# Prüfungen der reinen Bildlogik (kulisse_teile.py) an kleinen künstlichen Bildern, ohne Gemälde.
# Aufruf: web/tools/.venv/bin/python -I web/tools/test_kulisse_teile.py   (bricht bei einem Fehler mit AssertionError ab)
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kulisse_teile import label, geodesic, zerlegen, naht_quer, fortsetzen, window_ok, tiefpass_angleichen   # noqa: E402


def ast_bild():
    """Stamm unten (Zeilen 70–79), daraus ein Ast nach oben mit zwei Zweigen."""
    m = np.zeros((80, 60), bool)
    m[70:80, 20:40] = True                       # Stamm
    m[10:70, 29:32] = True                       # Ast senkrecht
    for i in range(20): m[30 - i, 31 + i] = m[30 - i, 32 + i] = True     # Zweig rechts oben
    for i in range(15): m[45 - i, 29 - i] = m[45 - i, 28 - i] = True     # Zweig links oben
    seeds = np.zeros_like(m); seeds[70:80, 20:40] = True
    return m, seeds


def test_label():
    m = np.zeros((10, 10), bool); m[1:3, 1:3] = True; m[6:9, 6] = True; m[3, 3] = True   # (3,3) hängt schräg an (2,2)
    lab, n = label(m)
    assert n == 2 and lab[1, 1] == lab[3, 3] != lab[6, 6]


def test_geodesic():
    m, seeds = ast_bild()
    d, prev = geodesic(m, seeds)
    assert d[75, 30] == 0 and abs(d[10, 30] - 60) < 1e-9          # 60 Schritte den Ast hinauf
    assert np.isinf(d[0, 0])
    i = 10 * 60 + 30; steps = 0                                     # Vorgänger führen zurück zum Stamm
    while prev.ravel()[i] >= 0: i = prev.ravel()[i]; steps += 1
    assert i // 60 >= 70 and steps == 60


def test_zerlegen():
    m, seeds = ast_bild()
    lab, parent, dist = zerlegen(m & ~seeds, seeds | (m & ~seeds & (np.arange(80)[:, None] == 69)), 12)
    pieces = lab.max()
    assert pieces >= 6
    assert ((lab > 0) == (m & ~seeds)).all()                         # jedes Astpixel in genau einem Stück
    for l in range(1, pieces + 1):
        assert label(lab == l)[1] == 1                               # Stücke hängen zusammen
        ys, xs = np.nonzero(lab == l)
        assert np.ptp(dist[lab == l]) < 2 * 12                         # ein Abstandsband (oder zwei nach Zusammenlegen), keine Kachel
    # Eltern liegen näher am Stamm, die Wurzelstücke haben 0
    for l in range(1, pieces + 1):
        p = parent[l]
        if p: assert dist[lab == p].min() < dist[lab == l].min()
    assert (parent[1:] == 0).sum() >= 1
    # die beiden Zweige sind verschiedene Stücke
    assert lab[20, 41] != lab[35, 19]


def test_naht_quer():
    cost = np.full((40, 30), 10.0); cost[25, :] = 0; cost[25, 10:20] = 10; cost[18, 8:22] = 0   # dunkle Lücke mit Umweg
    y = naht_quer(cost, np.full(30, 5), np.full(30, 35), step=8, pen=0.1)
    assert y[0] == 25 and y[-1] == 25 and (y[12:18] == 18).all()
    assert (np.abs(np.diff(y)) <= 8).all()
    y = naht_quer(cost, np.full(30, 28), np.full(30, 35), step=2)
    assert (y >= 28).all()                                            # bleibt im erlaubten Band


def test_fortsetzen():
    rng = np.random.default_rng(3)
    H, W = 96, 160
    # Quelle: oben Himmel (Verlauf, Stoff 0), unten See mit zeilenweise eigener Farbe (Stoff 2) ab Zeile 50
    src = np.zeros((H, W, 3)); mat = np.zeros((H, W), np.int64)
    src[:50] = np.linspace(80, 200, 50)[:, None, None] + rng.normal(0, 4, (50, W, 1))
    src[50:] = np.array([20, 120, 130]) + np.arange(46)[:, None, None] * 2 + rng.normal(0, 4, (46, W, 3))
    mat[50:] = 2
    img = np.zeros((H, W + 120, 3)); img[:, :W] = src
    m = np.full((H, W + 120), -1); m[:, :W] = mat
    ziel = np.zeros((H, W + 120), np.int64); ziel[50:] = 2
    tol = lambda y, s: 2 if 2 in s else 20
    out, om, her = fortsetzen(img, m, W, ziel, src, mat, np.ones((H, W), bool), rng, P=24, O=8, tol=tol)
    assert (out[:, :W - 8] == src[:, :W - 8]).all()                  # das Gemälde bleibt (bis auf den Überlappungsstreifen)
    assert (om[:, W:] >= 0).all()
    assert (om[:45, W:] == 0).mean() > 0.97 and (om[56:, W:] == 2).mean() > 0.97   # Horizont bleibt
    # See-Zeilen stammen aus fast derselben Zeile (Tiefenlage), Himmel bleibt Himmel
    rows = np.arange(H)[:, None] + np.zeros((1, W + 120), np.int64)
    sel = (om == 2) & (her[..., 0] >= 0)
    sel[:, :W] = False
    assert np.abs(her[..., 0][sel] - rows[sel]).max() <= 2 + 1
    # keine Spiegelung: jedes Pixel kommt aus der Quelle in Leserichtung (Spalte wächst mit der Spalte)
    dx = np.diff(her[..., 1], axis=1)
    same = (np.diff(her[..., 0], axis=1) == 0) & sel[:, 1:] & sel[:, :-1]
    assert (dx[same] >= 0).mean() > 0.95
    # Farbe glatt fortgesetzt: Zeilenmittel der Fortsetzung wie in der Quelle
    assert np.abs(out[:, W + 20:].mean(1) - src.mean(1)).max() < 12
    mittel = {0: src[:, :, :].mean(1), 2: src.mean(1)}
    out2 = tiefpass_angleichen(out + 30 * (np.arange(W + 120) >= W)[None, :, None], om, W, mittel, r=6, rampe=10)
    assert np.abs(out2[:, W + 40:].mean(1) - src.mean(1)).max() < 8


def test_window_ok():
    ok = np.ones((10, 10), bool); ok[4, 4] = False
    w = window_ok(ok, 3)
    assert w.shape == (8, 8) and not w[2, 2] and not w[4, 4] and w[0, 0] and w[5, 5]


def test_baumstamm_nur_eine_ebene():
    """Baumstamm am rechten Ufer (im Winter mit Schneezunge) liegt ganz auf der hinteren Ebene: auf zwei Ebenen verteilt, stünde er
    von nah doppelt und versetzt da (Streifen). Geprüft am ausgelieferten Bild: kein Alpha der vorderen (255) oder mittleren (191)."""
    from PIL import Image
    y0, x0 = 941, 1408                                          # oberste Zeile und erste Gemäldespalte des Bildes
    for season in ('winter', 'sommer', 'fruehling', 'herbst'):
        nah = np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'../public/aussicht/kulisse/{season}_rechts_nah.webp')))
        a = nah[1080 - y0:1255 - y0, 2850 - x0:3612 - x0, 3]
        assert (a > 96).sum() > 20000, f'{season}: Stamm fehlt'
        assert (a > 160).mean() < 0.001, f'{season}: {(a > 160).sum()} Pixel liegen vor der hinteren Ebene'


def test_laub():
    """Laubkrone: jedes Pixel in genau einem Stück, getrennte Büschel in getrennten Stücken, Büschel über dem Stamm vor der Röhre."""
    from kulisse_birke import laub, HALF_DEPTH
    img = np.full((120, 160, 3), 30.0)
    mask = np.zeros((120, 160), bool)
    for y, x in ((30, 40), (30, 110), (80, 80)):
        img[y - 12:y + 12, x - 12:x + 12] = 200
        mask[y - 16:y + 16, x - 16:x + 16] = True
    foot = np.zeros_like(mask); foot[60:120, 76:84] = True
    lines = [('stamm', np.array([[80, 119, 4], [80, 60, 4]], float), (-0.6, -0.6))]
    lab, D, dist = laub(img, mask, foot, lines, np.random.default_rng(1))
    assert ((lab > 0) == mask).all()
    assert len({lab[30, 40], lab[30, 110], lab[80, 80]}) == 3
    assert D[80, 80] <= -0.9 + 1e-9, D[80, 80]
    assert np.abs(D).max() <= HALF_DEPTH and dist[30, 40] > dist[80, 80]


if __name__ == '__main__':
    for name, f in list(globals().items()):
        if name.startswith('test_'): f(); print('ok', name)
