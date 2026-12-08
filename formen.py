"""Designprobe A4 'Formensprache', Variante 3: handgemacht mit leichter Schiefe.

Wird von build_room.py nur mit dem Schalter --formen aufgerufen (nach room_details/back_wall, vor dem Backen):

    Blender -b -P build_room.py -- preview_web.png 16 day --web [--bake] --formen

Ohne --formen bleibt die Szene unveraendert (alter Stand reproduzierbar). Arbeitet nachtraeglich ueber Objektnamen;
Objekt- und Materialnamen bleiben gleich (web/src/surfaces.js greift ueber sie).

1. Weich:     groessere Fasen mit mehr Segmenten an Moebeln (BEVELS).
2. Gedrungen: Tischplatte, Regalbretter, Fensterrahmen/-bank, Tischbeine etwas dicker (THICKEN, Oberseite bleibt);
              Polster (Bank, Stuhl) als aufgeblasene, unterteilte Kissen (PUFF).
3. Schief (Variante 3b, verstaerkt), fester Seed (SEED): drei Bilder 4-5 Grad schief, einzelne Buecher lehnen an
              Nachbarn (10-20 Grad), zwei liegen quer als Stapel, Stuhl 15 Grad verdreht und weggerollt, Kleinkram auf
              Tisch/Fensterbank 3-8 Grad, Stapel versetzt, Pinnwandzettel bis 8 Grad und deutlich gewellt, Kissen und Decke
              laessig, Vorhangsaeume ungleich lang.
Nicht veraendert: Waende, Boden, Decke, Fenster(-lage), Tisch(-lage), Regalkorpus(-lage), Monitore(-lage),
Bildschirmflaechen (m_screen, t_line, p_card, clock_display, Handy).
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

SEED = 2024
DEG = math.pi / 180

# Basisname -> (Fasenbreite m, Segmente). Breiten nach der Skalierung (Netz in Metern).
BEVELS = {
    'desk_top': (0.022, 5), 'desk_leg': (0.022, 4), 'desk_foot': (0.014, 4),
    'shelf_body': (0.032, 5), 'shelf_top': (0.020, 5), 'folder': (0.006, 2),
    'frame_top': (0.022, 4), 'frame_bottom': (0.022, 4), 'frame_l': (0.022, 4), 'frame_r': (0.022, 4),
    'frame_mullion': (0.018, 4), 'frame_bar': (0.010, 3), 'sill': (0.018, 5),
    'side_top': (0.020, 5), 'drawers': (0.030, 5), 'side_leg': (0.016, 4), 'handle': (0.008, 3),
    'bench_frame': (0.040, 5), 'bench_leg': (0.016, 3),
    'clock_body': (0.007, 4),     # R4: Uhr halb so gross (vorher 0.017)
    'm_body': (0.012, 4), 'm_base': (0.005, 3), 'm_neck': (0.008, 3),
    'keyboard': (0.007, 3), 'bar': (0.008, 3),
    'bw_top_shelf': (0.018, 5), 'bw_supply_shelf': (0.018, 5), 'bw_dado': (0.012, 4),
    'bw_frame_back': (0.008, 3), 'bw_frame_edge': (0.005, 3), 'bw_board_frame': (0.014, 4),
    'bw_pegboard': (0.016, 4),
    'lean_frame': (0.008, 3), 'books_b': (0.008, 3),
}

# Basisname -> {Achse: (neue Groesse m, Anker)}; Anker 'max' = diese Seite bleibt stehen, 'min', 'mid'.
THICKEN = {
    'desk_top': {'z': (0.056, 'max')},
    'desk_leg': {'x': (0.086, 'mid'), 'y': (0.064, 'mid')},
    'desk_foot': {'x': (0.092, 'mid'), 'z': (0.036, 'min')},
    'shelf_top': {'z': (0.052, 'max')},
    'side_top': {'z': (0.052, 'max')},
    'sill': {'z': (0.048, 'max')},
    'frame_mullion': {'x': (0.064, 'mid')},
    'frame_bar': {'z': (0.032, 'mid')},
    'bw_top_shelf': {'z': (0.058, 'max')}, 'bw_supply_shelf': {'z': (0.058, 'max')},
    'bench_leg': {'x': (0.068, 'mid'), 'y': (0.068, 'mid')},
    'side_leg': {'x': (0.062, 'mid'), 'y': (0.062, 'mid')},
}
# Fensterrahmen wachsen nach innen in die Oeffnung (Aussenkante bleibt an der Wand).
FRAME_GROW = {'frame_top': ('z', 0.078, 'max'), 'frame_bottom': ('z', 0.078, 'min'),
              'frame_l': ('x', 0.078, 'min'), 'frame_r': ('x', 0.078, 'max')}

# Polster: (Rundungsradius m, Woelbung oben m, Woelbung Seiten m, Catmull-Clark-Stufe)
PUFF = {'bench_cushion': (0.055, 0.035, 0.018, 2), 'ch_seat': (0.035, 0.022, 0.010, 1), 'ch_back': (0.035, 0.012, 0.016, 1)}

# Bilder an der Rueckwand (Mitte x, z, Breite, Hoehe wie in back_wall.framed) -> Neigung in Grad
# (Drehung um +y; vom Raum aus gesehen: + = rechte Seite tiefer).
# Dritter Wert: Verschiebung in z (m), damit die gedrehten Ecken nicht an Regal bzw. Nachbarbild stossen.
FRAME_TILT = {'mountains': ((-.35, 1.972, .49, .51), 5.0, -0.016), 'record': ((.54, 2.015, .30, .30), -4.5, 0.010),
              'small_note': ((1.02, 1.985, .18, .20), -4.0, 0.0), 'moon': ((.54, 1.785, .22, .13), 1.0, 0.0)}
# Pinnwandzettel (Reihenfolge wie back_wall.notes): Drehung in Grad (vorher -5,2 / 4,0 / 2,3 / -6,9 / 2,3 / -2,3)
CARD_TILT = (-6.0, 7.5, 3.0, -8.0, 5.0, -4.0)


def base(o):
    return o.name.split('.')[0]


def objects(name):
    return [o for o in bpy.data.objects if base(o) == name and o.type == 'MESH']


def own_mesh(o):
    if o.data.users > 1:
        o.data = o.data.copy()


def apply_scale(o):
    """Skalierung ins Netz, damit Fasen und Massaenderungen in Metern arbeiten."""
    own_mesh(o)
    sc = o.scale.copy()
    if max(abs(sc.x - 1), abs(sc.y - 1), abs(sc.z - 1)) > 1e-6:
        o.data.transform(Matrix.Diagonal((*sc, 1.0)))
        o.scale = (1.0, 1.0, 1.0)


def resize(o, axis, new, anchor):
    apply_scale(o)
    i = 'xyz'.index(axis)
    vals = [v.co[i] for v in o.data.vertices]
    lo, hi = min(vals), max(vals)
    k = new / (hi - lo)
    ref = hi if anchor == 'max' else lo if anchor == 'min' else (lo + hi) / 2
    for v in o.data.vertices:
        v.co[i] = ref + (v.co[i] - ref) * k
    o.data.update()


def set_bevel(o, width, segments):
    apply_scale(o)
    mod = next((m for m in o.modifiers if m.type == 'BEVEL'), None)
    if not width:
        return
    if mod is None:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.limit_method = 'ANGLE'
        mod.harden_normals = True
        o.data.shade_smooth()
    mod.width, mod.segments = width, segments


def puff_cushion(o, radius, top, side, levels):
    """Box -> aufgeblasenes Kissen: Stuetzkanten im Abstand radius, Oberseite/Seiten gewoelbt, Unterseite flach,
    danach Catmull-Clark (levels). Lage, Drehung, Material und Name bleiben."""
    apply_scale(o)
    for m in [m for m in o.modifiers if m.type == 'BEVEL']:
        o.modifiers.remove(m)
    co = [v.co.copy() for v in o.data.vertices]
    lo = Vector([min(c[i] for c in co) for i in range(3)])
    hi = Vector([max(c[i] for c in co) for i in range(3)])
    ctr, half = (lo + hi) / 2, (hi - lo) / 2
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=half * 2, verts=bm.verts)
    for i in range(3):
        r = min(radius, half[i] * 0.45)
        for p in (-(half[i] - r), 0.0, half[i] - r):
            no = Vector((0, 0, 0)); no[i] = 1
            pt = Vector((0, 0, 0)); pt[i] = p
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=pt, plane_no=no)
    for v in bm.verts:
        u, w, z = (v.co[i] / half[i] for i in range(3))
        if z > 0.999:                                   # Oberseite: Mitte hoch
            v.co.z += top * (1 - u * u) * (1 - w * w)
        for i, s in ((0, u), (1, w)):                   # Seiten: Bauch nach aussen, unten weniger
            if abs(s) > 0.999:
                o2 = (w if i == 0 else u)
                v.co[i] += math.copysign(side, s) * (1 - o2 * o2) * max(0.0, 1 - ((z - 0.25) / 1.25) ** 2)
        v.co += ctr
    bm.to_mesh(o.data)
    bm.free()
    o.data.shade_smooth()
    sub = o.modifiers.new('soft', 'SUBSURF')
    sub.levels = sub.render_levels = levels


def lean_pose(xn, hn, w, h, theta, z0, toward=-1):
    """Buch (Breite w, Hoehe h, Boden z0) lehnt um theta (rad) gegen einen Nachbarn, dessen zugewandte Seite bei xn
    liegt und hn hoch ist; toward=-1: Nachbar links (Kippen nach -x), +1: rechts. Liefert (x, z) der Buchmitte und den
    Drehwinkel um y (Blender: positiv kippt nach +x)."""
    reach = h * math.sin(theta) if hn >= h * math.cos(theta) else hn * math.tan(theta)
    xp = xn - toward * reach                                   # Fusspunkt der Kippkante
    cx = xp - toward * ((w / 2) * math.cos(theta) - (h / 2) * math.sin(theta))
    cz = z0 + (w / 2) * math.sin(theta) + (h / 2) * math.cos(theta)
    return cx, cz, toward * theta


def casual_bench(rng):
    """Decke laessig schraeg hingeworfen, Kissen gedreht und auf (nicht in) das Polster gelegt."""
    from mathutils.bvhtree import BVHTree
    fold_blanket()
    cushion = bpy.data.objects.get('bench_cushion')
    for o in objects('linen_pillow'):
        o.scale = (o.scale.x * 1.06, o.scale.y * 1.06, o.scale.z * 1.10)   # etwas praller
        o.rotation_euler.z += 24.0 * DEG
        o.rotation_euler.x += 6.0 * DEG
        o.location.x += 0.03
        if not cushion:
            continue
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        tree = BVHTree.FromObject(cushion.evaluated_get(dg), dg)
        to_c, from_c = cushion.matrix_world.inverted(), cushion.matrix_world
        ev = o.evaluated_get(dg)
        pts = [ev.matrix_world @ v.co for v in ev.to_mesh().vertices]
        ev.to_mesh_clear()
        worst = -1.0
        for pw in pts:
            hit = tree.ray_cast(to_c @ (pw + Vector((0, 0, 0.5))), Vector((0, 0, -1)))
            if hit[0] is not None:
                worst = max(worst, (from_c @ hit[0]).z - pw.z)
        o.location.z += worst - 0.006                    # 6 mm eingedrueckt, weich statt steckend
        print('FORMEN: Kissen angehoben um %.3f m' % (worst - 0.006))


def fold_blanket():
    """Die 15 Deckenwuelste (blanket_fold) werden eine Decke 'blanket': ein Tuch mit Dicke, im Zickzack zu drei Lagen
    gefaltet (Faltkanten vorn und hinten, oben endet der Saum kurz vor der Faltkante), weich gewellt, laessig schraeg,
    folgt der gewoelbten Polsteroberseite. Platz, Groesse (Grundriss der Wuelste) und Material bleiben."""
    from mathutils.bvhtree import BVHTree
    folds = objects('blanket_fold')
    cushion = bpy.data.objects.get('bench_cushion')
    if not folds or not cushion:
        return
    bench, mat = folds[0].parent, folds[0].data.materials[0]
    pts = [o.matrix_local @ v.co for o in folds for v in o.data.vertices]
    x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
    y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
    for o in folds:
        bpy.data.objects.remove(o, do_unlink=True)
    T, P = 0.012, 0.013                                       # Stoffdicke (Wolle), Lagenabstand (1 mm Luft)
    yA, yB = y0 + P + 0.006, y1 - P                           # Faltkanten (Mittellinie); unterste Lage ragt vorn 6 mm vor
    # Mittellinie im Querschnitt (y, z) mit Laufrichtung: Lage 0 -> Bogen bei yB -> Lage 1 -> Bogen bei yA -> Lage 2 (Saum)
    line = []

    def straight(ya, yb, z, n=9):
        s = 1 if yb > ya else -1
        line.extend((Vector((ya + (yb - ya) * k / n, z)), Vector((s, 0))) for k in range(n))

    def bend(yc, za, side, n=7):                              # Halbkreis von Lage za nach za + P, Bogen nach side
        for k in range(n):
            a = math.pi * k / n
            line.append((Vector((yc + side * P / 2 * math.sin(a), za + P / 2 - P / 2 * math.cos(a))),
                         Vector((side * math.cos(a), math.sin(a)))))
    straight(y0 + 0.002, yB, T / 2)
    bend(yB, T / 2, 1)
    straight(yB, yA, T / 2 + P)
    bend(yA, T / 2 + P, -1)
    straight(yA, yB - 0.045, T / 2 + 2 * P)
    line.append((Vector((yB - 0.045, T / 2 + 2 * P)), Vector((1, 0))))
    # geschlossener Umriss: eine Seite des Tuchs hin, die andere zurueck (Saeume schliessen die Enden)
    outer = [c + _side(n) * T / 2 for c, n in line]
    inner = [c - _side(n) * T / 2 for c, n in line]
    prof = outer + inner[::-1]
    M = 20                                                    # dicht genug, dass die Unterseite der Polsterwoelbung folgt
    bm = bmesh.new()
    rings = []
    for k in range(M + 1):
        x = x0 + (x1 - x0) * k / M
        rings.append([bm.verts.new((x, y, z)) for y, z in prof])
    n = len(prof)
    for r0, r1 in zip(rings, rings[1:]):
        for j in range(n):
            bm.faces.new((r0[j], r0[(j + 1) % n], r1[(j + 1) % n], r1[j]))
    caps = [bm.faces.new(rings[0][::-1]), bm.faces.new(rings[-1])]
    bmesh.ops.triangulate(bm, faces=caps, quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    # weich: ganze Lage gemeinsam gewellt (Lagen durchdringen sich nicht), Kanten nicht linealgerade, Lagen leicht
    # gegeneinander verschoben, oberer Saum hebt sich etwas; dann 11 Grad schraeg (wie vorher die Wuelste)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rot = Matrix.Rotation(-11.0 * DEG, 2)
    for v in bm.verts:
        x, y, z = v.co
        z0 = z
        u, w = (x - cx) / (x1 - x0), (y - cy) / (y1 - y0)
        # zu den Seitenkanten flacher (weich gerundet statt Kante); Wellen nach oben zunehmend: Unterseite bleibt auf dem
        # Polster, Lagen (1 mm Luft) beruehren sich nicht, weil beides nur mit der Hoehe skaliert
        e = max(0.0, (abs(u) - 0.30) / 0.20)
        z = z0 * (1 - 0.5 * e * e)
        z += (0.004 * math.sin(7.0 * u + 1.3) * math.cos(5.0 * w) + 0.002 * math.sin(13.0 * u - 4.0 * w)
              + 0.007 * max(0.0, 1 - 4 * u * u) * max(0.0, 1 - 4 * w * w)) * z0 / (3 * P)     # weich gewoelbt
        if z0 > T + 2 * P - T / 2 - 0.0005 and y > yB - 0.08:   # nur die oberste Lage: Saum biegt sich leicht hoch
            z += 0.0025 * ((y - (yB - 0.08)) / 0.06) ** 2 * (0.6 + 0.4 * math.sin(9.0 * u))
        y += 0.004 * math.sin(8.0 * u + 0.5) + 0.002 * math.sin(19.0 * u)
        x += 0.004 * z0 / P + 0.006 * math.sin(6.0 * w + 0.8)
        xy = rot @ Vector((x - cx, y - cy))
        v.co = (cx + xy.x, cy + xy.y, z)
    # auf das Polster legen: jede Ecke 0,5 mm ueber der Polsteroberseite an ihrer Stelle (die Polsterkanten zwischen den
    # Ecken liegen sonst bis 1,1 mm in der Decke)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    tree = BVHTree.FromObject(cushion.evaluated_get(dg), dg)
    to_c, from_c, mw = cushion.matrix_world.inverted(), cushion.matrix_world, bench.matrix_world
    for v in bm.verts:
        pw = mw @ Vector((v.co.x, v.co.y, 0.0))
        hit = tree.ray_cast(to_c @ (pw + Vector((0, 0, 1.0))), Vector((0, 0, -1)))
        assert hit[0] is not None, 'Decke ragt ueber das Polster'
        v.co.z += (from_c @ hit[0]).z - mw.translation.z + 0.0005   # Bank ungeskaliert, nur um z gedreht
    me = bpy.data.meshes.new('blanket')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('blanket', me)
    bench.users_collection[0].objects.link(o)
    o.parent = bench
    me.materials.append(mat)
    me.shade_smooth()
    set_bevel(o, 0.004, 3)                                     # Saum- und Seitenkanten rund statt scharf
    print('FORMEN: Decke aus %d Wuelsten, %d Ecken' % (len(folds), len(me.vertices)))


def _side(n):
    """Querschnitt: Normale zur Laufrichtung n (links gedreht)."""
    return Vector((-n.y, n.x))


def rotate_about(objs, center, axis, angle):
    """Objekte gemeinsam um einen Weltpunkt drehen (Elternbezug bleibt)."""
    bpy.context.view_layer.update()
    m = Matrix.Translation(center) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-center)
    for o in objs:
        o.matrix_world = m @ o.matrix_world


def world_center(o):
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return sum(pts, Vector()) / 8


def curl_card(card, rng):
    """Zettel an der Pinnwand: unterer Rand hebt sich, leichte Welle; oben (Nadel, Klebeband) bleibt flach."""
    bpy.context.view_layer.update()
    corner = rng.uniform(0.010, 0.016) * rng.choice((-1, 1))
    wave, phase = rng.uniform(0.003, 0.0045), rng.uniform(0, math.pi)
    papers = [c for c in card.children if base(c) == 'bw_paper_edge' or c.name.startswith('bw_art_')]
    if not papers:
        return
    # Kartengroesse aus dem Papier (Kartenraum: x quer, z hoch, -y zum Raum)
    inv = card.matrix_world.inverted()
    pts = [inv @ (papers[0].matrix_world @ Vector(c)) for c in papers[0].bound_box]
    hw = max(abs(p.x) for p in pts) or 1
    hh = max(abs(p.z) for p in pts) or 1
    for o in papers:
        own_mesh(o)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        # Bildflaeche und Papierkante gleich fein (sonst stach die helle Kante zwischen den Gitterpunkten durch das Bild)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=6, use_grid_fill=True)
        behind = 0.9 if base(o) == 'bw_paper_edge' else 1.0     # Kante biegt etwas weniger: bleibt hinter dem Bild
        to_card = inv @ o.matrix_world
        back = to_card.inverted()
        for v in bm.verts:
            p = to_card @ v.co
            u, t = p.x / hw, p.z / hh
            s = max(0.0, (1 - t) / 2)                     # 0 oben, 1 unten
            side = max(0.0, (u if corner > 0 else -u))
            d = s * s * (abs(corner) * side * side * 1.6 + wave * (0.5 + 0.5 * math.sin(math.pi * 1.2 * u + phase)))
            p.y -= d * behind
            v.co = back @ p
        bm.to_mesh(o.data)
        bm.free()


def apply_formen(ctx):
    rng = random.Random(SEED)
    bpy.context.view_layer.update()
    stats = {}

    # 2. Gedrungen (vor den Fasen: Masse in Metern)
    for name, axes in THICKEN.items():
        for o in objects(name):
            for axis, (new, anchor) in axes.items():
                resize(o, axis, new, anchor)
            stats[name] = stats.get(name, 0) + 1
    for name, (axis, new, anchor) in FRAME_GROW.items():
        for o in objects(name):
            resize(o, axis, new, anchor)
    # 1. Weich
    for name, (width, seg) in BEVELS.items():
        for o in objects(name):
            set_bevel(o, width, seg)
    for name, args in PUFF.items():
        for o in objects(name):
            puff_cushion(o, *args)
    casual_bench(rng)

    # 3. Schiefe (Variante 3b)
    deg = lambda a, b: rng.uniform(a, b) * DEG * rng.choice((-1, 1))
    chair = bpy.data.objects.get('chair')
    if chair:                                    # Drehstuhl: verdreht und ein Stueck vom Tisch weg (nach rechts)
        chair.rotation_euler.z += 15.0 * DEG
        chair.location.x += 0.07
        chair.location.y -= 0.03
    clock = bpy.data.objects.get('digital_clock')
    if clock:
        clock.rotation_euler.z += -5.0 * DEG
    kb = bpy.data.objects.get('keyboard')
    if kb:
        rotate_about([kb] + objects('keycap'), world_center(kb), 'Z', 4.0 * DEG)
    pad = bpy.data.objects.get('notepad')
    if pad:                                      # Block weiter gedreht, Linien liegen jetzt auf ihm (vorher achsparallel)
        rotate_about([pad], world_center(pad), 'Z', 5.0 * DEG)
        rotate_about(objects('notebook_line'), world_center(pad), 'Z', pad.rotation_euler.z)
    for o in objects('note_pen'):
        o.rotation_euler.z += 6.0 * DEG
    for o in objects('loose_paper'):
        o.rotation_euler.z += deg(2, 4)
    # Buecherstapel am Beistelltisch: Lagen versetzt
    for o in bpy.data.objects:
        if base(o) == 'stacked_book':
            o.location.x += rng.uniform(-0.015, 0.015)
            o.location.y += rng.uniform(-0.012, 0.012)
            o.rotation_euler.z += deg(1, 4)
    for o in objects('books_b'):
        o.rotation_euler.z += 4.0 * DEG
        o.location.x += 0.012
    # Liegender Stapel auf dem oberen Wandregal: versetzt, Seitenstreifen drehen mit
    flats = sorted(objects('bw_flat_book'), key=lambda o: o.location.z)
    pages = sorted(objects('bw_flat_pages'), key=lambda o: o.location.z)
    for i, (fb, pg) in enumerate(zip(flats, pages)):
        fb.location.x += (-0.012, 0.016, -0.004)[i % 3]
        fb.location.y += (0.006, -0.010, 0.012)[i % 3]
        fb.rotation_euler.z += (-3.0, 4.0, 2.0)[i % 3] * DEG
        off = Vector((0, -0.089, 0))
        pg.location = fb.location + Matrix.Rotation(fb.rotation_euler.z, 3, 'Z') @ off
        pg.rotation_euler.z = fb.rotation_euler.z

    # Bilder an der Rueckwand: alle Teile eines Rahmens gemeinsam um seine Mitte (Wandnormale = y).
    for name, ((x, z, w, h), tilt, dz) in FRAME_TILT.items():
        parts = []
        for o in bpy.data.objects:
            b, loc = base(o), o.location
            if o.parent is None or o.parent.name != 'back_wall_details':
                continue
            if b == 'bw_art_' + name or (b in ('bw_frame_back', 'bw_mat') and abs(loc.x - x) < 1e-4 and abs(loc.z - z) < 1e-4) \
                    or (b == 'bw_frame_edge' and ((abs(abs(loc.x - x) - w / 2) < 1e-4 and abs(loc.z - z) < 1e-4)
                                                  or (abs(loc.x - x) < 1e-4 and abs(abs(loc.z - z) - h / 2) < 1e-4))):
                parts.append(o)
        if not parts:                            # Rahmen gibt es nicht (Block B: Kaertchen auf der Lochwand entfernt)
            continue
        assert len(parts) == 7, (name, [p.name for p in parts])
        rotate_about(parts, Vector((x, 2.74, z)), 'Y', tilt * DEG)
        for o in parts:
            o.location.z += dz

    # Obere Wandregale: ungleich tief; einzelne Buecher lehnen an Nachbarn (Gruppenursprung = Mitte unten).
    books = sorted([o for o in bpy.data.objects if base(o) == 'bw_book'], key=lambda o: o.location.x)
    for o in books:
        o.location.y += rng.uniform(-0.008, 0.028)

    def size(g):
        sp = next(c for c in g.children if base(c) == 'bw_spine')
        return sp.dimensions.x + 0.004, sp.dimensions.z
    # Reihen an Luecken > 10 cm trennen: letztes Buch der ersten Reihe und der letzten Reihe lehnen nach links,
    # erstes Buch der zweiten Reihe nach rechts (bei 13 + 7 Buechern genau die bisherigen Indizes 12, 19, 13).
    rows = [[books[0]]] if books else []
    for b in books[1:]:
        (rows[-1].append(b) if b.location.x - rows[-1][-1].location.x < 0.10 else rows.append([b]))
    plan = []
    if len(rows) >= 2 and len(rows[0]) >= 2 and len(rows[-1]) >= 3:
        plan = [(rows[0][-1], rows[0][-2], 13.0, -1), (rows[-1][-1], rows[-1][-2], 19.0, -1), (rows[-1][0], rows[-1][1], 9.0, 1)]
    for g, n, theta, toward in plan:
        n.rotation_euler.y = 0.0
        (w, h), (wn, hn) = size(g), size(n)
        xn = n.location.x - toward * wn / 2
        cx, cz, rot = lean_pose(xn, hn, w, h, theta * DEG, 0.0, toward)
        g.location.x = cx - (h / 2) * math.sin(rot)            # Ursprung der Gruppe = Mitte unten
        g.location.z = 2.305 + cz - (h / 2) * math.cos(rot)
        g.rotation_euler.y = rot

    # Regal links: ungleich tief, zwei Buecher lehnen, zwei liegen quer oben auf der Regalplatte.
    inside, x0, cw = ctx['in_l'], ctx['x0'], ctx['cw']
    spines = objects('book_spine')
    bands = objects('spine_band')
    own = {sp: [(b, b.location.y - sp.location.y, b.location.z - sp.location.z) for b in bands
                if b.parent == sp.parent and abs(b.location.x - sp.location.x) < 1e-4
                and abs(b.location.z - sp.location.z) < sp.dimensions.z / 2] for sp in spines}
    slot = {}
    for sp in spines:
        c = int((sp.location.x - x0 - 0.02) // cw)
        k = round((sp.location.x - (x0 + 0.02 + cw * c + 0.055)) / 0.055)
        r = round((sp.location.z - sp.dimensions.z / 2 - 0.055) / 0.35)
        slot[(c, r, k)] = sp
    for sp in spines:
        sp.location.y += inside * rng.uniform(-0.006, 0.010)
    for (c, r, k, theta) in ((0, 1, 4, 18.0), (3, 0, 4, 18.0)):
        sp, nb = slot.get((c, r, k)), slot.get((c, r, k - 1))
        if not sp or not nb:
            continue
        nb.rotation_euler.y = 0.0
        w, h = sp.dimensions.x, sp.dimensions.z
        z0 = 0.055 + r * 0.35
        limit = x0 + 0.02 + cw * (c + 1) - 0.017          # rechter Rand der Fachoeffnung
        while True:                                       # so weit kippen, wie das Fach Platz laesst
            t = theta * DEG
            cx, cz, rot = lean_pose(nb.location.x + nb.dimensions.x / 2, nb.dimensions.z, w, h, t, z0, -1)
            right = cx - (w / 2) * math.cos(t) + (h / 2) * math.sin(t) + w * math.cos(t)
            if right <= limit or theta <= 4:
                break
            theta -= 1.0
        print('FORMEN: Buch lehnt %.0f Grad (Fach %d/%d)' % (theta, c, r))
        sp.location.x, sp.location.z, sp.rotation_euler.y = cx, cz, rot
    top = ctx['SH_H'] + 0.0355                   # Oberseite der Regalplatte (nach THICKEN)
    lying = [slot.get((4, 1, 3)), slot.get((4, 1, 4))]
    zz = 0.0
    for i, sp in enumerate([s for s in lying if s]):
        resize(sp, 'y', 0.15, 'max' if inside > 0 else 'min')   # liegend sieht man die Tiefe: echte Buchtiefe
        w = sp.dimensions.x
        front = ctx['WALL_T'] / 2 + ctx['SH_D'] - 0.02
        sp.location = Vector((x0 + 0.66 + i * 0.018, inside * (front - 0.075), top + zz + w / 2))
        sp.location.y += inside * (0.075 - 0.0225)          # Ruecken (Baender) bleibt vorne
        sp.rotation_euler = (0.0, -90.0 * DEG, (-4.0 + 9.0 * i) * DEG)
        zz += w
    for sp, lst in own.items():
        R = sp.rotation_euler.to_matrix()
        for b, dy, dz in lst:
            b.location = sp.location + R @ Vector((0, dy, dz))
            b.rotation_euler = sp.rotation_euler.copy()
    for o in objects('folder'):
        o.rotation_euler.y += rng.uniform(-2.5, 2.5) * DEG

    # Pinnwandzettel: staerker gedreht und deutlich gewellt/abstehend.
    cards = sorted([o for o in bpy.data.objects if base(o) == 'bw_card'], key=lambda o: -o.location.y)
    for card, tilt in zip(cards, CARD_TILT):
        card.rotation_euler.y = tilt * DEG
        curl_card(card, rng)

    # Vorhaenge: Saeume ungleich lang (oben an der Stange bleibt alles).
    for o in objects('curtain_fold'):
        resize(o, 'z', o.dimensions.z + rng.uniform(-0.04, 0.025), 'max')

    bpy.context.view_layer.update()
    print('FORMEN_OK', sorted(stats))
