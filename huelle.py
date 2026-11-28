"""Paket R1 'Raumhuelle und Boden' (Schalter --huelle, zusammen mit --formen --rechteck --rueckwand).

Wird von build_room.py im --web-Pfad nach formen.py und vor dem Backen aufgerufen:

    Blender -b -P build_room.py -- /tmp/pw.png 16 day --web [--bake] --formen --rechteck --rueckwand --huelle

1. Huelle: Decke, Boden, Vorder- und Rueckwand enden an den Aussenseiten der Seitenwaende (vorher ragte die Decke 2,4 m
   ueber die Seitenwaende und war als heller Streifen oben in beiden Fenstern zu sehen). Namen bleiben.
2. Deckenbalken 'ceiling_beam' in Nussholz quer durch den Raum, leicht handgemacht (Rundung, Unebenheit, 1-2 Grad).
3. Tuer in der Vorderwand (G/F1): Oeffnung in 'wall_front', Zarge 'door_jamb', Bekleidung 'door_casing', Anschlag
   'door_stop', Tuerblatt mit vier Fuellungen als eigenes Objekt 'interactive_door' (Ursprung = Drehachse an der
   Scharnierkante), Klinke 'door_handle' (Kind des Blatts, dreht mit), Baender 'door_hinge' (Messing), dahinter eine
   Blende 'door_backing' gegen Himmelslicht durch die Fugen.
4. Teppich: dicker (2,4 cm) mit weicher Kante, liegt jetzt auf dem Boden; Fransen ungleich lang und leicht schief.
5. Boden: Fischgraet nur im Browser (web/src/parkett.js, surfaces.js), hier nichts.
6. Dinge am Boden: 'interactive_football' (Kind 'football_patches'), 'interactive_climbing_shoes' (Kinder 'shoe_sole',
   'shoe_strap', 'shoe_opening'). R4: Die Kugellampen 'globe' (Papierlampen) sind entfallen (build_room.py legt sie mit
   --huelle nicht mehr an).
R4 (Rueckmeldung des Nutzers): Balkenlage ueber die ganze Decke (sechs Balken im gleichen Abstand bis zur Vorderwand),
Fussball rechts neben dem Stuhl, Kletterschuhe unter dem Schreibtisch links (beide aus view=room sichtbar).
Ohne --huelle bleibt alles wie vorher.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

DEG = math.pi / 180
SEED = 1811

# Lage der neuen Dinge (Blender-Koordinaten: x rechts, y nach hinten zur Rueckwand, z hoch)
BEAM_Y = (1.22, 1.96)            # im Startbild sichtbar, ohne das obere Wandregal zu verdecken (Augenhoehe 1,42 m)
# R4: Balkenlage ueber die ganze Decke bis zur Vorderwand, gleicher Abstand (0,74 m) wie zwischen den ersten beiden.
# Eigene Zufallsfolge, damit Teppichfransen usw. (gemeinsames rng) unveraendert bleiben.
BEAM_Y_MORE = (0.48, -0.26, -1.00, -1.74)
BEAM_TILT_MORE = ((0.6, -0.6), (-1.1, 0.5), (1.0, -0.4), (-0.7, 0.8))   # Drehung, Kippung in Grad (minimal schief)
BEAM_W, BEAM_H = 0.15, 0.16
FILL_BELOW_BEAMS = 0.06          # L1: Fuelllicht so weit unter der Balkenunterkante (siehe ceiling_beams)
BEAM_EMBED = 0.05                # R4: 5 cm in die Seitenwaende eingelassen (vorher 3,5 cm), sicher ohne Fuge
DOOR_X = 0.22                    # Tuermitte, leicht nach rechts versetzt
# Aus dem Startbild (Augenhoehe 1,42 m, Blick leicht nach unten) ist der Boden erst ab y ~ 1,0 im Bild und erst ab y ~ 1,5
# oberhalb der Ansichtsleiste; naeher an der Bank liegen die Dinge unter dem Bildrand.
# R4: Links unten liegt der grosse Titel (bis x ~ 585 px bei 1280 x 800, y 575..650), rechts unten die Ansichtsleiste
# (ab y ~ 715). Ball rechts neben dem Stuhl vor dem rechten Tischbein (Bild ~ 765/630), Schuhe unter dem Schreibtisch
# links der Mitte (Bild ~ 615/606); beide ueber bzw. neben diesen Zonen und nicht im Laufweg vor dem Tisch.
FOOTBALL = (0.58, 1.86)
SHOES = (-0.14, 2.42)            # R4: unter dem Schreibtisch (R2: links vor dem Regal, dort unter dem Titel)
SHOES_YAW = 17.0                 # Grad


def _link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def _new_object(name, bm, materials, parent=None, smooth_angle=None):
    me = bpy.data.meshes.new(name)
    if smooth_angle is not None:
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2:
                e.smooth = e.calc_face_angle(0.0) < smooth_angle
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    for m in materials:
        o.data.materials.append(m)
    o.parent = parent
    return o


def _merge(name, parts, materials, origin=Matrix.Identity(4), parent=None, smooth_angle=35 * DEG):
    """Objekte (Modifikatoren angewendet) zu einem Netz verbinden; parts = [(objekt, materialindex)], origin = Weltmatrix
    des neuen Objekts. Die Quellobjekte werden geloescht."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    inv = origin.inverted()
    for o, mi in parts:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        me.transform(inv @ o.matrix_world)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = mi
        ev.to_mesh_clear()
    for o, _ in parts:
        bpy.data.objects.remove(o, do_unlink=True)
    obj = _new_object(name, bm, materials, parent, smooth_angle)
    obj.matrix_world = origin
    return obj


def _cube(bm, lo, hi):
    """Achsparallele Box von lo bis hi in ein bmesh."""
    res = bmesh.ops.create_cube(bm, size=1.0)
    c = (Vector(lo) + Vector(hi)) / 2
    s = Vector(hi) - Vector(lo)
    for v in res['verts']:
        v.co = Vector((c.x + v.co.x * s.x, c.y + v.co.y * s.y, c.z + v.co.z * s.z))
    return res['verts']


# ───────────────────────── 1. Huelle ─────────────────────────
def trim_shell(ctx):
    by, fy, h, wt = ctx['BACK_Y'], ctx['FRONT_Y'], ctx['HEIGHT'], ctx['WALL_T']
    out = ctx['BACK_HALF'] + wt / 2                          # Aussenseite der Seitenwaende
    y0, y1 = fy - wt, by + wt                                 # Aussenseiten Vorder- und Rueckwand

    def set_box(o, lo, hi):
        """Netz der Box (beliebig skaliert/verschoben) auf lo..hi in Weltkoordinaten bringen; Name, Material bleiben."""
        o.data = o.data.copy() if o.data.users > 1 else o.data
        mw = o.matrix_world.copy()
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
        co = [v.co for v in o.data.vertices]
        a = Vector([min(c[i] for c in co) for i in range(3)])
        b = Vector([max(c[i] for c in co) for i in range(3)])
        for v in o.data.vertices:
            for i in range(3):
                t = (v.co[i] - a[i]) / (b[i] - a[i])
                v.co[i] = lo[i] + t * (hi[i] - lo[i])
        o.data.update()

    set_box(bpy.data.objects['ceiling'], (-out, y0, h), (out, y1, h + 0.1))
    set_box(bpy.data.objects['floor'], (-out, y0, -0.1), (out, y1, 0.0))
    set_box(bpy.data.objects['wall_back'], (-out, by, 0.0), (out, by + wt, h))
    print('HUELLE: Decke/Boden x +-%.3f, y %.2f..%.2f' % (out, y0, y1))


def front_wall_with_door(ctx):
    """Vorderwand als ein Netz mit Tueroeffnung (Name 'wall_front' bleibt)."""
    fy, h, wt = ctx['FRONT_Y'], ctx['HEIGHT'], ctx['WALL_T']
    out = ctx['BACK_HALF'] + wt / 2
    x0, x1, top = DOOR_X - 0.47, DOOR_X + 0.47, 2.13
    o = bpy.data.objects['wall_front']
    bm = bmesh.new()
    _cube(bm, (-out, fy - wt, 0), (x0, fy, h))
    _cube(bm, (x1, fy - wt, 0), (out, fy, h))
    _cube(bm, (x0, fy - wt, top), (x1, fy, h))
    old = o.data
    me = bpy.data.meshes.new('wall_front')
    bm.to_mesh(me)
    bm.free()
    for m in old.materials:
        me.materials.append(m)
    o.data = me
    o.matrix_world = Matrix.Identity(4)
    if old.users == 0:
        bpy.data.meshes.remove(old)


# ───────────────────────── 2. Deckenbalken ─────────────────────────
def _beam(ctx, y, yaw, roll, ph):
    M, h = ctx['M'], ctx['HEIGHT']
    inner = ctx['BACK_HALF'] - ctx['WALL_T'] / 2
    half = inner + BEAM_EMBED                                # in die Seitenwaende eingelassen
    bm = bmesh.new()
    _cube(bm, (-half, -BEAM_W / 2, -BEAM_H), (half, BEAM_W / 2, 0.012))   # 1,2 cm in der Decke
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > 1],
                              cuts=8, use_grid_fill=True)
    for v in bm.verts:
        t = v.co.x / half
        if v.co.z < 0.0:                                     # Unterseite und Seiten leicht uneben, Oberseite bleibt dicht
            v.co.z += 0.004 * math.sin(3.1 * t + ph) + 0.0025 * math.sin(9.7 * t + 2 * ph) - 0.006 * (1 - t * t)
            v.co.y += math.copysign(0.003 * math.sin(5.3 * t + ph), v.co.y)
    o = _new_object('ceiling_beam', bm, [M['wood_dark']])
    o.location = (0, y, h)
    o.rotation_euler = (roll * DEG, 0, yaw * DEG)
    mod = o.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.limit_method, mod.harden_normals = 0.022, 3, 'ANGLE', True
    o.data.shade_smooth()
    return o


def ceiling_beams(ctx, rng):
    # L1: Das Fuelllicht 'room_fill' (Flaechenlicht nach unten, build_room.py) hing auf HEIGHT - 0,1 m, also mitten in der
    # Balkenlage (Balken HEIGHT - 0,16 bis HEIGHT). Die Balkenseiten unterhalb der Lichtebene bekamen dadurch aus wenigen
    # Zentimetern Abstand das volle Fuelllicht (gemessen: Sprung in der Lightmap genau bei HEIGHT - 0,1, oranger Streifen
    # mit Treppenkante), oberhalb nichts. Jetzt haengt es knapp unter den Balken.
    fill = bpy.data.objects.get('room_fill')
    if fill:
        fill.location.z = ctx['HEIGHT'] - BEAM_H - FILL_BELOW_BEAMS
    for y, yaw, roll in zip(BEAM_Y, (1.3, -0.9), (0.7, -0.5)):
        _beam(ctx, y, yaw, roll, rng.uniform(0, 6.3))
    more = random.Random(SEED + 4)                           # R4: eigene Folge, siehe BEAM_Y_MORE
    for y, (yaw, roll) in zip(BEAM_Y_MORE, BEAM_TILT_MORE):
        _beam(ctx, y, yaw, roll, more.uniform(0, 6.3))


# ───────────────────────── 3. Tuer ─────────────────────────
def door(ctx):
    box, cyl, M = ctx['box'], ctx['cyl'], ctx['M']
    fy, wt = ctx['FRONT_Y'], ctx['WALL_T']
    c, wood, brass = DOOR_X, M['wood_dark'], M['brass']
    yb = fy - wt - 0.01                                      # Rueckseite der Zarge (ausserhalb)
    # Zarge (Futter) in der Oeffnung, Anschlag dahinter, Bekleidung raumseitig 2 cm vorstehend
    jamb = [((c - .47, yb, 0), (c - .44, fy + .01, 2.13)), ((c + .44, yb, 0), (c + .47, fy + .01, 2.13)),
            ((c - .47, yb, 2.10), (c + .47, fy + .01, 2.13))]
    stop = [((c - .44, fy - .065, 0), (c - .425, fy - .045, 2.10)), ((c + .425, fy - .065, 0), (c + .44, fy - .045, 2.10)),
            ((c - .44, fy - .065, 2.085), (c + .44, fy - .045, 2.10))]
    casing = [((c - .535, fy, 0), (c - .455, fy + .02, 2.195)), ((c + .455, fy, 0), (c + .535, fy + .02, 2.195)),
              ((c - .535, fy, 2.115), (c + .535, fy + .02, 2.195))]
    for name, parts, bev in (('door_jamb', jamb, 0), ('door_stop', stop, 0), ('door_casing', casing, .008)):
        for lo, hi in parts:
            size = tuple(b - a for a, b in zip(lo, hi))
            box(name, size, tuple((a + b) / 2 for a, b in zip(lo, hi)), wood, bevel=bev)
    box('door_backing', (1.0, 0.02, 2.2), (c, fy - wt - 0.04, 1.1), M['cream'], bevel=0)

    # Tuerblatt: Rahmen (Friese) voll stark, vier Fuellungen etwas zurueck mit breiter Fase, Kern dazwischen
    lx0, lx1, lz0, lz1 = c - .437, c + .437, 0.008, 2.097
    yf, yr = fy - .003, fy - .043                            # Vorder- und Rueckseite des Blatts
    width = lx1 - lx0
    stile, mull, rails = 0.12, 0.10, ((lz0, 0.23), (0.85, 1.0), (1.94, lz1))
    pieces = []
    pieces.append(box('door_part', (width - 0.01, 0.024, lz1 - lz0 - 0.01), ((lx0 + lx1) / 2, (yf + yr) / 2, (lz0 + lz1) / 2), wood, bevel=0))
    # L1: Friese stossen stumpf aneinander statt sich zu ueberlappen. Vorher lief der Mittelfries durch den Mittelriegel und
    # die Riegel 1 cm in die Laengsfriese: deckungsgleiche Vorderflaechen, an denen Cycles' Schattenstrahlen sofort die
    # andere Flaeche trafen (gemessen: Kreuzung Mittelfries/Riegel in der Lightmap 15-80 % dunkler, sichtbar als dunkles
    # Quadrat). Die Fasen ergeben jetzt eine schmale Fuge wie bei einer echten Rahmentuer; den Spalt dahinter deckt der Kern.
    for x0, x1 in ((lx0, lx0 + stile), (lx1 - stile, lx1)):
        pieces.append(box('door_part', (x1 - x0, yf - yr, lz1 - lz0), ((x0 + x1) / 2, (yf + yr) / 2, (lz0 + lz1) / 2), wood, bevel=.004))
    xm0, xm1 = (lx0 + lx1) / 2 - mull / 2, (lx0 + lx1) / 2 + mull / 2
    for z0, z1 in ((rails[0][1], rails[1][0]), (rails[1][1], rails[2][0])):
        pieces.append(box('door_part', (mull, yf - yr, z1 - z0), ((xm0 + xm1) / 2, (yf + yr) / 2, (z0 + z1) / 2), wood, bevel=.004))
    for z0, z1 in rails:
        pieces.append(box('door_part', (width - 2 * stile, yf - yr, z1 - z0), ((lx0 + lx1) / 2, (yf + yr) / 2, (z0 + z1) / 2), wood, bevel=.004))
    pw = (width - 2 * stile - mull) / 2
    for z0, z1 in ((rails[0][1], rails[1][0]), (rails[1][1], rails[2][0])):
        for x0 in (lx0 + stile, lx0 + stile + pw + mull):
            pieces.append(box('door_part', (pw, 0.03, z1 - z0), (x0 + pw / 2, yf - 0.006 - 0.015, (z0 + z1) / 2), wood, bevel=.016))
    hinge_axis = Matrix.Translation((lx0, yf, 0.0))           # Drehachse: Scharnierkante, Raumseite, Boden
    leaf = _merge('interactive_door', [(p, 0) for p in pieces], [wood], origin=hinge_axis)

    # Klinke mit Rosette und Schluesselschild (Messing), Kind des Blatts
    hx, hz, yh = lx1 - 0.065, 1.03, yf
    parts = [cyl('door_part', .027, .009, (hx, yh + .0045, hz), brass, verts=20, rot=(math.pi / 2, 0, 0)),
             cyl('door_part', .0085, .05, (hx, yh + .03, hz), brass, verts=10, rot=(math.pi / 2, 0, 0)),
             box('door_part', (.125, .016, .018), (hx - .055, yh + .052, hz), brass, bevel=.006),
             box('door_part', (.03, .022, .02), (hx - .118, yh + .05, hz - .004), brass, bevel=.008),
             cyl('door_part', .019, .006, (hx, yh + .003, hz - .13), brass, verts=16, rot=(math.pi / 2, 0, 0))]
    handle = _merge('door_handle', [(p, 0) for p in parts], [brass], origin=Matrix.Translation((hx, yh, hz)), smooth_angle=50 * DEG)
    bm = bmesh.new()
    _cube(bm, (-.003, -.001, -.008), (.003, .001, .008))
    hole = _new_object('door_keyhole', bm, [M['black']])
    hole.location = (hx, yh + .0065, hz - .132)
    bpy.context.view_layer.update()
    for o in (handle, hole):
        mw = o.matrix_world.copy()
        o.parent = leaf
        o.matrix_parent_inverse = leaf.matrix_world.inverted()
        o.matrix_world = mw
    # Baender an der Scharnierkante (fest an der Zarge; liegen auf der Drehachse)
    for z in (0.28, 1.06, 1.84):
        cyl('door_hinge', .0085, .11, (lx0 - 0.002, yf + .004, z), brass, verts=12)
        cyl('door_hinge', .006, .012, (lx0 - 0.002, yf + .004, z + .061), brass, verts=10)
    return leaf


# ───────────────────────── 4. Teppich ─────────────────────────
def thick_rug(ctx, rng):
    box, M = ctx['box'], ctx['M']
    rug = bpy.data.objects['woven_rug']
    top = 0.024
    for v in rug.data.vertices:                              # Netz ist in Metern (Skalierung uebernommen), Mitte z = .012
        v.co.z = top / 2 if v.co.z > 0 else -top / 2
    rug.location.z = top / 2
    for m in rug.modifiers:
        if m.type == 'BEVEL':
            m.width, m.segments = 0.0115, 4
    rug.data.update()
    for o in [o for o in bpy.data.objects if o.name.split('.')[0] in ('rug_border', 'rug_pattern')]:
        o.location.z = top + 0.0012
    # Fransen: alte weg, neue ungleich lang, leicht schief, teils gebuendelt; liegen auf dem Boden
    for o in [o for o in bpy.data.objects if o.name.split('.')[0] == 'rug_tassel']:
        bpy.data.objects.remove(o, do_unlink=True)
    edge0, edge1 = 0.60 - 0.875, 0.60 + 0.875
    for i in range(42):
        for y, s in ((edge0, -1), (edge1, 1)):
            if rng.random() < 0.04:
                continue                                     # einzelne fehlen
            length = rng.uniform(0.05, 0.09)
            x = -1.19 + i * 0.058 + rng.uniform(-0.006, 0.006)
            ang = rng.uniform(-9, 9) * DEG
            yc = y + s * (length / 2 - 0.012)
            box('rug_tassel', (0.009, length, 0.0035), (x + math.sin(ang) * length / 2 * s, yc, 0.0018), M['linen'], rot=(0, 0, -ang))


# ───────────────────────── 6. Dinge am Boden ─────────────────────────
def football(ctx, rng):
    R = 0.11
    cream = ctx['mat']('ball_cream', (0.86, 0.80, 0.70), 0.55)
    dark = ctx['mat']('ball_dark', (0.03, 0.03, 0.035), 0.55)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    assert len(bm.verts) == 12, len(bm.verts)
    # Ecken um ein Drittel der Kantenlaenge kappen: abgestumpftes Ikosaeder (12 Fuenfecke, 20 Sechsecke)
    bmesh.ops.bevel(bm, geom=bm.verts[:], offset=33.333, offset_type='PERCENT', affect='VERTICES', segments=1)
    for f in bm.faces:
        f.material_index = 1 if len(f.verts) == 5 else 0
    assert sum(len(f.verts) == 5 for f in bm.faces) == 12 and sum(len(f.verts) == 6 for f in bm.faces) == 20
    bmesh.ops.poke(bm, faces=bm.faces[:])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    for v in bm.verts:
        v.co = v.co.normalized() * R
    halves = []
    for idx in (0, 1):
        b2 = bm.copy()
        bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.material_index != idx], context='FACES')
        for f in b2.faces:
            f.material_index = 0
            f.smooth = True
        halves.append(b2)
    bm.free()
    ball = _new_object('interactive_football', halves[0], [cream])
    patches = _new_object('football_patches', halves[1], [dark], parent=ball)
    ball.location = (FOOTBALL[0], FOOTBALL[1], R)
    ball.rotation_euler = (rng.uniform(0, 6.3), rng.uniform(0, 6.3), rng.uniform(0, 6.3))
    return ball


def _shoe_profile(t):
    """Kletterschuh (Laenge 1): Breite, Hoehe, Sohlenlage, Versatz zur Grosszehe je Stelle t (0 Ferse, 1 Spitze).
    R2: stark nach unten gebogen (Gewoelbe hebt sich, Spitze und Ferse liegen auf), asymmetrisch spitz zur Grosszehe,
    hohe Fersenkappe."""
    w = 0.060 + 0.032 * math.sin(math.pi / 2 * min(1.0, t / 0.62)) - (0.074 * ((t - 0.62) / 0.38) ** 1.7 if t > 0.62 else 0)
    hgt = 0.078 - 0.016 * min(1.0, t / 0.5) - (0.044 * ((t - 0.5) / 0.5) ** 1.3 if t > 0.5 else 0)
    zb = 0.018 * math.sin(math.pi * (t - 0.14) / 0.80) ** 1.2 if 0.14 < t < 0.94 else 0.0
    off = 0.026 * max(0.0, (t - 0.5) / 0.5) ** 1.4
    return max(w, 0.016), max(hgt, 0.016), zb, off


def _shoe_section(t, length, scale=1.0, height=None, a0=0.0, a1=2 * math.pi, n=10, grow=0.0):
    w, hgt, zb, off = _shoe_profile(t)
    hgt = height if height is not None else hgt
    pts = []
    for k in range(n):
        a = a0 + (a1 - a0) * k / (n if a1 - a0 > 6.28 else n - 1)
        cy, sz = math.cos(a), math.sin(a)
        y = off + (w / 2 * scale + grow) * math.copysign(abs(cy) ** 0.7, cy)
        z = zb + hgt / 2 + (hgt / 2 + grow) * math.copysign(abs(sz) ** 0.7, sz)
        pts.append(Vector((t * length, y, max(z, zb))))
    return pts


def _loft(bm, sections, closed=True):
    rings = [[bm.verts.new(p) for p in sec] for sec in sections]
    n = len(rings[0])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n if closed else n - 1):
            bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    if closed:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            c = bm.verts.new(sum((v.co for v in ring), Vector()) / n)
            for k in range(n):
                a, b = ring[k], ring[(k + 1) % n]
                bm.faces.new((c, b, a) if rev else (c, a, b))
    return rings


def climbing_shoes(ctx, rng):
    """Zwei Kletterschuhe ohne Marke: Obermaterial Tuerkis, Gummirand (an Spitze und Ferse hochgezogen), je zwei
    Klettriemen und eine Fersenschlaufe in Sonnengelb, dunkler Einstieg. Ohne Subsurf, dafuer mehr Schnitte."""
    upper = ctx['mat']('shoe_upper', (0.03, 0.38, 0.35), 0.8)
    rubber = ctx['mat']('shoe_rubber', (0.025, 0.022, 0.02), 0.8)
    strap = ctx['mat']('shoe_strap', (0.92, 0.56, 0.05), 0.85)
    L = 0.25
    ts = [0.0, 0.025, 0.07, 0.14, 0.23, 0.33, 0.43, 0.53, 0.62, 0.71, 0.79, 0.86, 0.92, 0.96, 0.985, 1.0]
    # einer flach (Laenge entlang des Regals), einer daneben auf die Seite gekippt
    poses = [Matrix.Translation((-0.055, 0.0, 0)) @ Matrix.Rotation(97 * DEG, 4, 'Z'),
             Matrix.Translation((0.065, 0.035, 0)) @ Matrix.Rotation(71 * DEG, 4, 'Z') @ Matrix.Rotation(-78 * DEG, 4, 'X')]
    group = {'upper': [], 'sole': [], 'strap': [], 'opening': []}
    for pose in poses:
        shoe = {}
        bm = bmesh.new()
        _loft(bm, [_shoe_section(t, L, n=12) for t in ts])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        shoe['upper'] = bm
        bm = bmesh.new()
        _loft(bm, [_shoe_section(t, L, scale=1.07, grow=0.0018, n=10,
                                 height=0.013 + 0.036 * max(0.0, (t - 0.70) / 0.30) ** 0.8 + 0.03 * max(0.0, 1 - t / 0.16)) for t in ts])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        shoe['sole'] = bm
        bm = bmesh.new()
        for tc in (0.40, 0.55):
            secs = [[p + Vector((dx, 0, 0)) for p in _shoe_section(tc, L, a0=-0.2, a1=math.pi + 0.2, n=9, grow=0.003)]
                    for dx in (-0.013, 0.013)]
            _loft(bm, secs, closed=False)
        w, hgt, zb, off = _shoe_profile(0.0)                     # Fersenschlaufe: kleiner Bogen ueber der Ferse
        loop = []
        for k in range(7):
            a = math.pi * k / 6
            loop.append(Vector((0.004 - 0.013 * math.sin(a), off, zb + hgt - 0.010 + 0.028 * k / 6)))
        secs = [[p + Vector((0, dy, 0)) for p in loop] for dy in (-0.006, 0.006)]
        _loft(bm, [list(x) for x in zip(*secs)], closed=False)
        shoe['strap'] = bm
        bm = bmesh.new()
        w, hgt, zb, off = _shoe_profile(0.2)
        ring = [Vector((L * 0.2 + 0.042 * math.cos(2 * math.pi * k / 12), off + 0.022 * math.sin(2 * math.pi * k / 12), zb + hgt + 0.001))
                for k in range(12)]
        bm.faces.new([bm.verts.new(p) for p in ring])
        shoe['opening'] = bm
        for b in shoe.values():
            b.transform(pose @ Matrix.Translation((-L / 2, 0, 0)))
        low = min(v.co.z for b in (shoe['upper'], shoe['sole']) for v in b.verts)
        for k, b in shoe.items():
            b.transform(Matrix.Translation((0, 0, -low)))
            group[k].append(b)

    def joined(bms):
        out = bmesh.new()
        for b in bms:
            me = bpy.data.meshes.new('tmp')
            b.to_mesh(me)
            b.free()
            out.from_mesh(me)
            bpy.data.meshes.remove(me)
        return out
    root = _new_object('interactive_climbing_shoes', joined(group['upper']), [upper], smooth_angle=70 * DEG)
    root.location = (SHOES[0], SHOES[1], 0)
    root.rotation_euler.z = SHOES_YAW * DEG
    for key, name, m, ang in (('sole', 'shoe_sole', rubber, 70), ('strap', 'shoe_strap', strap, 60), ('opening', 'shoe_opening', rubber, 80)):
        _new_object(name, joined(group[key]), [m], parent=root, smooth_angle=ang * DEG)
    return root


def apply_huelle(ctx):
    rng = random.Random(SEED)
    trim_shell(ctx)
    front_wall_with_door(ctx)
    ceiling_beams(ctx, rng)
    door(ctx)
    thick_rug(ctx, rng)
    football(ctx, rng)
    climbing_shoes(ctx, rng)
    bpy.context.view_layer.update()
    print('HUELLE_OK')
