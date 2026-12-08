"""Paket R3 'Seitenwaende, Regal, Pflanzen' (Schalter --seiten, nach --formen --rechteck --rueckwand --huelle --tisch).

Wird von build_room.py im --web-Pfad nach tisch.py und vor dem Backen aufgerufen. Alles in Weltkoordinaten
(Blender: x rechts, y nach hinten, z hoch; linke Wand innen bei x = -2,025, rechte bei +2,025).

1. Regal links: echter Korpus 'shelf_body' (Seiten, Boeden, Trennwaende, Sockel) mit Rueckwand 'shelf_back';
   Buecher in Gruppen mit Buchblock ('book_spine' je Farbe, 'book_pages', Titelfelder 'book_label', Praegebalken
   'spine_band'), liegende Stapel, angelehnte und ein umgekipptes Buch, Buchstuetzen 'book_end', Holzkiste 'shelf_box',
   Ablagebox 'shelf_file_box', Foto 'shelf_photo_frame'/'shelf_photo_art', kleine Pflanze 'plant_shelf'.
2. Lebenslauf-Buch 'interactive_cv_book' (Ursprung untere hintere Kante) mit Deckel 'cv_book_cover' (Drehachse am Ruecken),
   Buchblock 'cv_book_pages', Praegung als Flaechen 'cv_book_spine_label'/'cv_book_cover_label' (im Browser gezeichnet).
3. Pflanzen (foliage.py): Monstera 'plant_monstera' am Boden vorne links, zwei Blattschoepfe 'plant_shelf_a/b' auf dem
   Regal, 'plant_sill' auf der rechten Fensterbank; Toepfe 'flower_pot'. Blaetter beweglich (Raumlicht), werfen Schatten.
4. Glas 'window_glass_l'/'window_glass_r' (nicht gebacken, kein Schatten; Material im Browser: window-glass.js).
5. Vorhaenge 'curtain_fold' (je Fenster zwei Bahnen, Falten laufen nach unten auseinander, auf 2/3 Hoehe gerafft),
   Raffhalter 'curtain_tie' (Messing).
6. Schubladenschrank 'drawers' auf konischen Fuessen 'drawer_foot', Kassettenfronten 'drawer_front', runde Knaeufe
   'handle', alle Schubladen geschlossen und buendig, gleiche Fugen (C1).
7. Beistelltisch: Leseliste 'interactive_reading_list' (5 liegende Buecher 'reading_book', Ruecken 'reading_spine_<i>'),
   aufgeschlagenes Buch 'open_book_*', Untersetzer 'coaster' unter der Tasse.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

from huelle import _cube, _merge, _new_object

DEG = math.pi / 180
SEED = 3311

# Regal links (Weltkoordinaten): Wandseite x = -2,025, Vorderkante -1,625; y 0,65 .. 2,60; Hoehe 0,76.
SX, SD = -2.025, 0.40
SY0, SY1 = 0.65, 2.60
T = 0.022                                  # Brettstaerke
ROWS = ((0.075, 0.380), (0.410, 0.735))    # lichte Hoehe unten / oben
COLS = 5
CW = (SY1 - SY0 - 2 * T - (COLS - 1) * T) / COLS


def base(o):
    return o.name.split('.')[0]


def wbox(bm, y0, y1, d0, d1, z0, z1):
    """Box im Regal-Rahmen: y entlang, d Tiefe ab Wand (x = SX + d), z hoch."""
    _cube(bm, (SX + d0, y0, z0), (SX + d1, y1, z1))


def remove(objs):
    for o in list(objs):
        if o.name in bpy.data.objects:
            for c in list(o.children_recursive):
                bpy.data.objects.remove(c, do_unlink=True)
            bpy.data.objects.remove(o, do_unlink=True)


# ───────────────────────── 1. Regal ─────────────────────────
def col_range(c):
    y0 = SY0 + T + c * (CW + T)
    return y0, y0 + CW


def carcass(ctx):
    M = ctx['M']
    body = bpy.data.objects['shelf_body']
    bm = bmesh.new()
    wbox(bm, SY0, SY0 + T, 0.012, SD, 0.0, 0.76)                 # Seiten
    wbox(bm, SY1 - T, SY1, 0.012, SD, 0.0, 0.76)
    wbox(bm, SY0 + T, SY1 - T, 0.012, SD - 0.02, 0.0, 0.05)       # Sockel, leicht zurueck
    wbox(bm, SY0 + T, SY1 - T, 0.012, SD, 0.05, ROWS[0][0])       # Boden
    wbox(bm, SY0 + T, SY1 - T, 0.012, SD, ROWS[0][1], ROWS[1][0])  # Zwischenboden (dicker)
    wbox(bm, SY0 + T, SY1 - T, 0.012, SD, ROWS[1][1], 0.76)       # Deckboden
    for c in range(1, COLS):
        y = col_range(c)[0]
        wbox(bm, y - T, y, 0.012, SD - 0.004, ROWS[0][0], ROWS[1][1])
    old = body.data
    me = bpy.data.meshes.new('shelf_body')
    bm.to_mesh(me)
    bm.free()
    for m in old.materials:
        me.materials.append(m)
    body.data = me
    body.parent = None
    body.matrix_world = Matrix.Identity(4)
    body.modifiers.clear()
    bev = body.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method, bev.harden_normals = 0.003, 1, 'ANGLE', True
    bm = bmesh.new()
    wbox(bm, SY0, SY1, 0.0, 0.012, 0.0, 0.76)
    _new_object('shelf_back', bm, [M['wood_dark']])


class Books:
    """Sammelt Buecher als wenige Netze: Einband je Farbe, Buchblock oben, Titelfelder, Praegebalken."""

    def __init__(self, ctx, rng):
        M = ctx['M']
        self.rng = rng
        self.colors = [M[k] for k in ('c_blue', 'wood_dark', 'c_magenta', 'c_green', 'linen', 'terracotta', 'charcoal', 'red', 'bw_olive', 'c_amber', 'bw_blue', 'bw_mustard')]
        self.cover = {i: bmesh.new() for i in range(len(self.colors))}
        self.pages, self.labels, self.bands = bmesh.new(), bmesh.new(), bmesh.new()
        self.M = M

    def book(self, matrix, t, h, d, color=None, label=None, bands=None):
        """Buch stehend: Ruecken bei x = 0 (zeigt +x, in den Raum), Tiefe nach -x, Dicke y, Hoehe z; matrix = Lage."""
        rng = self.rng
        ci = rng.randrange(len(self.colors)) if color is None else color
        b = self.cover[ci]
        bulge = min(0.004, t * 0.12)
        vs = {}
        for name, p in (('a', (-d, -t / 2, 0)), ('b', (0, -t / 2, 0)), ('c', (bulge, 0, 0)), ('e', (0, t / 2, 0)), ('f', (-d, t / 2, 0))):
            vs[name] = b.verts.new(matrix @ Vector(p))
            vs[name.upper()] = b.verts.new(matrix @ Vector((p[0], p[1], h)))
        a, bb, c, e, f, A, B, C, E, F = (vs[k] for k in 'abcefABCEF')
        for quad in ((a, bb, B, A), (bb, c, C, B), (c, e, E, C), (e, f, F, E), (f, a, A, F)):
            b.faces.new(quad)
        b.faces.new((A, B, C, E, F))
        # Buchblock: heller Streifen oben, etwas hinter dem Ruecken und zwischen den Deckeln
        _box_m(self.pages, matrix, (-d + 0.002, -t / 2 + 0.0016, h - 0.004), (-0.004, t / 2 - 0.0016, h + 0.0012))
        if label is None:
            label = rng.random() < 0.45
        if label:                                    # Titelfeld auf dem Ruecken
            z0 = h * rng.uniform(0.55, 0.68)
            _box_m(self.labels, matrix, (0.0, -t * 0.32, z0), (bulge + 0.0012, t * 0.32, z0 + min(0.05, h * 0.16)))
        if bands is None:
            bands = rng.random() < 0.5
        if bands:                                    # zwei goldene Praegebalken
            for zz in (0.03, h - 0.035):
                _box_m(self.bands, matrix, (0.0, -t * 0.42, zz), (bulge + 0.001, t * 0.42, zz + 0.005))

    def build(self):
        for i, b in self.cover.items():
            if len(b.verts):
                _new_object('book_spine', b, [self.colors[i]], smooth_angle=35 * DEG)
            else:
                b.free()
        _new_object('book_pages', self.pages, [self.M['paper']])
        _new_object('book_label', self.labels, [self.M['paper']])
        _new_object('spine_band', self.bands, [self.M['brass']])


def _box_m(bm, matrix, lo, hi):
    vs = _cube(bm, lo, hi)
    for v in vs:
        v.co = matrix @ v.co


def book_matrix(y, z, spine_d, yaw=0.0, lean=0.0, pivot_y=None):
    """Stehendes Buch im Regal: Ruecken bei Tiefe spine_d, Mitte y, Boden z; lean kippt um die Unterkante (Grad)."""
    m = Matrix.Translation((SX + spine_d, y, z)) @ Matrix.Rotation(yaw * DEG, 4, 'Z')
    if lean:
        return m @ Matrix.Rotation(lean * DEG, 4, 'X')
    return m


def fill_row(books, y, y_end, z, hmax, rng, count=None, depth=(0.15, 0.23), heights=(0.17, 0.29)):
    """Buecher aufrecht von y bis hoechstens y_end; liefert das Ende."""
    n = 0
    while True:
        t = rng.uniform(0.02, 0.05)
        if y + t > y_end or (count is not None and n >= count):
            return y
        h = min(hmax - 0.012, rng.uniform(*heights))
        d = rng.uniform(*depth)
        books.book(book_matrix(y + t / 2, z, SD - 0.012 - rng.uniform(0, 0.02), yaw=rng.uniform(-1.5, 1.5)), t, h, d)
        y += t + rng.uniform(0.0, 0.003)
        n += 1


def lying_stack(books, y_c, z, n, rng, spine_d=SD - 0.015):
    zz = z
    for i in range(n):
        t, w, d = rng.uniform(0.025, 0.04), rng.uniform(0.17, 0.24), rng.uniform(0.15, 0.2)
        # liegend: Ruecken zeigt in den Raum, Hoehe wird zur Breite entlang y
        m = Matrix.Translation((SX + spine_d, y_c + rng.uniform(-0.01, 0.01), zz + t / 2)) @ Matrix.Rotation(rng.uniform(-4, 4) * DEG, 4, 'Z') \
            @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((0, 0, -w / 2))
        books.book(m, t, w, d, bands=False)
        zz += t


def bookend(bm, y, z, facing):
    """L-foermige Buchstuetze aus Blech: Fuss unter den Buechern, Wange aufrecht (facing +1/-1: Seite der Buecher)."""
    _cube(bm, (SX + 0.24, y - 0.002, z), (SX + 0.37, y + 0.002, z + 0.15))
    _cube(bm, (SX + 0.24, y if facing > 0 else y - 0.09, z), (SX + 0.37, y + 0.09 if facing > 0 else y, z + 0.002))


def shelf_contents(ctx, rng):
    M, box = ctx['M'], ctx['box']
    books = Books(ctx, rng)
    ends = bmesh.new()
    (zb, hb), (zt, ht) = (ROWS[0][0], ROWS[0][1] - ROWS[0][0]), (ROWS[1][0], ROWS[1][1] - ROWS[1][0])

    # Spalte 0 (vorne): unten Gruppe + liegender Stapel, oben Buecher und ein liegender Stapel
    y0, y1 = col_range(0)
    y = fill_row(books, y0 + 0.01, y0 + 0.2, zb, hb, rng)
    lying_stack(books, y1 - 0.12, zb, 3, rng)
    y = fill_row(books, y0 + 0.005, y0 + 0.22, zt, ht, rng)
    lying_stack(books, y1 - 0.11, zt, 4, rng)
    # Spalte 1, oben: Lebenslauf-Buch (eigene Funktion), daneben Stuetze und Buecher; unten Kiste und Buecher
    y0, y1 = col_range(1)
    bookend(ends, y0 + 0.004, zt, -1)
    fill_row(books, y0 + 0.008, y0 + 0.17, zt, ht, rng, count=4)
    y = y0 + 0.01
    box('shelf_box', (0.30, 0.17, 0.13), (SX + 0.2, y + 0.085, zb + 0.065), M['wood'], bevel=0.006)
    box('shelf_box_inner', (0.27, 0.14, 0.004), (SX + 0.2, y + 0.085, zb + 0.11), M['charcoal'], bevel=0)
    fill_row(books, y + 0.19, y1 - 0.01, zb, hb, rng)
    # Spalte 2: unten hohe Buecher, eine Luecke mit umgekipptem Buch; oben Buecher und kleine Pflanze
    y0, y1 = col_range(2)
    y = fill_row(books, y0 + 0.006, y0 + 0.17, zb, hb, rng, heights=(0.24, 0.30))
    # Paket K: umgekippt, steht mit der Unterkante auf dem Boden und lehnt oben an der linken (hohen) Gruppe; die Neigung
    # fuellt genau die Luecke bis zur rechten Gruppe (ab y1 - 0,08), Breite h*sin + t*cos. gap: Luft rechts (Nachbarn stehen leicht schief).
    t, h, d, gap = 0.035, 0.24, 0.18, 0.004
    y -= 0.002                                    # fill_row laesst hinter dem letzten Buch 0..3 mm Luft (hier 2,6 mm)
    lean = math.asin((y1 - 0.08 - y - gap) / math.hypot(h, t)) - math.atan2(t, h)
    books.book(book_matrix(y + h * math.sin(lean), zb, SD - 0.02, lean=lean / DEG) @ Matrix.Translation((0, t / 2, 0)), t, h, d, bands=True)
    fill_row(books, y1 - 0.08, y1 - 0.005, zb, hb, rng, count=2)
    y = fill_row(books, y0 + 0.006, y0 + 0.16, zt, ht, rng)
    pot_and_plant(ctx, rng, Vector((SX + SD - 0.12, y + 0.08, zt)), 'plant_shelf', small=True)
    fill_row(books, y + 0.17, y1 - 0.005, zt, ht, rng)
    # Spalte 3: unten Ablagebox mit Heften und Buecher; oben Buecher, Foto, angelehntes Buch
    y0, y1 = col_range(3)
    fb = bmesh.new()
    _cube(fb, (SX + 0.13, y0 + 0.008, zb), (SX + SD - 0.03, y0 + 0.11, zb + 0.08))
    _cube(fb, (SX + 0.13, y0 + 0.008, zb), (SX + 0.2, y0 + 0.11, zb + 0.26))
    for wall in (y0 + 0.008, y0 + 0.104):
        _cube(fb, (SX + 0.13, wall, zb), (SX + SD - 0.03, wall + 0.006, zb + 0.08))
    _new_object('shelf_file_box', fb, [ctx['mat']('file_box', (0.03, 0.09, 0.06), 0.8)], smooth_angle=30 * DEG)
    for k in range(4):
        books.book(Matrix.Translation((SX + 0.21, y0 + 0.02 + k * 0.022, zb)) @ Matrix.Rotation(-8 * DEG, 4, 'X'), 0.012, 0.23, 0.16, label=False, bands=False)
    fill_row(books, y0 + 0.125, y1 - 0.005, zb, hb, rng)
    y = fill_row(books, y0 + 0.008, y0 + 0.13, zt, ht, rng)
    lean_t, lean_h = 0.03, 0.25
    books.book(book_matrix(y + 0.06, zt, SD - 0.016, lean=-16) @ Matrix.Translation((0, -lean_t / 2, 0)), lean_t, lean_h, 0.19)
    photo(ctx, Vector((SX + 0.2, y1 - 0.085, zt)))
    # Spalte 4 (hinten): unten Buecher mit Stuetze, oben Buecher
    y0, y1 = col_range(4)
    y = fill_row(books, y0 + 0.006, y1 - 0.03, zb, hb, rng)
    bookend(ends, y + 0.004, zb, -1)
    y = fill_row(books, y0 + 0.006, y0 + 0.2, zt, ht, rng)
    lying_stack(books, y1 - 0.1, zt, 3, rng)
    books.build()
    _new_object('book_end', ends, [M['black']])


def photo(ctx, p):
    M = ctx['M']
    bm = bmesh.new()
    w, h = 0.12, 0.15
    m = Matrix.Translation(p) @ Matrix.Rotation(-14 * DEG, 4, 'Z') @ Matrix.Rotation(-8 * DEG, 4, 'Y')   # schraeg, lehnt
    for lo, hi in (((-0.006, -w / 2, 0), (0.0, w / 2, 0.016)), ((-0.006, -w / 2, h - 0.016), (0.0, w / 2, h)),
                   ((-0.006, -w / 2, 0), (0.0, -w / 2 + 0.016, h)), ((-0.006, w / 2 - 0.016, 0), (0.0, w / 2, h)),
                   ((-0.012, -w / 2, 0), (-0.006, w / 2, h))):
        _box_m(bm, m, lo, hi)
    _new_object('shelf_photo_frame', bm, [M['wood_dark']])
    bm = bmesh.new()
    vs = [bm.verts.new(m @ Vector((-0.004, yy, zz))) for yy, zz in ((w / 2 - 0.016, 0.016), (-w / 2 + 0.016, 0.016), (-w / 2 + 0.016, h - 0.016), (w / 2 - 0.016, h - 0.016))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new('UVMap')
    for loop, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = (u, v)
    _new_object('shelf_photo_art', bm, [M['paper']])


# ───────────────────────── 2. Lebenslauf-Buch ─────────────────────────
CV = dict(col=1, t=0.05, h=0.305, d=0.23, proud=0.035, yaw=-12.0, lean=3.0)


def cv_book(ctx):
    M = ctx['M']
    linen = ctx['mat']('cv_linen', (0.16, 0.025, 0.035), 0.85)
    y0, y1 = col_range(CV['col'])
    t, h, d = CV['t'], CV['h'], CV['d']
    yc = y0 + 0.17 + 0.06 + t / 2                     # rechts der Stuetze und vier Buecher, freier Platz daneben
    spine_d = SD + CV['proud']
    # Ursprung: untere hintere Kante (Mitte der Dicke), Ruecken zeigt +x
    # C1: 2 mm hoeher; durch die 3-Grad-Neigung standen Unterkante (1,3 mm) und Deckelueberstand (1,9 mm) im Brett
    origin = Matrix.Translation((SX + spine_d - d, yc, ROWS[1][0] + 0.002)) @ Matrix.Rotation(CV['yaw'] * DEG, 4, 'Z') @ Matrix.Rotation(CV['lean'] * DEG, 4, 'X')
    bm = bmesh.new()
    _cube(bm, (0.0, -t / 2, 0.0), (0.004, t / 2, h))                     # Hinterschnitt (Vorderschnitt-Seite)
    _cube(bm, (0.0, -t / 2, 0.0), (d, -t / 2 + 0.004, h))                # Rueckdeckel
    _cube(bm, (d - 0.006, -t / 2, 0.0), (d + 0.002, t / 2, h))           # Ruecken
    body = _new_object('interactive_cv_book', bm, [linen], smooth_angle=35 * DEG)
    body.matrix_world = origin
    bm = bmesh.new()
    _cube(bm, (0.004, -t / 2 + 0.004, 0.004), (d - 0.006, t / 2 - 0.004, h - 0.004))
    pages = _new_object('cv_book_pages', bm, [M['paper']], parent=body)
    # Deckel: Drehachse am Ruecken (senkrecht), aussen auf der +y-Seite
    bm = bmesh.new()
    _cube(bm, (-d - 0.003, -0.004, -0.003), (0.002, 0.0, h + 0.003))
    cover = _new_object('cv_book_cover', bm, [linen], parent=body)
    cover.matrix_basis = Matrix.Translation((d, t / 2, 0))
    # Praegung als Flaechen mit UV (Browser zeichnet Gold auf Weinrot)
    def label(name, pts, parent):
        b = bmesh.new()
        vs = [b.verts.new(p) for p in pts]
        f = b.faces.new(vs)
        uv = b.loops.layers.uv.new('UVMap')
        for loop, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = q
        return _new_object(name, b, [M['paper']], parent=parent)
    x = d + 0.0025
    label('cv_book_spine_label', [(x, -t / 2 + 0.003, 0.012), (x, t / 2 - 0.003, 0.012), (x, t / 2 - 0.003, h - 0.012), (x, -t / 2 + 0.003, h - 0.012)], body)
    label('cv_book_cover_label', [(0.0, 0.0006, 0.0), (-d, 0.0006, 0.0), (-d, 0.0006, h), (0.0, 0.0006, h)], cover)
    return body


# ───────────────────────── 3. Pflanzen ─────────────────────────
def leaf_mats(ctx):
    M = ctx['M']
    light = bpy.data.materials.get('bw_leaf_light') or ctx['mat']('bw_leaf_light', (0.29, 0.40, 0.07), 0.6)
    return [M['leaf_dark'], M['leaf'], light]


def monstera_leaf(f, base, direction, facing, L, rng):
    """Monstera-Blatt: gerundete Herzform, 3-4 geschwungene Schlitze je Seite vom Rand bis kurz vor die Mittelrippe,
    1-3 ovale Loecher neben der Rippe. Raster aus Querlinien (t: 0 Ansatz .. 1 Spitze) und Laengslinien (s: 0 Rippe ..
    1 Rand). Ein Schlitz ist ein Keil zwischen zwei Querlinien (am Rand offen, spitz vor der Rippe); ein Loch ist ein
    Oval (8 Punkte) in einer Rasterzelle, mit einem Ring aus Dreiecken an die Zellecken angeschlossen."""
    # Gleich viele Zuege aus rng wie die alte Fassung (9er-Raster), damit Regal, Vorhaenge und Lesecke gleich bleiben.
    lr = random.Random(sum([rng.choice((3, 5)), rng.choice((4, 6)), rng.choice((3, 5))] + [rng.random() for _ in range(12)]))
    d = Vector(direction).normalized()
    n = (Vector(facing) - d * Vector(facing).dot(d)).normalized()
    side = d.cross(n)
    S = (0.0, 0.05, 0.22, 0.45, 0.72, 1.0)                    # Laengslinien; 0..0,05 ist die helle Rippe
    W = L * 0.48

    def width(t):                                             # Halbbreite: breiter Grund, Viertelellipse zur runden Spitze
        if t < 0.35:
            return W * (0.72 + 0.28 * math.sin(math.pi / 2 * t / 0.35))
        return W * math.sqrt(max(0.0, 1 - ((t - 0.35) / 0.65) ** 2))

    def point(t, s, sgn):
        u = t + s * s * (0.6 * t * (1 - t) - 0.09 * (1 - t) ** 3)   # Linien schwingen zur Spitze, Grund herzfoermig
        w = width(t)
        c = Vector(base) + d * (u * L) - n * (0.14 * L * u * u)
        return tuple(c + side * (sgn * s * w) - n * (0.10 * w * s * s))

    def mat(k, t):
        return 2 if k == 0 else (0 if t < 0.45 else 1)

    def face(q, sgn, m):
        f.faces.append(tuple(q) if sgn > 0 else tuple(q[::-1]))
        f.mats.append(m)

    cuts = [lr.uniform(c - 0.02, c + 0.02) for c in (0.22, 0.40, 0.57, 0.74)]
    slits = {sgn: set(lr.sample(range(4), lr.randint(3, 4))) for sgn in (-1, 1)}
    holes = {sgn: set(lr.sample((1, 2, 3), lr.randint(0, 2))) for sgn in (-1, 1)}   # Lappen mit Loch
    if not holes[-1] and not holes[1]:
        holes[lr.choice((-1, 1))] = {2}
    # Querlinien je Seite (t je Laengslinie) und Art des Bands darueber: None Blatt, 'slit' Schlitz, ('hole', lappen)
    rows, kinds = {-1: [[0.0] * len(S)], 1: [[0.0] * len(S)]}, []
    prev = 0.0
    for j, tc in enumerate(cuts + [1.0]):
        bands = 3 if tc >= 1.0 else 2
        for b in range(1, bands + 1):
            t = prev + (tc - prev) * b / bands
            for sgn in (-1, 1):
                rows[sgn].append([t] * len(S))
            kinds.append(('hole', j) if b == 1 and j in (1, 2, 3) else None)
        if tc >= 1.0:
            break
        g = 0.055
        for sgn in (-1, 1):                                    # Schlitz: Keil, am Rand breit, endet spitz vor der Rippe
            k0 = lr.choice((2, 3)) if j in slits[sgn] else len(S)
            rows[sgn].append([tc + (g * ((s - S[k0]) / (1 - S[k0])) ** 0.7 if k >= k0 else 0.0) for k, s in enumerate(S)])
        kinds.append('slit')
        prev = tc + g
    for sgn in (-1, 1):
        R = rows[sgn]
        idx = []
        for row in R:
            idx.append([len(f.verts) + k for k in range(len(S))])
            f.verts.extend(point(row[k], s, sgn) for k, s in enumerate(S))
        for i, kind in enumerate(kinds):
            lo, hi = R[i], R[i + 1]
            for k in range(len(S) - 1):
                g0, g1 = hi[k] - lo[k] > 1e-9, hi[k + 1] - lo[k + 1] > 1e-9
                if kind == 'slit' or not (g0 or g1):
                    continue                                  # Schlitz (Keil ab Laengslinie k0), oder Band ohne Breite
                q = [idx[i][k], idx[i][k + 1], idx[i + 1][k + 1], idx[i + 1][k]]
                tm = (lo[k] + hi[k + 1]) / 2
                if isinstance(kind, tuple) and kind[1] in holes[sgn] and k == 1:
                    # ovales Loch: 8 Punkte im Zellinneren, Ring zu den 4 Ecken (12 Dreiecke)
                    ring = []
                    for a in range(8):
                        ang = a * math.pi / 4
                        ss = (S[1] + S[2]) / 2 + 0.44 * (S[2] - S[1]) * math.cos(ang)
                        tt = (lo[k] + hi[k]) / 2 + 0.36 * (hi[k] - lo[k]) * math.sin(ang)
                        ring.append(len(f.verts))
                        f.verts.append(point(tt, ss, sgn))
                    corner = {1: q[2], 3: q[3], 5: q[0], 7: q[1]}   # Zellecke je Achtelrichtung (cos: s, sin: t)
                    for c, v in corner.items():
                        face((v, ring[(c + 1) % 8], ring[c]), sgn, mat(k, tm))
                        face((v, ring[c], ring[c - 1]), sgn, mat(k, tm))
                        nxt = corner[(c + 2) % 8]
                        face((v, nxt, ring[(c + 1) % 8]), sgn, mat(k, tm))
                    continue
                if not g0:
                    q.pop(3)
                elif not g1:
                    q.pop(2)
                face(q, sgn, mat(k, tm))


def pot_and_plant(ctx, rng, p, name, small=False, pot_mat=None, pot_r=0.055, count=22, lengths=(0.06, 0.12)):
    from foliage import Foliage
    M = ctx['M']
    r = 0.035 if small else pot_r
    h = 0.05 if small else pot_r * 1.25
    ctx['cyl']('flower_pot', r * 0.8, h, (p.x, p.y, p.z + h / 2), pot_mat or M['bw_clay'], r_top=r, verts=16)
    ctx['cyl']('flower_pot', r * 1.06, 0.008, (p.x, p.y, p.z + h), pot_mat or M['bw_clay'], verts=16)
    f = Foliage()
    if small:                                                  # kleiner Kaktus/Sukkulente: kurze, dicke Blaetter
        f.rosette(Vector((p.x, p.y, p.z + h)), rng, (0, 1, 2), count=12, length=(0.03, 0.05), spread=0.55)
    else:
        f.rosette(Vector((p.x, p.y, p.z + h)), rng, (0, 1, 2), count=count, length=lengths, spread=0.6)
    return f.build(name, leaf_mats(ctx))


def plants(ctx, rng):
    from foliage import Foliage
    M = ctx['M']
    remove([o for o in bpy.data.objects if base(o) in ('monstera', 'zz', 'sill_plant', 'sill_pot')])
    # Monstera am Boden vorne links (vor dem Regalende), Blaetter niedrig und in den Raum: rahmt, verdeckt den See kaum
    P = Vector((-1.74, 0.36, 0.0))
    ctx['cyl']('flower_pot', 0.15, 0.30, (P.x, P.y, 0.15), M['pot_grey'], r_top=0.18, verts=20)
    ctx['cyl']('flower_pot', 0.19, 0.02, (P.x, P.y, 0.30), M['pot_grey'], verts=20)
    ctx['cyl']('flower_pot', 0.165, 0.004, (P.x, P.y, 0.302), M['bw_walnut'], verts=20)
    f = Foliage()
    top = P + Vector((0, 0, 0.30))
    leaves = [(20, 0.55, 0.30), (45, 0.68, 0.38), (80, 0.65, 0.34), (-25, 0.75, 0.40), (-60, 0.45, 0.30), (35, 0.90, 0.36),
              (5, 0.95, 0.32), (-5, 0.60, 0.30)]                  # nur zum Raum hin (Wand bei x = -2,025); 2. Blatt
    # (C1) von 55 Grad/0,50 auf 45/0,68, damit es nicht in die Regalwange ragt
    for ang, hgt, L in leaves:
        a = ang * DEG
        out = Vector((math.cos(a), math.sin(a), 0))
        reach = 0.12 + 0.18 * (1 - hgt)
        tip = top + out * reach + Vector((0, 0, hgt * 0.75))
        mid = top + out * reach * 0.35 + Vector((0, 0, hgt * 0.55))
        pts = [top + out * 0.02, mid, tip]
        bez = [pts[0].lerp(pts[1], s).lerp(pts[1].lerp(pts[2], s), s) for s in (0, .25, .5, .75, 1)]
        f.stem(bez, 0.007, 0)
        monstera_leaf(f, tip, out * 0.8 + Vector((0, 0, rng.uniform(0.0, 0.35))), Vector((0, 0, 1)) + out * 0.4, L * rng.uniform(0.9, 1.1), rng)
    f.build('plant_monstera', leaf_mats(ctx))
    # Zwei Blattschoepfe auf dem Regal (vorher Bogenhanf-Kleckse), niedriger
    pot_and_plant(ctx, rng, Vector((-1.84, 2.30, 0.795)), 'plant_shelf_a', pot_mat=M['pot_white'], pot_r=0.075, count=26, lengths=(0.09, 0.17))
    pot_and_plant(ctx, rng, Vector((-1.80, 1.575, 0.795)), 'plant_shelf_b', pot_mat=M['pot_yellow'], pot_r=0.065, count=22, lengths=(0.07, 0.13))
    # Fensterbank rechts
    pot_and_plant(ctx, rng, Vector((1.96, 1.345, 0.88)), 'plant_sill', pot_mat=M['pot_white'], pot_r=0.05, count=18, lengths=(0.05, 0.10))


# ───────────────────────── 4. Glas ─────────────────────────
def glass(ctx):
    for sx, name in ((-1, 'window_glass_l'), (1, 'window_glass_r')):
        bm = bmesh.new()
        x = sx * 2.10
        y0, y1, z0, z1 = 1.07, 2.38, 0.95, 2.05
        order = ((y1, z0), (y0, z0), (y0, z1), (y1, z1)) if sx < 0 else ((y0, z0), (y1, z0), (y1, z1), (y0, z1))
        vs = [bm.verts.new((x, y, z)) for y, z in order]
        f = bm.faces.new(vs)
        uv = bm.loops.layers.uv.new('UVMap')
        for loop, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = q
        _new_object(name, bm, [ctx['mat']('window_glass', (0.9, 0.9, 0.88), 0.05)])


# ───────────────────────── 5. Vorhaenge ─────────────────────────
TIE_Z, TOP_Z = 1.70, 2.26


def curtain_panel(bm, sx, edge, outward, rng):
    """Eine Bahn: edge = Fensterkante (y), outward = Richtung von der Kante weg (+1/-1). Breite oben 0,24, gerafft auf
    0,09 in 2/3 Hoehe, unten 0,15; Falten laufen nach unten auseinander. Eine geschlossene Stoffflaeche."""
    hem = 0.80 + 0.0
    NZ, NA = 12, 19
    folds = rng.choice((5, 6))
    phase = [rng.uniform(0, 6.3) for _ in range(NA)]
    hem_dz = [rng.random() for _ in range(NA)]              # gleiche Zufallsfolge wie vorher (dort in der letzten Zeile)
    # C1 3: je Spalte 3 Zwischenpunkte (Phase und Saum linear dazwischen): runde Falten statt Saegezahn bei gleicher
    # Faltenzahl; vorher kamen nur gut 3 Punkte auf eine Falte (gezackte Kanten).
    def lerp(vals, t):
        k = min(int(t), len(vals) - 2)
        return vals[k] + (vals[k + 1] - vals[k]) * (t - k)
    NA = (NA - 1) * 3 + 1
    xw = sx * 1.965                                         # Ebene der Stange
    rows = []
    for i in range(NZ + 1):
        z = TOP_Z - (TOP_Z - hem) * i / NZ
        if z >= TIE_Z:
            k = (TOP_Z - z) / (TOP_Z - TIE_Z)
            width, inner, amp = 0.24 - 0.15 * k ** 1.3, 0.06 - 0.10 * k ** 1.2, 0.022 - 0.008 * k
        else:
            k = (TIE_Z - z) / (TIE_Z - hem)
            width, inner, amp = 0.09 + 0.07 * k ** 0.8, -0.04 + 0.05 * k ** 0.9, 0.014 + 0.026 * k
        row = []
        for j in range(NA):
            s = j / (NA - 1)
            t = s * (len(phase) - 1)
            wave = math.sin(2 * math.pi * folds * s * (1 + 0.15 * (i / NZ)) + lerp(phase, t) * 0.15)
            y = edge + outward * (-inner + width * (1 - s))
            dz = -0.035 * (lerp(hem_dz, t) if i == NZ else 0)    # ungleiche Saeume
            x = xw - sx * (0.02 + amp * (1 + wave) + 0.012 * math.sin(s * 9 + phase[0]))
            row.append((x, y, z + dz))
        rows.append(row)
    # C1 3: eine durchgehende Stoffbahn (Material beidseitig). Vorher zwei Bahnen 4 mm in x versetzt, mit offenem Rand.
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    for i in range(NZ):
        for j in range(NA - 1):
            q = (vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j])
            bm.faces.new(q[::-1] if outward * sx > 0 else q)
    # Raffhalter an der Engstelle: flacher Ring um die Bahn
    width, inner = 0.09, -0.04
    yc = edge + outward * (-inner + width / 2)
    return Vector((xw - sx * 0.03, yc, TIE_Z)), width


def curtains(ctx, rng):
    M = ctx['M']
    remove([o for o in bpy.data.objects if base(o) in ('curtain_fold', 'curtain_tie')])
    ties = bmesh.new()
    for sx in (-1, 1):
        for edge, outward in ((1.0, -1), (2.45, 1)):
            bm = bmesh.new()
            c, w = curtain_panel(bm, sx, edge, outward, rng)
            _new_object('curtain_fold', bm, [M['linen']], smooth_angle=80 * DEG)
            ring = []
            for k in range(14):
                a = 2 * math.pi * k / 14
                ring.append(c + Vector((0.032 * math.cos(a) * 1.0, (w / 2 + 0.012) * math.sin(a), 0)))
            vs = [[ties.verts.new(p + Vector((0, 0, dz))) for p in ring] for dz in (-0.014, 0.014)]
            for k in range(14):
                a, b = k, (k + 1) % 14
                ties.faces.new((vs[0][a], vs[0][b], vs[1][b], vs[1][a]))
            knob = c + Vector((sx * 0.055, outward * (w / 2 + 0.03), 0))
            bmesh.ops.create_cone(ties, cap_ends=True, segments=10, radius1=0.012, radius2=0.012, depth=0.02,
                                  matrix=Matrix.Translation(knob) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    _new_object('curtain_tie', ties, [M['brass']], smooth_angle=60 * DEG)


# ───────────────────────── 6. Schubladenschrank ─────────────────────────
def drawers(ctx):
    M = ctx['M']
    remove([o for o in bpy.data.objects if base(o) in ('drawers', 'handle')])
    x0, x1, y0, y1 = 1.555, 2.015, 0.585, 1.195
    bm = bmesh.new()
    _cube(bm, (x0, y0, 0.15), (x1, y1, 0.672))
    o = _new_object('drawers', bm, [M['wood_dark']])
    bev = o.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method, bev.harden_normals = 0.008, 2, 'ANGLE', True
    feet = bmesh.new()
    for x in (x0 + 0.04, x1 - 0.04):
        for y in (y0 + 0.04, y1 - 0.04):
            bmesh.ops.create_cone(feet, cap_ends=True, segments=10, radius1=0.013, radius2=0.022, depth=0.15,
                                  matrix=Matrix.Translation((x, y, 0.075)) @ Matrix.Rotation(3 * DEG * (1 if x > 1.8 else -1), 4, 'Y'))
    _new_object('drawer_foot', feet, [M['wood_dark']], smooth_angle=50 * DEG)
    fronts, knobs = bmesh.new(), bmesh.new()
    G = 0.01                                                                         # Fuge rundum, ueberall gleich
    hf = (0.672 - 0.15 - 4 * G) / 3
    fx = x0                                                                          # alle Fronten geschlossen, eine Ebene
    for i in range(3):
        z0 = 0.15 + G + i * (hf + G)
        z1 = z0 + hf
        _cube(fronts, (fx - 0.016, y0 + G, z0), (fx, y1 - G, z1))                    # Frontplatte
        r = 0.032
        for lo, hi in (((fx - 0.024, y0 + G, z0), (fx - 0.016, y1 - G, z0 + r)), ((fx - 0.024, y0 + G, z1 - r), (fx - 0.016, y1 - G, z1)),
                       ((fx - 0.024, y0 + G, z0), (fx - 0.016, y0 + G + r, z1)), ((fx - 0.024, y1 - G - r, z0), (fx - 0.016, y1 - G, z1))):
            _cube(fronts, lo, hi)                                                    # Kassettenrahmen
        yc, zc = (y0 + y1) / 2, (z0 + z1) / 2                                        # Knauf mittig auf der Fuellung
        bmesh.ops.create_cone(knobs, cap_ends=True, segments=10, radius1=0.007, radius2=0.007, depth=0.026,
                              matrix=Matrix.Translation((fx - 0.029, yc, zc)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
        bmesh.ops.create_uvsphere(knobs, u_segments=10, v_segments=6, radius=0.017,
                                  matrix=Matrix.Translation((fx - 0.046, yc, zc)) @ Matrix.Diagonal((0.7, 1, 1, 1)))
    _new_object('drawer_front', fronts, [M['wood_dark']], smooth_angle=30 * DEG)
    _new_object('handle', knobs, [M['brass']], smooth_angle=60 * DEG)


# ───────────────────────── 7. Beistelltisch ─────────────────────────
def reading_corner(ctx, rng):
    M, mat = ctx['M'], ctx['mat']
    remove([o for o in bpy.data.objects if base(o) == 'stacked_book'])
    top = 0.74
    g = bpy.data.objects.new('interactive_reading_list', None)
    bpy.context.scene.collection.objects.link(g)
    g.location = (1.80, 2.0, top)
    cover = mat('reading_cover', (0.86, 0.80, 0.70), 0.8)
    z = 0.0
    for i in range(5):
        t, w, d = rng.uniform(0.024, 0.036), rng.uniform(0.22, 0.26), rng.uniform(0.16, 0.19)
        m = Matrix.Translation((rng.uniform(-0.01, 0.01), rng.uniform(-0.01, 0.01), z)) @ Matrix.Rotation(rng.uniform(-4, 4) * DEG, 4, 'Z')
        bm = bmesh.new()
        _box_m(bm, m, (-d / 2 + 0.003, -w / 2, 0.0), (d / 2, w / 2, t))                 # Buch, Ruecken bei -x (zum Raum)
        _box_m(bm, m, (-d / 2 + 0.006, -w / 2 - 0.001, 0.003), (d / 2 - 0.004, w / 2 + 0.001, t - 0.003))
        b = _new_object('reading_book', bm, [cover], parent=g)
        lb = bmesh.new()
        x = -d / 2 + 0.0025
        vs = [lb.verts.new(m @ Vector(p)) for p in ((x, w / 2 - 0.004, 0.002), (x, -w / 2 + 0.004, 0.002), (x, -w / 2 + 0.004, t - 0.002), (x, w / 2 - 0.004, t - 0.002))]
        f = lb.faces.new(vs)
        uv = lb.loops.layers.uv.new('UVMap')
        for loop, q in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = q
        _new_object('reading_spine_%d' % i, lb, [M['paper']], parent=g)
        z += t
    # aufgeschlagenes Buch mit Lesezeichen (zwischen Lampe und blauem Buch)
    m = Matrix.Translation((1.78, 1.36, top)) @ Matrix.Rotation(84 * DEG, 4, 'Z')
    bm = bmesh.new()
    for s in (-1, 1):
        _box_m(bm, m, (min(s * 0.004, s * 0.118), -0.088, 0.0), (max(s * 0.004, s * 0.118), 0.088, 0.003))
    _new_object('open_book_cover', bm, [mat('open_book_cover', (0.012, 0.018, 0.05), 0.8)])
    pg = bmesh.new()
    prof = lambda u: 0.004 + 0.014 * math.sqrt(math.sin(math.pi / 2 * min(1.0, u / 0.3))) - 0.004 * max(0.0, (u - 0.3) / 0.7)
    for s in (-1, 1):
        cols = [[pg.verts.new(m @ Vector((s * (0.004 + 0.11 * i / 8), y, prof(i / 8)))) for y in (-0.084, 0.084)] for i in range(9)]
        for i in range(8):
            a, b = cols[i], cols[i + 1]
            pg.faces.new((a[0], b[0], b[1], a[1]) if s > 0 else (b[0], a[0], a[1], b[1]))
        for i in range(8):                                          # Schnitt vorne
            a, b = cols[i][0], cols[i + 1][0]
            v0, v1 = pg.verts.new(m @ Vector((a.co.x * 0 + s * (0.004 + 0.11 * i / 8), -0.084, 0.003))), pg.verts.new(m @ Vector((s * (0.004 + 0.11 * (i + 1) / 8), -0.084, 0.003)))
            pg.faces.new((v0, v1, b, a) if s < 0 else (a, b, v1, v0))
    _new_object('open_book_pages', pg, [M['paper']], smooth_angle=60 * DEG)
    rib = bpy.data.materials.get('notebook_ribbon') or mat('notebook_ribbon', (0.91, 0.56, 0.05), 0.9)
    bm = bmesh.new()
    path = [(0.006, 0.02, prof(0.05) + 0.0005), (0.012, -0.084, prof(0.1) + 0.0005), (0.014, -0.094, 0.004), (0.016, -0.12, 0.0006)]
    rows = [[bm.verts.new(m @ Vector((x + dx, y, z))) for dx in (-0.0025, 0.0025)] for x, y, z in path]
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], b[0], b[1], a[1]))
    _new_object('open_book_ribbon', bm, [rib])
    # Untersetzer unter der Tasse
    mug = bpy.data.objects.get('red_mug')
    if mug:
        p = mug.matrix_world.translation
        ctx['cyl']('coaster', 0.05, 0.004, (p.x, p.y, top + 0.002), mat('coaster', (0.03, 0.09, 0.06), 0.9), verts=16)
        mug.location.z += 0.004


def apply_seiten(ctx):
    rng = random.Random(SEED)
    kill = [o for o in bpy.data.objects if base(o) in ('cubby', 'folder') or
            (base(o) in ('book_spine', 'spine_band') and o.parent is not None and o.parent.name.startswith('wall_left')
             and (o.matrix_world.translation.z < 0.76))]
    remove(kill)
    carcass(ctx)
    shelf_contents(ctx, rng)
    cv_book(ctx)
    plants(ctx, rng)
    glass(ctx)
    curtains(ctx, rng)
    drawers(ctx)
    reading_corner(ctx, rng)
    bpy.context.view_layer.update()
    print('SEITEN_OK')
