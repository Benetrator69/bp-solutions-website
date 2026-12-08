# A3: reine Bildlogik für die Kulisse (ohne Dateien), getestet in test_kulisse_teile.py.
#   zerlegen        Äste entlang zusammenhängender Abschnitte teilen (geodätischer Abstand vom Stamm, keine Kacheln)
#   naht_quer       billigster Weg quer durchs Bild (entlang dunkler Umrisse), für gestaffelte Ebenen und Schnitte am Rand
#   fortsetzen      Gemälde über seinen Rand hinaus fortsetzen: Stücke aus derselben Zeilenlage und demselben Stoff
#                   (Himmel, Hang, See), mit Schnitt entlang der kleinsten Abweichung und weicher Naht
from collections import deque
import numpy as np

SQ2 = 2 ** 0.5
N8 = [(-1, -1, SQ2), (-1, 0, 1.0), (-1, 1, SQ2), (0, -1, 1.0), (0, 1, 1.0), (1, -1, SQ2), (1, 0, 1.0), (1, 1, SQ2)]


def box(a, r):
    """Mittelwert im Fenster (2r+1)², Rand fortgesetzt (wie aussicht_tiefe.box, hier für beliebige Achsen 0/1)."""
    a = np.pad(a.astype(np.float64), [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2), mode='edge')
    c = np.cumsum(np.cumsum(a, 0), 1)
    c = np.pad(c, [(1, 0), (1, 0)] + [(0, 0)] * (a.ndim - 2))
    k = 2 * r + 1
    out = (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
    out[np.abs(out) < 1e-9] = 0                        # Rundungsreste des Summenbilds
    return out


def blur(a, r, passes=3):
    for _ in range(passes): a = box(a, r)
    return a


def label(mask):
    """Zusammenhängende Flächen (8er-Nachbarschaft). Liefert Marken (0 = frei, 1…n) und n."""
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32); n = 0
    m = mask.tolist()
    lab_l = lab.tolist()
    for y in range(H):
        row = m[y]
        for x in range(W):
            if row[x] and not lab_l[y][x]:
                n += 1; lab_l[y][x] = n; q = deque([(y, x)])
                while q:
                    cy, cx = q.popleft()
                    for dy, dx, _ in N8:
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and m[ny][nx] and not lab_l[ny][nx]:
                            lab_l[ny][nx] = n; q.append((ny, nx))
    return np.array(lab_l, np.int32), n


def geodesic(mask, seeds):
    """Abstand (Pixel, 8er-Nachbarschaft, schräg √2) von seeds innerhalb von mask; unerreichbar = inf. Liefert auch den Vorgänger
    (flacher Index, −1 an den Keimen), damit Äste ihre Herkunft kennen."""
    import heapq
    H, W = mask.shape
    dist = np.full(H * W, np.inf); prev = np.full(H * W, -1, np.int64)
    m = mask.ravel()
    heap = [(0.0, int(i)) for i in np.nonzero((seeds & mask).ravel())[0]]
    for _, i in heap: dist[i] = 0.0
    heapq.heapify(heap)
    d_l = dist.tolist(); p_l = prev.tolist(); m_l = m.tolist()
    while heap:
        d, i = heapq.heappop(heap)
        if d > d_l[i]: continue
        y, x = divmod(i, W)
        for dy, dx, w in N8:
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W:
                j = ny * W + nx
                if m_l[j] and d + w < d_l[j]:
                    d_l[j] = d + w; p_l[j] = i; heapq.heappush(heap, (d + w, j))
    return np.array(d_l).reshape(H, W), np.array(p_l, np.int64).reshape(H, W)


def zerlegen(mask, seeds, step, min_px=12):
    """Äste in Stücke teilen: Abschnitte gleichen geodätischen Abstands vom Stamm (Band der Breite step), darin je zusammenhängendes
    Stück eine Marke. Die Schnitte laufen so quer über die dünnen Äste, nie als gerade Kachelkante durch eine Fläche. Winzige
    Stücke gehen im Nachbarn auf, aus dem sie wachsen. Liefert Marken (0 = kein Ast), Elternstück je Marke (0 = am Stamm) und
    den Abstand."""
    dist, prev = geodesic(mask, seeds)
    reach = np.isfinite(dist) & mask
    band = np.where(reach, np.where(reach, dist, 0) // step, -1).astype(np.int64)
    lab = np.zeros(mask.shape, np.int32); n = 0
    for b in range(int(band.max()) + 1):
        l, k = label(band == b)
        lab[l > 0] = l[l > 0] + n; n += k
    # Eltern: Marke des Vorgängers am ersten Pixel jedes Stücks (kleinster Abstand)
    flat_lab = lab.ravel(); flat_d = np.where(reach, dist, np.inf).ravel(); flat_prev = prev.ravel()
    order = np.argsort(flat_d, kind='stable')
    first = {}
    for i in order[:int(reach.sum())]:
        l = int(flat_lab[i])
        if l and l not in first: first[l] = i
    parent = np.zeros(n + 1, np.int64)
    for l, i in first.items():
        p = flat_prev[i]
        parent[l] = flat_lab[p] if p >= 0 else 0
    # winzige Stücke in das Elternstück (oder, am Stamm, in ein Kind) aufnehmen
    cnt = np.bincount(flat_lab, minlength=n + 1)
    for l in range(1, n + 1):
        if 0 < cnt[l] < min_px and parent[l]:
            p = int(parent[l]); flat_lab[flat_lab == l] = p; cnt[p] += cnt[l]; cnt[l] = 0
            parent[parent == l] = p
    used = np.nonzero(cnt[1:] > 0)[0] + 1
    remap = np.zeros(n + 1, np.int64); remap[used] = np.arange(1, used.size + 1)
    lab = remap[flat_lab].reshape(mask.shape).astype(np.int32)
    parent = remap[parent[used]]
    return lab, np.r_[0, parent], dist


def naht_quer(cost, lo, hi, step=4, pen=2.0):
    """Billigster Weg von links nach rechts: je Spalte x eine Zeile y(x) in [lo[x], hi[x]], Sprung höchstens step je Spalte
    (Strafe pen je Pixel Sprung). Mit Helligkeit als Kosten läuft er durch die dunklen Lücken zwischen Blättern."""
    H, W = cost.shape
    INF = 1e18
    acc = np.full(H, INF); acc[lo[0]:hi[0] + 1] = cost[lo[0]:hi[0] + 1, 0]
    back = np.zeros((W, H), np.int16)
    for x in range(1, W):
        best = np.full(H, INF); arg = np.zeros(H, np.int16)
        for d in range(-step, step + 1):
            sh = np.full(H, INF)
            if d >= 0: sh[d:] = acc[:H - d]
            else: sh[:d] = acc[-d:]
            sh = sh + pen * abs(d)
            better = sh < best
            best[better] = sh[better]; arg[better] = d
        allowed = np.zeros(H, bool); allowed[lo[x]:hi[x] + 1] = True
        acc = np.where(allowed, best + cost[:, x], INF); back[x] = arg
    y = np.empty(W, np.int64); y[-1] = int(np.argmin(acc))
    for x in range(W - 1, 0, -1): y[x - 1] = y[x] - back[x, y[x]]
    return y


def _mincut_rows(err):
    """Schnitt durch einen senkrechten Überlappungsstreifen (Zeilen × Spalten): je Zeile die Spalte, ab der das neue Stück gilt."""
    H, O = err.shape
    return naht_quer(err.T.copy(), np.zeros(H, np.int64), np.full(H, O - 1), step=1, pen=0.0)


def window_ok(ok, P):
    """ok_win[y, x]: Fenster [y:y+P, x:x+P] liegt ganz in ok."""
    c = np.pad(ok.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    return (c[P:, P:] - c[:-P, P:] - c[P:, :-P] + c[:-P, :-P]) == P * P


def fortsetzen(img, mat, x0, ziel, src, smat, sok, rng, P=48, O=16, tol=None, lam=6000.0, ncand=360, topk=4, weich=2):
    """Spalten ab x0 neu füllen: Stücke (P × P) aus src, deren Fenster ganz in sok liegt, Zeilen versetzt höchstens tol(y, stoffe)
    (Horizont und Tiefenlage bleiben), Stoff möglichst wie ziel (−1 = egal). Reihenfolge spaltenweise von links (Gemälde) nach
    rechts, je Spalte von oben nach unten; Schnitt entlang der kleinsten Abweichung zum schon Gefüllten, weich überblendet.
    img (H×W×3) und mat (H×W) werden kopiert; Rückgabe (img, mat, quelle) mit quelle = Herkunft (sy, sx) je Pixel."""
    H, W = mat.shape
    step = P - O
    xs = list(range(x0 - O, W - O, step))
    Wp = xs[-1] + P
    out = np.zeros((H, Wp, 3)); out[:, :W] = img; out[:, :x0] = img[:, :x0]
    m = np.full((H, Wp), -1, np.int64); m[:, :x0] = mat[:, :x0]
    zt = np.full((H, Wp), -1, np.int64); zt[:, :W] = ziel
    have = np.zeros((H, Wp), bool); have[:, :x0] = True
    herkunft = np.full((H, Wp, 2), -1, np.int64)
    okw = window_ok(sok, P)
    rows = [np.nonzero(okw[y])[0] for y in range(okw.shape[0])]
    ys = list(range(0, H - P + 1, step))
    if ys[-1] != H - P: ys.append(H - P)
    win = np.lib.stride_tricks.sliding_window_view(src, (P, P), axis=(0, 1))       # [sy, sx, 3, P, P]
    mwin = np.lib.stride_tricks.sliding_window_view(smat, (P, P), axis=(0, 1))
    tol = tol or (lambda y, stoffe: 40)
    for x in xs:
        for y in ys:
            sl = (slice(y, y + P), slice(x, x + P))
            hv = have[sl]; cur = out[sl]; tz = zt[sl]
            stoffe = set(np.unique(tz[~hv]).tolist()) - {-1}
            t = tol(y, stoffe)
            while True:
                lo, hi = max(0, y - t), min(len(rows) - 1, y + t)
                n_row = np.array([rows[s].size for s in range(lo, hi + 1)])
                if n_row.sum() >= 40 or t > H: break
                t *= 2
            assert n_row.sum() > 0, f'keine Quelle für Zeile {y}'
            pick = rng.integers(0, n_row.sum(), min(ncand, int(n_row.sum())))
            ri = np.searchsorted(np.cumsum(n_row), pick, side='right')
            sy = lo + ri
            sx = np.array([rows[lo + r][p - (np.cumsum(n_row)[r] - n_row[r])] for r, p in zip(ri, pick)])
            cand = win[sy, sx].transpose(0, 2, 3, 1)                                    # n × P × P × 3
            cm = mwin[sy, sx]
            nh = max(1, hv.sum())
            e = (((cand - cur[None]) ** 2).sum(-1) * hv[None]).sum((1, 2)) / nh
            want = (~hv) & (tz >= 0)
            if want.any(): e = e + lam * ((cm != tz[None]) & want[None]).sum((1, 2)) / want.sum()
            best = np.argsort(e)[:topk]
            k = best[rng.integers(len(best))]
            c, cmk = cand[k], cm[k]
            # Schnitt: links und oben durch die schon gefüllten Streifen entlang der kleinsten Abweichung
            take = ~hv
            err = ((c - cur) ** 2).sum(-1)
            ol = int(hv.all(0).sum()) if hv[:, 0].all() else 0                           # gefüllte Spalten links
            ot = int(hv.all(1).sum()) if hv[0].all() else 0                              # gefüllte Zeilen oben
            M = np.ones((P, P), bool)
            if ol:
                cut = _mincut_rows(err[:, :ol])
                M &= np.arange(P)[None, :] > cut[:, None]
            if ot:
                cut = _mincut_rows(err[:ot].T.copy())
                M &= np.arange(P)[:, None] > cut[None, :]
            M |= take
            a = M.astype(np.float64)
            if weich:
                a = box(a, weich); a = np.where(take, 1.0, a)
            out[sl] = cur * (1 - a[..., None]) + c * a[..., None]
            m[sl] = np.where(a > 0.5, cmk, m[sl])
            herkunft[sl] = np.where((a > 0.5)[..., None], np.stack(np.mgrid[0:P, 0:P], -1) + np.array([sy[k], sx[k]]), herkunft[sl])
            have[sl] = True
    return out[:, :W], m[:, :W], herkunft[:, :W]


def tiefpass_angleichen(img, mat, x0, ziel_mittel, r=24, rampe=160):
    """Grobe Helligkeit/Farbe der Fortsetzung (Spalten ab x0) je Stoff an ziel_mittel[stoff][y] angleichen, damit die Stücke
    nicht wegdriften; feine Struktur bleibt. Am Gemälderand weich von 0 auf voll (rampe Spalten)."""
    out = img.copy()
    H, W = mat.shape
    w = np.clip((np.arange(W) - x0) / rampe, 0, 1)[None, :]
    for s, mittel in ziel_mittel.items():
        msk = (mat == s).astype(np.float64)
        if not msk[:, x0:].any(): continue
        den = np.maximum(blur(msk, r)[..., None], 1e-6)
        jetzt = blur(img * msk[..., None], r) / den
        soll = blur(np.broadcast_to(mittel[:, None, :], img.shape) * msk[..., None], r) / den   # gleich gefiltert: kein Randfehler
        k = (msk * w)[..., None]
        out = out + (soll - jetzt) * k
    return out
