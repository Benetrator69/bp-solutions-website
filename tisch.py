"""Paket R2 'Schreibtisch' (Schalter --tisch, zusammen mit --formen --rechteck --rueckwand --huelle).

Wird von build_room.py im --web-Pfad nach huelle.py und vor dem Backen aufgerufen. Tisch, Gestell, Monitore und die
Bildschirmflaechen bleiben; alles darauf wird neu gesetzt (Weltkoordinaten, Blender: x rechts, y nach hinten, z hoch):

0. Sparen (Dreiecksbudget): Fasen kleiner, verdeckter oder sehr schmaler Teile mit nur einem Segment.
1. Tastatur 'keyboard' (Gehaeuse) mit Kappen 'keycap' (Creme), 'keycap_accent' (Bernstein: Enter, Backspace),
   'keycap_esc' (Magenta), Handballenauflage 'wrist_rest' (Nussholz).
2. Maus 'mouse' mit 'mouse_detail' (Rad, Tastenfuge).
3. Unterlage 'desk_mat' mit Aufdruck 'desk_mat_print' (Spickzettel, im Browser gezeichnet: desk-materials.js).
4. Handy 'phone' (Huelle Nachtblau, Kamerainsel 'phone_camera', Linsen 'phone_lens') schraeg im Staender 'phone_stand'
   (Nussholz) mit Messingkante 'phone_stand_lip'; Displayflaeche 'interactive_phone_screen' (UV 0..1, im Browser belegt).
5. Notizbuch: Einband 'notebook_cover', Seiten 'notebook_page_left' ('Schreib mir') und 'interactive_notebook_page'
   (rechte Seite, UV 0..1, aufrecht aus Sitzrichtung), Buchblock 'notebook_block', Lesebaendchen 'notebook_ribbon',
   Stift 'notebook_pen' in der Falz.
6. Kleinkram: Papierstapel ('loose_paper'), Taschenrechner, Lineal, Teller mit Keks, Ladekabel, Muenzen.
7. Kopfhoerer am Staender in der Bauweise aus props.py; anklickbare Elternobjekte an der Rueckwand umbenannt:
   interactive_gamepad, interactive_globe, interactive_bull_bear, interactive_fairy_lights. R4: interactive_headphones ist
   das Elternobjekt der Kopfhoerer am Schreibtisch samt Staender (die an der Lochwand sind entfallen).
8. Stuhl neu modelliert (gleiche Gruppe 'chair', Lage und Drehung).
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

from huelle import _cube, _merge, _new_object

DEG = math.pi / 180
SEED = 2211

# Bevel nur noch mit einem Segment (Fase statt Rundung): klein, verdeckt oder 2-3 mm breit; aus Raumdistanz gleich.
ONE_SEGMENT = ('bw_panel', 'bw_frame_edge', 'book_spine', 'folder', 'bw_pages', 'bw_spine', 'bw_bracket', 'bw_cover',
               'spine_band', 'bw_shelf_lip', 'm_base', 'm_neck', 'frame_bar')

KB = (-0.10, 2.05, 3.0)          # Tastatur: Mitte x, y, Drehung (Grad)
MOUSE = (0.19, 2.02, -6.0)
MAT = (-0.48, 0.32, 1.79, 2.26)  # Unterlage x0, x1, y0, y1
STAND = (-0.57, 2.11, 12.0)      # Handystaender
NOTEBOOK = (-0.80, 1.96, 7.0)


def base(o):
    return o.name.split('.')[0]


def at(matrix, obj):
    obj.matrix_world = matrix
    return obj


def place(x, y, z, yaw_deg=0.0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw_deg * DEG, 4, 'Z')


def rounded_rect(w, d, r, seg=4):
    """Umriss eines Rechtecks mit runden Ecken (Mitte 0), gegen den Uhrzeigersinn."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for k in range(seg + 1):
            a = (a0 + 90 * k / seg) * DEG
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def slab(bm, outline, z0, z1, top=None):
    """Prisma aus einem Umriss (x, y) zwischen z0 und z1; top(x, y) -> z ueberschreibt die Oberseite."""
    lo = [bm.verts.new((x, y, z0)) for x, y in outline]
    hi = [bm.verts.new((x, y, top(x, y) if top else z1)) for x, y in outline]
    n = len(outline)
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    bm.faces.new(hi)
    bm.faces.new(lo[::-1])


def desk_top_z():
    o = bpy.data.objects['desk_top']
    return max((o.matrix_world @ Vector(c)).z for c in o.bound_box)


# ───────────────────────── 0. Sparen ─────────────────────────
def save_triangles():
    n = 0
    for o in bpy.data.objects:
        if base(o) in ONE_SEGMENT:
            for m in o.modifiers:
                if m.type == 'BEVEL' and m.segments > 1:
                    m.segments = 1
                    n += 1
    print('TISCH: %d Fasen auf ein Segment' % n)


def remove_old():
    kill = [o for o in bpy.data.objects if base(o) in ('keyboard', 'keycap', 'mouse', 'phone', 'notepad', 'notebook_line', 'note_pen')]
    hp = bpy.data.objects.get('headphones')
    if hp:
        kill += [c for c in hp.children if base(c) not in ('hp_base', 'hp_pole')]
    for o in kill:
        bpy.data.objects.remove(o, do_unlink=True)


# ───────────────────────── 1./2./3. Tastatur, Maus, Unterlage ─────────────────────────
ROWS = [  # (Breite in Einheiten, Art) je Reihe von hinten nach vorne; 15 Einheiten je Reihe
    [(1, 'esc')] + [(1, 'k')] * 12 + [(2, 'acc')],
    [(1.5, 'k')] + [(1, 'k')] * 12 + [(1.5, 'k')],
    [(1.75, 'k')] + [(1, 'k')] * 11 + [(2.25, 'acc')],
    [(2.25, 'k')] + [(1, 'k')] * 10 + [(2.75, 'k')],
    [(1.25, 'k')] * 3 + [(6.25, 'k')] + [(1.25, 'k')] * 4,
]


def keyboard(ctx, zt):
    M, mat = ctx['M'], ctx['mat']
    U, margin, gap, cap_h = 0.0245, 0.011, 0.0032, 0.0075
    W, D = 15 * U + 2 * margin, 5 * U + 2 * margin
    case_lo, case_hi = 0.014, 0.020                          # Gehaeuse vorne flacher als hinten
    top = lambda x, y: case_lo + (case_hi - case_lo) * (y + D / 2) / D
    m = place(KB[0], KB[1], zt + 0.003, KB[2])
    bm = bmesh.new()
    slab(bm, rounded_rect(W, D, 0.011), 0.0, None, top)
    case = at(m, _new_object('keyboard', bm, [M['black']], smooth_angle=40 * DEG))
    bev = case.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method = 0.003, 1, 'ANGLE'
    groups = {'k': bmesh.new(), 'acc': bmesh.new(), 'esc': bmesh.new()}
    for r, row in enumerate(ROWS):
        y = D / 2 - margin - (r + 0.5) * U
        x = -W / 2 + margin
        for units, kind in row:
            cx, w, d = x + units * U / 2, units * U - gap, U - gap
            z0 = top(cx, y) - 0.001
            b = groups[kind]
            ins = 0.0024
            lo = [b.verts.new((cx + sx * w / 2, y + sy * d / 2, z0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            hi = [b.verts.new((cx + sx * (w / 2 - ins), y + sy * (d / 2 - ins) + 0.0006, z0 + cap_h)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            dish = b.verts.new((cx, y + 0.0006, z0 + cap_h - 0.0009))
            for i in range(4):
                b.faces.new((lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]))
                b.faces.new((hi[i], hi[(i + 1) % 4], dish))
            x += units * U
    mats = {'k': M['cream'], 'acc': mat('key_amber', (0.58, 0.25, 0.05), 0.45), 'esc': mat('key_magenta', (0.58, 0.06, 0.19), 0.45)}
    for kind, name in (('k', 'keycap'), ('acc', 'keycap_accent'), ('esc', 'keycap_esc')):
        at(m, _new_object(name, groups[kind], [mats[kind]], smooth_angle=50 * DEG))
    bm = bmesh.new()
    slab(bm, rounded_rect(W, 0.068, 0.016, 3), 0.0, 0.016)
    rest = at(m @ Matrix.Translation((0, -D / 2 - 0.006 - 0.034, 0)), _new_object('wrist_rest', bm, [M['wood_dark']], smooth_angle=40 * DEG))
    bev = rest.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method, bev.harden_normals = 0.006, 2, 'ANGLE', True
    print('TISCH: Tastatur %.3f x %.3f m, %d Tasten' % (W, D, sum(len(r) for r in ROWS)))


def mouse(ctx, zt):
    M = ctx['M']
    m = place(MOUSE[0], MOUSE[1], zt + 0.003, MOUSE[2])
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
    for v in bm.verts:
        z = max(v.co.z, 0.0)
        hump = 1.0 - 0.25 * max(0.0, v.co.y) ** 2              # vorne (Tasten, +y) flacher
        v.co = Vector((v.co.x * 0.031 * (1 - 0.12 * v.co.y), v.co.y * 0.054, z * 0.026 * hump))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    at(m, _new_object('mouse', bm, [M['charcoal']], smooth_angle=80 * DEG))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0062, radius2=0.0062, depth=0.0045,
                          matrix=Matrix.Translation((0, 0.024, 0.0185)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))   # Mausrad
    prev = None                                               # Fuge zwischen linker und rechter Taste, folgt der Oberflaeche
    for i in range(7):
        yn = 0.12 + 0.82 * i / 6
        z = 0.026 * math.sqrt(max(0.0, 1 - yn * yn)) * (1 - 0.25 * yn * yn) + 0.0004
        row = [bm.verts.new((dx, yn * 0.054, z)) for dx in (-0.0007, 0.0007)]
        if prev:
            bm.faces.new((prev[0], prev[1], row[1], row[0]))
        prev = row
    at(m, _new_object('mouse_detail', bm, [M['black']], smooth_angle=50 * DEG))


def desk_mat(ctx, zt):
    x0, x1, y0, y1 = MAT
    w, d = x1 - x0, y1 - y0
    m = Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, zt))
    bm = bmesh.new()
    slab(bm, rounded_rect(w, d, 0.02, 3), 0.0, 0.003)
    at(m, _new_object('desk_mat', bm, [ctx['mat']('desk_mat', (0.03, 0.09, 0.06), 0.95)], smooth_angle=40 * DEG))
    bm = bmesh.new()
    pw, pd = w - 0.016, d - 0.016
    vs = [bm.verts.new((sx * pw / 2, sy * pd / 2, 0.0031)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new('UVMap')
    for loop, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = (u, v)
    at(m, _new_object('desk_mat_print', bm, [ctx['M']['paper']]))


# ───────────────────────── 4. Handy im Staender ─────────────────────────
def phone(ctx, zt):
    M, mat = ctx['M'], ctx['mat']
    ms = place(STAND[0], STAND[1], zt, STAND[2])
    tilt = -22 * DEG                                          # 68 Grad aufgerichtet, Display zum Sitzplatz (-y)
    bm = bmesh.new()
    _cube(bm, (-0.044, -0.034, 0.0), (0.044, 0.040, 0.012))
    stand_parts = [at(ms, _new_object('phone_stand_part', bm, [M['wood_dark']]))]
    # Ruecklehne: Brett parallel hinter dem Handy, auf der Grundplatte
    PW, PT, PH = 0.0715, 0.0078, 0.147
    foot = Vector((0, -0.018, 0.012))                         # Unterkante vorne des Handys (hinter der Messingkante)
    rot = Matrix.Rotation(tilt, 4, 'X')
    phone_m = ms @ Matrix.Translation(foot) @ rot @ Matrix.Translation((0, PT / 2, PH / 2))
    bm = bmesh.new()
    _cube(bm, (-0.03, 0.0, -0.045), (0.03, 0.009, 0.045))
    stand_parts.append(at(ms @ Matrix.Translation(foot) @ rot @ Matrix.Translation((0, PT + 0.001, 0.05)), _new_object('phone_stand_part', bm, [M['wood_dark']])))
    stand = _merge('phone_stand', [(p, 0) for p in stand_parts], [M['wood_dark']], origin=ms, smooth_angle=40 * DEG)
    bev = stand.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method, bev.harden_normals = 0.003, 2, 'ANGLE', True
    bm = bmesh.new()
    _cube(bm, (-0.042, -0.034, 0.012), (0.042, -0.026, 0.024))
    at(ms, _new_object('phone_stand_lip', bm, [M['brass']], smooth_angle=40 * DEG))
    # Handy: Umriss mit runden Ecken (x-z), Dicke y
    bm = bmesh.new()
    pts = rounded_rect(PW, PH, 0.010, 4)
    front = [bm.verts.new((x, -PT / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, PT / 2, z)) for x, z in pts]
    n = len(pts)
    for i in range(n):
        bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n]))
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    body = at(phone_m, _new_object('phone', bm, [mat('phone_case', (0.012, 0.018, 0.05), 0.55)], smooth_angle=50 * DEG))
    bev = body.modifiers.new('bevel', 'BEVEL')
    bev.width, bev.segments, bev.limit_method = 0.0014, 1, 'ANGLE'
    # Display: Rechteck knapp vor der Front, UV (0,0) unten links von vorne gesehen
    bm = bmesh.new()
    sw, sh = PW - 0.0062, PH - 0.0062
    vs = [bm.verts.new((sx * sw / 2, -PT / 2 - 0.0004, sz * sh / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)                                      # Normale nach -y (zum Betrachter)
    uv = bm.loops.layers.uv.new('UVMap')
    for loop in f.loops:
        loop[uv].uv = (0.0 if loop.vert.co.x < 0 else 1.0, 0.0 if loop.vert.co.z < 0 else 1.0)
    screen = at(phone_m, _new_object('interactive_phone_screen', bm, [mat('phone_screen', (0.01, 0.012, 0.02), 0.2)]))
    # Kamerainsel hinten (von hinten gesehen oben links), zwei Linsen; kein Logo
    bm = bmesh.new()
    slab(bm, rounded_rect(0.026, 0.026, 0.006, 3), 0.0, 0.0018)
    cam = at(phone_m @ Matrix.Translation((0.016, PT / 2, 0.054)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'),
             _new_object('phone_camera', bm, [M['charcoal']], smooth_angle=50 * DEG))
    bm = bmesh.new()
    for dx, dz in ((-0.006, 0.006), (0.006, -0.006)):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0052, radius2=0.0046, depth=0.0024,
                              matrix=Matrix.Translation((dx, dz, 0.0026)))
    at(phone_m @ Matrix.Translation((0.016, PT / 2, 0.054)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'),
       _new_object('phone_lens', bm, [mat('phone_lens', (0.02, 0.02, 0.025), 0.2)], smooth_angle=50 * DEG))
    for o in (screen,):
        o.parent = None
    return ms


def charging_cable(ctx, zt, stand_m):
    start = stand_m @ Vector((0.0, 0.045, 0.004))
    pts = [start + Vector((0, 0, zt * 0 + 0.0)), Vector((-0.60, 2.30, zt + 0.003)), Vector((-0.63, 2.52, zt + 0.003)),
           Vector((-0.61, 2.70, zt + 0.003)), Vector((-0.605, 2.745, zt - 0.01)), Vector((-0.60, 2.75, zt - 0.12))]
    cu = bpy.data.curves.new('charging_cable', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = '3D', 0.0024, 0, 5
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    sp.use_endpoint_u, sp.order_u = True, 3
    tmp = bpy.data.objects.new('cable_tmp', cu)
    bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    me.name = 'charging_cable'
    o = bpy.data.objects.new('charging_cable', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.clear()
    me.materials.append(ctx['mat']('cable', (0.86, 0.80, 0.70), 0.5))
    me.shade_smooth()


# ───────────────────────── 5. Notizbuch ─────────────────────────
def notebook(ctx, zt):
    M, mat = ctx['M'], ctx['mat']
    m = place(NOTEBOOK[0], NOTEBOOK[1], zt, NOTEBOOK[2])
    PWD, PD, SP, NU = 0.143, 0.205, 0.006, 10
    prof = lambda u: 0.006 + 0.010 * math.sqrt(math.sin(math.pi / 2 * min(1.0, u / 0.3))) - 0.004 * max(0.0, (u - 0.3) / 0.7) + 0.003
    bm = bmesh.new()
    for s in (-1, 1):
        _cube(bm, (min(s * 0.004, s * 0.156), -0.106, 0.0), (max(s * 0.004, s * 0.156), 0.106, 0.003))
    _cube(bm, (-0.006, -0.106, -0.0005), (0.006, 0.106, 0.0025))
    cover = at(m, _new_object('notebook_cover', bm, [mat('notebook_cover', (0.16, 0.025, 0.035), 0.8)], smooth_angle=40 * DEG))
    block = bmesh.new()
    for s, name in ((-1, 'notebook_page_left'), (1, 'interactive_notebook_page')):
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new('UVMap')
        cols = []
        for i in range(NU + 1):
            u = i / NU
            x = s * (SP + u * PWD)
            cols.append([bm.verts.new((x, y, prof(u))) for y in (-PD / 2, PD / 2)])
        for i in range(NU):
            a, b = cols[i], cols[i + 1]
            quad = (a[0], b[0], b[1], a[1]) if s > 0 else (b[0], a[0], a[1], b[1])
            f = bm.faces.new(quad)
            for loop in f.loops:
                u = abs(loop.vert.co.x) - SP
                tu = u / PWD if s > 0 else 1 - u / PWD
                loop[uv].uv = (tu, 0.0 if loop.vert.co.y < 0 else 1.0)
        at(m, _new_object(name, bm, [M['paper']], smooth_angle=60 * DEG))
        # Buchblock: Schnitt vorne/hinten und aussen bis auf den Einband
        for y, flip in ((-PD / 2, 1), (PD / 2, -1)):
            for i in range(NU):
                u0, u1 = i / NU, (i + 1) / NU
                x0, x1 = s * (SP + u0 * PWD), s * (SP + u1 * PWD)
                vs = [block.verts.new(p) for p in ((x0, y, 0.003), (x1, y, 0.003), (x1, y, prof(u1) - 0.0003), (x0, y, prof(u0) - 0.0003))]
                block.faces.new(vs if (flip * s) > 0 else vs[::-1])
        xo = s * (SP + PWD)
        vs = [block.verts.new(p) for p in ((xo, -PD / 2, 0.003), (xo, PD / 2, 0.003), (xo, PD / 2, prof(1) - 0.0003), (xo, -PD / 2, prof(1) - 0.0003))]
        block.faces.new(vs if s > 0 else vs[::-1])
    at(m, _new_object('notebook_block', block, [M['paper']]))
    # Lesebaendchen: aus der Falz ueber die vordere Kante
    bm = bmesh.new()
    path = [(0.010, -0.03, prof(0.03) + 0.0004), (0.016, -PD / 2 + 0.002, prof(0.07) + 0.0004), (0.019, -PD / 2 - 0.006, 0.006), (0.024, -PD / 2 - 0.03, 0.0008)]
    rows = [[bm.verts.new((x + dx, y, z)) for dx in (-0.0028, 0.0028)] for x, y, z in path]
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], b[0], b[1], a[1]))
    at(m, _new_object('notebook_ribbon', bm, [mat('notebook_ribbon', (0.91, 0.56, 0.05), 0.9)]))
    # Stift in der Falz, Kappe mit Messingclip
    pen_m = m @ Matrix.Translation((0.0015, -0.012, 0.0085)) @ Matrix.Rotation(4 * DEG, 4, 'Z') @ Matrix.Rotation(-math.pi / 2, 4, 'X')
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0046, radius2=0.0046, depth=0.13)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0046, radius2=0.0008, depth=0.014, matrix=Matrix.Translation((0, 0, -0.072)))
    at(pen_m, _new_object('notebook_pen', bm, [M['c_blue']], smooth_angle=50 * DEG))
    bm = bmesh.new()
    _cube(bm, (-0.0012, 0.0042, 0.02), (0.0012, 0.0062, 0.058))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.0049, radius2=0.0049, depth=0.004, matrix=Matrix.Translation((0, 0, 0.018)))
    at(pen_m, _new_object('notebook_pen_clip', bm, [M['brass']], smooth_angle=50 * DEG))


# ───────────────────────── 6. Kleinkram ─────────────────────────
def small_things(ctx, zt, rng):
    M, mat, box = ctx['M'], ctx['mat'], ctx['box']
    # Papierstapel: drei weitere Blaetter auf den vorhandenen
    papers = [o for o in bpy.data.objects if base(o) == 'loose_paper']
    if papers:
        c = papers[0].matrix_world.translation
        for i in range(3):
            box('loose_paper', (0.19 * 1.28, 0.14 * 1.28, 0.001), (c.x + rng.uniform(-.01, .01), c.y + rng.uniform(-.01, .01), c.z + 0.007 + i * 0.002),
                M['paper'], rot=(0, 0, rng.uniform(-.12, .12)))
    # Taschenrechner
    m = place(-0.17, 2.31, zt, -8)
    bm = bmesh.new()
    slab(bm, rounded_rect(0.078, 0.135, 0.008, 3), 0.0, 0.012)
    at(m, _new_object('calculator', bm, [M['charcoal']], smooth_angle=40 * DEG))
    bm = bmesh.new()
    _cube(bm, (-0.030, 0.034, 0.012), (0.030, 0.058, 0.0135))
    at(m, _new_object('calc_display', bm, [mat('calc_display', (0.42, 0.47, 0.34), 0.3)]))
    bm = bmesh.new()
    for r in range(5):
        for c in range(4):
            x, y = -0.0255 + c * 0.017, 0.018 - r * 0.0155
            _cube(bm, (x - 0.0062, y - 0.0052, 0.012), (x + 0.0062, y + 0.0052, 0.0148))
    at(m, _new_object('calc_keys', bm, [M['cream']]))
    # Lineal mit Strichen
    m = place(0.13, 2.30, zt, 5)
    bm = bmesh.new()
    _cube(bm, (-0.15, -0.016, 0.0), (0.15, 0.016, 0.0025))
    at(m, _new_object('ruler', bm, [M['wood']]))
    bm = bmesh.new()
    for i in range(15):
        x = -0.14 + i * 0.02
        _cube(bm, (x - 0.0005, -0.016, 0.0025), (x + 0.0005, -0.016 + (0.009 if i % 5 == 0 else 0.005), 0.0029))
    at(m, _new_object('ruler_ticks', bm, [M['black']]))
    # Teller mit Keks
    px, py = 0.84, 2.10
    ctx['cyl']('plate', 0.05, 0.012, (px, py, zt + 0.006), mat('plate', (0.86, 0.80, 0.70), 0.26), r_top=0.076, verts=24).data.shade_smooth()
    ctx['cyl']('cookie', 0.029, 0.008, (px + 0.01, py - 0.005, zt + 0.016), mat('cookie', (0.58, 0.27, 0.06), 0.9), verts=14).data.shade_smooth()
    bm = bmesh.new()
    for k in range(5):
        a, r = k * 2.4, 0.008 + 0.012 * (k % 3) / 2
        x, y = px + 0.01 + r * math.cos(a), py - 0.005 + r * math.sin(a)
        _cube(bm, (x - 0.0028, y - 0.0028, zt + 0.019), (x + 0.0028, y + 0.0028, zt + 0.0225))
    _new_object('cookie_chip', bm, [mat('cookie_chip', (0.03, 0.015, 0.01), 0.9)])
    # Muenzen zwischen Taschenrechner und linkem Monitorfuss
    for i, (x, y) in enumerate(((-0.30, 2.27), (-0.288, 2.282), (-0.318, 2.29))):
        ctx['cyl']('coin', 0.0115, 0.0018, (x, y, zt + 0.0009 + i * 0.0018), M['brass'], verts=12, rot=(rng.uniform(-.04, .04), 0, 0))


# ───────────────────────── 7. Kopfhoerer, anklickbare Elternobjekte ─────────────────────────
# R4: Die Kopfhoerer an der Lochwand sind entfallen; interactive_headphones sind jetzt die am Schreibtisch (desk_headphones).
INTERACTIVE = {'bw_gamepad': 'interactive_gamepad', 'bw_globe': 'interactive_globe', 'bw_figures': 'interactive_bull_bear'}


def interactive_parents(ctx):
    for old, new in INTERACTIVE.items():
        o = bpy.data.objects.get(old)
        assert o is not None and o.type == 'EMPTY', old
        o.name = new
    wall = ctx['wall_r']
    e = bpy.data.objects.new('interactive_fairy_lights', None)
    bpy.context.scene.collection.objects.link(e)
    e.matrix_world = wall.matrix_world.copy()
    moved = 0
    for o in list(wall.children):
        if base(o) in ('bulb', 'fairy_wire', 'fairy_light'):
            mw = o.matrix_world.copy()
            o.parent = e
            o.matrix_parent_inverse = Matrix.Identity(4)
            o.matrix_world = mw
            moved += 1
    print('TISCH: Lichterkette %d Teile unter interactive_fairy_lights' % moved)


def desk_headphones(ctx):
    from props import headphones
    pole = bpy.data.objects.get('hp_pole')
    pts = [pole.matrix_world @ Vector(c) for c in pole.bound_box]
    top = max(p.z for p in pts)
    cx, cy = sum(p.x for p in pts) / 8, sum(p.y for p in pts) / 8
    s = 1.15
    g = headphones(ctx, None, (cx, cy, top - 0.055 * s), rot_y=0.0, scale=s)
    g.name = 'desk_headphones'
    g.rotation_euler.z = -8 * DEG
    # R4: anklickbares Elternobjekt (Easter Egg Diskomodus) ueber Kopfhoerer und Staender, Ursprung Mitte des Fusses.
    base_obj = bpy.data.objects.get('hp_base')
    bpy.context.view_layer.update()
    foot = base_obj.matrix_world.translation.copy() if base_obj else Vector((cx, cy, top))
    e = bpy.data.objects.new('interactive_headphones', None)
    bpy.context.scene.collection.objects.link(e)
    e.location = foot
    bpy.context.view_layer.update()
    old_group = bpy.data.objects.get('headphones')
    for o in [g] + [bpy.data.objects.get(n) for n in ('hp_base', 'hp_pole')]:
        if o is None:
            continue
        mw = o.matrix_world.copy()
        o.parent = e
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_world = mw
    if old_group is not None and not old_group.children:
        bpy.data.objects.remove(old_group, do_unlink=True)
    print('TISCH: interactive_headphones bei', tuple(round(v, 3) for v in foot))


# ───────────────────────── 8. Stuhl ─────────────────────────
def chair(ctx):
    from formen import puff_cushion
    M, box, cyl = ctx['M'], ctx['box'], ctx['cyl']
    ch = bpy.data.objects['chair']
    for o in list(ch.children_recursive):
        bpy.data.objects.remove(o, do_unlink=True)
    black, fabric = M['black'], M['charcoal']
    # Fuenfstern mit Nabe, Rollen
    bm = bmesh.new()
    for k in range(5):
        a = k * 2 * math.pi / 5 + 0.3
        d, sd = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        ring = []
        for r, half, z0, z1 in ((0.04, 0.024, 0.075, 0.115), (0.29, 0.016, 0.055, 0.080)):
            c = d * r
            ring.append([bm.verts.new(c + sd * sx * half + Vector((0, 0, z))) for sx, z in ((-1, z0), (1, z0), (1, z1), (-1, z1))])
        a0, a1 = ring
        for i in range(4):
            bm.faces.new((a0[i], a0[(i + 1) % 4], a1[(i + 1) % 4], a1[i]))
        bm.faces.new(a1)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.05, radius2=0.045, depth=0.05, matrix=Matrix.Translation((0, 0, 0.095)))
    _new_object('ch_leg', bm, [black], parent=ch, smooth_angle=35 * DEG)
    bm = bmesh.new()
    for k in range(5):
        a = k * 2 * math.pi / 5 + 0.3
        c = Vector((math.cos(a), math.sin(a), 0)) * 0.285
        bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.026, radius2=0.026, depth=0.024,
                              matrix=Matrix.Translation(c + Vector((0, 0, 0.027))) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        _cube(bm, (c.x - 0.008, c.y - 0.008, 0.04), (c.x + 0.008, c.y + 0.008, 0.06))
    _new_object('ch_caster', bm, [black], parent=ch, smooth_angle=50 * DEG)
    bm = bmesh.new()                                          # Gasfeder: Huelse und duennerer Kolben
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.028, radius2=0.026, depth=0.19, matrix=Matrix.Translation((0, 0, 0.21)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.016, radius2=0.016, depth=0.13, matrix=Matrix.Translation((0, 0, 0.365)))
    _new_object('ch_post', bm, [black], parent=ch, smooth_angle=50 * DEG)
    bm = bmesh.new()
    _cube(bm, (-0.11, -0.10, 0.415), (0.11, 0.10, 0.445))
    _cube(bm, (-0.03, -0.37, 0.42), (0.03, -0.10, 0.445))      # Traeger zur Lehne, hinter dem Polster
    _cube(bm, (-0.03, -0.37, 0.42), (0.03, -0.34, 0.72))
    _new_object('ch_spine', bm, [black], parent=ch, smooth_angle=35 * DEG)
    # Sitz: gewoelbtes Polster
    seat = box('ch_seat', (0.50, 0.48, 0.085), (0, 0.0, 0.49), fabric, ch, bevel=0)
    puff_cushion(seat, 0.045, 0.026, 0.012, 1)
    # Naht: Keder rund um die Sitzkante
    bm = bmesh.new()
    outline = rounded_rect(0.505, 0.485, 0.06, 3)
    z = 0.505
    rings = []
    for x, y in outline:
        c = Vector((x, y, z))
        out = Vector((x, y, 0)).normalized()
        rings.append([bm.verts.new(c + out * 0.0035 * math.cos(b) + Vector((0, 0, 0.0035 * math.sin(b)))) for b in (0, 2.1, 4.2)])
    for i in range(len(rings)):
        a, b = rings[i], rings[(i + 1) % len(rings)]
        for k in range(3):
            bm.faces.new((a[k], b[k], b[(k + 1) % 3], a[(k + 1) % 3]))
    _new_object('ch_seam', bm, [fabric], parent=ch, smooth_angle=70 * DEG)
    # Lehne: Polster, quer leicht gekruemmt (Seiten nach vorn), oben etwas nach hinten
    back = box('ch_back', (0.46, 0.08, 0.56), (0, -0.30, 0.86), fabric, ch, rot=(-0.12, 0, 0), bevel=0)
    puff_cushion(back, 0.04, 0.012, 0.016, 1)
    for v in back.data.vertices:
        v.co.y += 0.05 * (v.co.x / 0.23) ** 2 + 0.012 * math.sin(math.pi * (v.co.z + 0.28) / 0.56)
    # Armlehnen
    for s in (-1, 1):
        box('ch_arm', (0.028, 0.05, 0.24), (s * 0.282, -0.02, 0.58), black, ch, bevel=0.006)
        box('ch_arm', (0.07, 0.03, 0.03), (s * 0.25, -0.02, 0.455), black, ch, bevel=0.006)
        box('ch_armpad', (0.065, 0.25, 0.03), (s * 0.282, 0.0, 0.715), fabric, ch, bevel=0.012)


def apply_tisch(ctx):
    rng = random.Random(SEED)
    save_triangles()
    interactive_parents(ctx)
    remove_old()
    zt = desk_top_z()
    desk_mat(ctx, zt)
    keyboard(ctx, zt)
    mouse(ctx, zt)
    stand_m = phone(ctx, zt)
    charging_cable(ctx, zt, stand_m)
    notebook(ctx, zt)
    small_things(ctx, zt, rng)
    desk_headphones(ctx)
    chair(ctx)
    bpy.context.view_layer.update()
    print('TISCH_OK')
