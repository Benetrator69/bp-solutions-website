"""Stimmungen, Lampen und Atlas fuer bake_light.py (drei Lightmaps bei einer gemeinsamen UV-Ebene)."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

LAMP_PREFIX = 'bake_lamp_'
# L1 Nacht: Fuelllicht fuer die linke Raumhaelfte (Blender-Koordinaten; Regal unter dem Seefenster bei x ~ -1,8)
LEFT_FILL_AT = (-0.7, 0.7, 2.30)
LEFT_FILL_DIR = (-0.75, 0.0, -1.0)
LEFT_FILL_COLOR = (0.62, 0.66, 1.0)


def set_sky(world, stops, strength):
    nt = world.node_tree
    ramp = next(n for n in nt.nodes if n.type == 'VALTORGB')
    el = ramp.color_ramp.elements
    while len(el) > 1:
        el.remove(el[-1])
    el[0].position, el[0].color = stops[0][0], (*stops[0][1], 1)
    for pos, col in stops[1:]:
        e = el.new(pos)
        e.color = (*col, 1)
    nt.nodes['Background'].inputs['Strength'].default_value = strength


def _emission(name, strength):
    m = bpy.data.materials.get(name)
    if m:
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Emission Strength'].default_value = strength


def _light(name, kind, loc, color, size=None, size_y=None, radius=None):
    obj = bpy.data.objects.get(name)
    if obj is None:
        data = bpy.data.lights.new(name, kind)
        if kind == 'AREA':
            data.shape, data.size, data.size_y = 'RECTANGLE', size, size_y
        if radius is not None:
            data.shadow_soft_size = radius
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.data.color = color
    return obj


def add_lamps():
    """Leuchtquellen, die die Szene fuer die Web-Fassung sonst nicht hat (Leselampe, Bildschirme, Kugellampen)."""
    for o in [o for o in bpy.data.objects if o.name.startswith('globe_light')]:
        bpy.data.objects.remove(o, do_unlink=True)
    lamps = {'reading': [], 'screen': [], 'globe': [], 'shelf': []}
    bulb = next((o for o in bpy.data.objects if o.name.startswith('reading_bulb')), None)
    if bulb:
        p = bulb.matrix_world.translation
        lamps['reading'].append(_light(LAMP_PREFIX + 'reading', 'POINT', p + Vector((0, 0, -0.03)), (1.0, 0.68, 0.38), radius=0.03))
    for i, s in enumerate(o for o in bpy.data.objects if o.name.startswith('m_screen')):
        mw = s.matrix_world
        facing = (mw.to_3x3() @ Vector((0, -1, 0))).normalized()
        lo = _light(LAMP_PREFIX + 'screen%d' % i, 'AREA', mw.translation + facing * 0.02, (0.72, 0.85, 1.0),
                    size=0.57 * 1.28, size_y=0.32 * 1.28)
        lo.rotation_euler = facing.to_track_quat('-Z', 'Y').to_euler()
        lamps['screen'].append(lo)
    for i, g in enumerate(o for o in bpy.data.objects if o.name.startswith('globe') and o.type == 'MESH'):
        r = g.scale[0]
        lo = _light(LAMP_PREFIX + 'globe%d' % i, 'POINT', g.matrix_world.translation + Vector((0, 0, 0.02)), (1.0, 0.66, 0.34), radius=r)
        lo['r'] = r
        lamps['globe'].append(lo)
    # C2: Wandleuchte an der Tuer, Lampe knapp unter dem (geschlossenen) Schirm wie bei der Leselampe
    shade = bpy.data.objects.get('sconce_shade')
    lamps['sconce'] = [_light(LAMP_PREFIX + 'sconce', 'POINT', shade.matrix_world.translation + Vector((0, 0, -0.105)),
                              (1.0, 0.68, 0.38), radius=0.03)] if shade else []
    strip = next((o for o in bpy.data.objects if o.name.startswith('bw_light_diffuser')), None)
    if strip:
        lo = _light(LAMP_PREFIX + 'shelf', 'AREA', strip.matrix_world.translation + Vector((0, 0, -0.01)), (1.0, 0.74, 0.46), size=2.7, size_y=0.03)
        lo.rotation_euler = (0, 0, 0)      # strahlt nach unten (-Z)
        lamps['shelf'].append(lo)
    # L1: schwaches Fuelllicht ueber der linken Raumhaelfte, schraeg auf Regal und Boden links (nur mit left_fill_energy)
    lo = _light(LAMP_PREFIX + 'leftfill', 'AREA', Vector(LEFT_FILL_AT), LEFT_FILL_COLOR, size=1.2, size_y=3.0)
    lo.rotation_euler = Vector(LEFT_FILL_DIR).normalized().to_track_quat('-Z', 'Y').to_euler()
    lamps['leftfill'] = [lo]
    # Block B: warmer indirekter Streifen hinter den Monitoren (#FFB45E), strahlt schraeg nach oben an die Rueckwand.
    lamps['wash'] = []
    wash = bpy.data.objects.get('bw_wash_channel')
    if wash:
        lo = _light(LAMP_PREFIX + 'wash', 'AREA', wash.matrix_world.translation + Vector((0, -0.03, 0.012)),
                    (1.0, 0.706, 0.369), size=1.25, size_y=0.03)
        lo.rotation_euler = Vector((0, 1, 1.3)).normalized().to_track_quat('-Z', 'Y').to_euler()
        lamps['wash'].append(lo)
    return lamps


def apply_mood(P, lamps):
    """Setzt Himmel, Sonne, Raum- und Lampenlicht und Leuchtstaerken einer Stimmung auf die bestehende Szene."""
    scene = bpy.context.scene
    set_sky(scene.world, P['sky'], P['sky_strength'])
    sun = bpy.data.objects['sun_or_moon']
    sun.data.energy, sun.data.color = P['sun_energy'], P['sun_color']
    sun.data.angle = math.radians(P['sun_angle'])
    sun.rotation_euler = Vector(P['sun_dir']).to_track_quat('-Z', 'Y').to_euler()
    fill = bpy.data.objects['room_fill']
    fill.data.energy, fill.data.color = P['fill_energy'], P['fill_color']
    bpy.data.objects['bar_area'].data.energy = P['bar_energy']
    for o in bpy.data.objects:
        if o.name.startswith('fairy_light'):
            o.data.energy = P['fairy_energy']
    for lo in lamps['reading']:
        lo.data.energy = P['reading_energy']
    for lo in lamps['screen']:
        lo.data.energy = P['screen_energy']
    for lo in lamps['globe']:
        lo.data.energy = P['globe_energy'] * lo['r'] / 0.15
    for lo in lamps['shelf']:
        lo.data.energy = P['shelf_energy']
    for lo in lamps.get('sconce', []):
        lo.data.energy = P['sconce_energy']
    for lo in lamps.get('wash', []):
        lo.data.energy = P.get('wash_energy', 0.0)
    for lo in lamps.get('leftfill', []):
        lo.data.energy = P.get('left_fill_energy', 0.0)
    _emission('bar_glow', P['bar_glow'])
    _emission('fairy', P['fairy_glow'])
    _emission('globe', P['globe_glow'])
    _emission('screen_term', 1.2 * P['screen'])
    _emission('lamp_shade', P['shade_glow'])
    _emission('strip_glow', P['strip_glow'])
    _emission('sconce_shade', P['sconce_glow'])


# ───────────── Atlas: nie sichtbare Flaechen und Mindestgroessen ─────────────
def flatten_shell(ctx):
    """Boden und Decke an den Innenseiten der Waende zerschneiden, damit die Teile ausserhalb klein werden koennen."""
    by, fy, bh, slope = ctx['BACK_Y'], ctx['FRONT_Y'], ctx['BACK_HALF'], ctx['SLOPE']
    n_side = Vector((1, slope, 0)).normalized()
    t = ctx['WALL_T'] / 2
    for name in ('floor', 'ceiling'):
        o = bpy.data.objects[name]
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        planes = [((0, by, 0), (0, 1, 0)), ((0, fy, 0), (0, 1, 0))]
        for sign in (1, -1):
            # Innenflaeche der Seitenwand: Mittelebene durch (sign*bh, by), um t nach innen verschoben
            n = Vector((sign * n_side.x, n_side.y, 0))
            p = Vector((sign * bh, by, 0)) - n * t
            planes.append((tuple(p), tuple(n)))
        for co, no in planes:
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
        bm.to_mesh(o.data)
        bm.free()


WALL_PARTS = ('w_below', 'w_above', 'w_back', 'w_front')


def weld_side_walls(ctx):
    """Befund C (24.11.2026): Jede Seitenwand besteht aus vier Kaesten um das Fenster. Wo sie aufeinanderstossen, lag die
    Unterkante von w_front/w_back auf der durchgehenden Oberkante von w_below (T-Stoss ohne gemeinsame Ecken): Im Browser
    blitzten dort einzelne Pixel der dunklen, verdeckten Oberseite durch (gepunktete Linie), und die Lightmap hatte an
    der Naht zwei Inseln (Helligkeitsstufe). Hier: zu einem Netz (Name w_below) verschweissen, bei x0/x1 des Fensters
    schneiden, Ecken zusammenfuehren, die aufeinanderliegenden Innenflaechen loeschen."""
    x0, x1 = ctx['WIN'][:2]
    for gname in ('wall_right', 'wall_left'):
        g = bpy.data.objects.get(gname)
        parts = [o for o in (g.children if g else ()) if o.type == 'MESH' and o.name.split('.')[0] in WALL_PARTS]
        if len(parts) < 2:
            continue
        target = next(o for o in parts if o.name.startswith('w_below'))
        bm = bmesh.new()
        for o in parts:                         # alles in Weltkoordinaten in ein BMesh
            me = o.data.copy()
            me.transform(o.matrix_world)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
        axis = (g.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()
        for x in (x0, x1):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                                   plane_co=g.matrix_world @ Vector((x, 0, 0)), plane_no=axis)
        by_corners = {}                         # vor dem Zusammenfuehren (das liesse eine der beiden Flaechen stehen)
        for f in bm.faces:
            by_corners.setdefault(frozenset(tuple(round(c, 4) for c in v.co) for v in f.verts), []).append(f)
        inner = [f for fs in by_corners.values() if len(fs) > 1 for f in fs]
        bmesh.ops.delete(bm, geom=inner, context='FACES')
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        open_edges = sum(len(e.link_faces) != 2 for e in bm.edges)
        if open_edges:                          # die Wand muss geschlossen sein, sonst sieht man doch wieder hindurch
            raise RuntimeError('weld_side_walls: %s hat %d offene Kanten' % (gname, open_edges))
        bm.to_mesh(target.data)
        bm.free()
        target.matrix_world = Matrix.Identity(4)
        for o in parts:
            if o is not target:
                bpy.data.objects.remove(o, do_unlink=True)
        print('BAKE: %s verschweisst (%d Teile, %d Innenflaechen entfernt)' % (gname, len(parts), len(inner)))
    bpy.context.view_layer.update()


def hidden_faces(o, ctx):
    """Flaechen, deren Mittelpunkt ausserhalb des Raums liegt (Aussenseiten, Deckenoberseite, Boden unter den Waenden)."""
    by, fy, bh, slope, h, wt = (ctx[k] for k in ('BACK_Y', 'FRONT_Y', 'BACK_HALF', 'SLOPE', 'HEIGHT', 'WALL_T'))
    me = o.data
    n = len(me.polygons)
    c = np.empty(n * 3)
    me.polygons.foreach_get('center', c)
    c = c.reshape(-1, 3)
    m = np.array(o.matrix_world)
    c = c @ m[:3, :3].T + m[:3, 3]
    eps = 0.6 * wt
    cos = 1 / math.sqrt(1 + slope * slope)
    side = (np.abs(c[:, 0]) - (bh + (by - c[:, 1]) * slope)) * cos     # Abstand zur Wandmitte, + = aussen
    return (c[:, 1] > by + eps) | (c[:, 1] < fy - eps) | (side > eps * 0.75) | (c[:, 2] > h + eps) | (c[:, 2] < -eps)
