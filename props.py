"""Kleine Requisiten, wiederverwendbar (Block B Abschluss): Over-Ear-Kopfhoerer, Gamepad, Kappe, Bulle und Baer.

Jede Funktion baut in einer Gruppe (Empty) mit lokalen Massen: x nach rechts, y in die Tiefe (-y = zum Betrachter),
z nach oben. Position, Drehung und Groesse der Gruppe bestimmen den Einsatzort, so dass z. B. der Kopfhoerer spaeter
auch am Schreibtisch (am Monitorstaender) mit derselben Bauweise haengen kann. Namen mit Praefix 'bw_'.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

DEG = math.pi / 180


def _mesh_object(name, bm, material, parent, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(material)
    o.parent = parent
    if smooth:
        o.data.shade_smooth()
    return o


def arc_tube(name, radius, thickness, a0, a1, material, parent, segs=18, sides=6, loc=(0, 0, 0), scale_y=1.0):
    """Gebogenes Rohr in der x-z-Ebene (Winkel in Grad, 90 = oben), z. B. Kopfhoererbuegel."""
    bm = bmesh.new()
    rings = []
    for i in range(segs + 1):
        a = math.radians(a0 + (a1 - a0) * i / segs)
        c = Vector((math.cos(a) * radius, 0, math.sin(a) * radius))
        out = c.normalized()
        ring = []
        for s in range(sides):
            b = 2 * math.pi * s / sides
            p = c + out * math.cos(b) * thickness + Vector((0, math.sin(b) * thickness * scale_y, 0))
            ring.append(bm.verts.new(p + Vector(loc)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for s in range(sides):
            bm.faces.new((r0[s], r0[(s + 1) % sides], r1[(s + 1) % sides], r1[s]))
    for ring in (rings[0], rings[-1]):
        bm.faces.new(ring if ring is rings[-1] else ring[::-1])
    return _mesh_object(name, bm, material, parent)


def headphones(ctx, parent, loc, rot_y=0.0, scale=1.0, mats=None):
    """Over-Ear-Kopfhoerer: gepolsterter Buegel, Gelenke, zwei Muscheln mit Aussenschale und Polsterring."""
    box, cyl, group, M = ctx['box'], ctx['cyl'], ctx['group'], ctx['M']
    shell, pad, metal = mats or (M['bw_ink'], M['charcoal'], M['brass'])
    g = group('bw_headphones', loc, parent=parent)
    g.rotation_euler.y, g.scale = rot_y, (scale,) * 3
    R = .072
    arc_tube('bw_hp_band', R, .0055, 8, 172, shell, g, segs=20, sides=6, scale_y=2.2)               # Federstahlbuegel
    arc_tube('bw_hp_cushion', R - .009, .008, 52, 128, pad, g, segs=12, sides=6, scale_y=2.0)      # Kopfpolster
    for s in (-1, 1):
        x = s * R * math.cos(8 * DEG)
        box('bw_hp_slider', (.006, .012, .03), (x, 0, R * math.sin(8 * DEG) - .012), metal, g, bevel=0)
        box('bw_hp_yoke', (.006, .03, .006), (x, 0, -.03), metal, g, bevel=0)               # Gabel um die Muschel
        for y in (-.014, .014):
            box('bw_hp_yoke', (.004, .004, .03), (x, y, -.044), metal, g, bevel=0)
        cyl('bw_hp_shell', .033, .02, (x + s * .004, 0, -.058), shell, g, verts=18, rot=(0, math.pi / 2, 0))
        cyl('bw_hp_shell_cap', .025, .006, (x + s * .016, 0, -.058), pad, g, verts=18, rot=(0, math.pi / 2, 0))
        bpy.ops.mesh.primitive_torus_add(major_radius=.026, minor_radius=.008, major_segments=16, minor_segments=6,
                                         location=(x - s * .009, 0, -.058), rotation=(0, math.pi / 2, 0))
        ring = bpy.context.object
        ring.name = 'bw_hp_pad'
        ctx['finish'](ring, pad, g)
        ring.data.shade_smooth()
    return g


def gamepad(ctx, parent, loc, rot_y=0.0, mats=None):
    """Gamepad im Stil eines verbreiteten Konsolen-Controllers, generisch: weiche Griffhoerner, Sticks mit Kappe,
    Steuerkreuz, vier schlichte Tasten (Punkte), Touchpad, Schultertasten. Zweifarbig, ohne Logo und Symbole."""
    box, cyl, blob, group, M = ctx['box'], ctx['cyl'], ctx['blob'], ctx['group'], ctx['M']
    body_m, dark = mats or (M['white'], M['bw_ink'])
    g = group('bw_gamepad', loc, parent=parent)
    g.rotation_euler.y = rot_y
    box('bw_gamepad_body', (.104, .03, .048), (0, 0, .002), body_m, g, bevel=.014)
    for s in (-1, 1):
        grip = blob('bw_gamepad_grip', (.026, .016, .04), (s * .052, .002, -.028), body_m, g, rot=(0, -s * .42, 0))
        grip.modifiers.new('soft', 'SUBSURF').levels = 1
        grip.data.shade_smooth()
        box('bw_gamepad_shoulder', (.032, .016, .008), (s * .034, .003, .029), dark, g, bevel=.003)
        cyl('bw_gamepad_stick', .0075, .01, (s * .02, -.017, -.014), dark, g, verts=10, rot=(math.pi / 2, 0, 0))
        cyl('bw_gamepad_stick_cap', .0105, .004, (s * .02, -.023, -.014), dark, g, verts=12, rot=(math.pi / 2, 0, 0))
        cyl('bw_gamepad_peg', .004, .04, (s * .03, .014, -.038), M['brass'], g, verts=6, rot=(math.pi / 2, 0, 0))
    box('bw_gamepad_pad', (.04, .004, .021), (0, -.0155, .01), dark, g)
    for dx, dz in ((0, .007), (0, -.007), (-.007, 0), (.007, 0)):
        box('bw_gamepad_dpad', (.0062, .004, .0062), (-.042 + dx, -.0158, .006 + dz), dark, g)
    for bx, bz in ((0, .008), (0, -.008), (-.008, 0), (.008, 0)):
        cyl('bw_gamepad_button', .0036, .004, (.042 + bx, -.0158, .006 + bz), dark, g, verts=8, rot=(math.pi / 2, 0, 0))
    return g


def cap(ctx, parent, loc, rot_y=0.0, crown_m=None, brim_m=None, rot_z=0.0):
    """Kappe am Haken: rundes Kopfteil aus sechs Segmenten (Kugelhaelfte zum Betrachter), Schirm haengt schraeg nach
    unten vorn, Knopf oben, Naehte als feine Linien."""
    group, blob, M = ctx['group'], ctx['blob'], ctx['M']
    crown_m, brim_m = crown_m or M['bw_cap'], brim_m or M['bw_cap']   # Schirm in Kappenfarbe; Knopf und Naehte dunkel
    trim_m = M['bw_car']
    g = group('bw_cap', loc, rot_z=rot_z, parent=parent)
    g.rotation_euler.y = rot_y
    R = .052
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=R)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 1e-4], context='VERTS')   # nur die Haelfte zum Raum
    bmesh.ops.scale(bm, vec=(1.0, .85, 1.0), verts=bm.verts)
    _mesh_object('bw_cap_crown', bm, crown_m, g)
    # Schirm: Halbkreis am unteren Rand, nach vorn unten geneigt (Dreiecksfaecher, beidseitig sichtbar)
    bm = bmesh.new()
    tilt = 50 * DEG
    d = Vector((0, -math.sin(tilt), -math.cos(tilt)))
    c = Vector((0, -.004, -R * .92))
    center = bm.verts.new(c)
    rim = [bm.verts.new(c + Vector((math.cos(a) * R * 1.05, 0, 0)) + d * (math.sin(a) * R * 1.15))
           for a in [math.pi * i / 12 for i in range(13)]]
    for a, b in zip(rim, rim[1:]):
        bm.faces.new((center, a, b))
    _mesh_object('bw_cap_brim', bm, brim_m, g, smooth=False)
    blob('bw_cap_button', (.008, .006, .008), (0, -R * .62, R * .78), trim_m, g)
    for a in (-60, 0, 60):                                                              # Naehte
        r = a * DEG
        arc = [Vector((math.sin(r) * math.cos(t) * R * 1.01, -math.sin(t) * R * .86, math.cos(r) * math.cos(t) * R * 1.01))
               for t in [math.pi / 2 * i / 6 for i in range(7)]]
        for p0, p1 in zip(arc, arc[1:]):
            m = (p0 + p1) / 2
            ctx['box']('bw_cap_seam', (.0015, .0015, (p1 - p0).length), tuple(m), trim_m, g, bevel=0,
                       rot=(p1 - p0).to_track_quat('Z', 'Y').to_euler())
    return g


def bull_and_bear(ctx, parent, loc, rot_z=0.0, scale=1.0):
    """Bulle (gesenkter Kopf, Hoerner nach vorn oben) und aufgerichteter Baer mit erhobener Tatze auf Nussholzsockel.
    Silhouetten in der x-z-Ebene, damit man sie von vorn erkennt."""
    box, cyl, blob, group, M = ctx['box'], ctx['cyl'], ctx['blob'], ctx['group'], ctx['M']
    br = M['brass']
    g = group('bw_figures', loc, rot_z=rot_z, parent=parent)
    g.scale = (scale,) * 3
    box('bw_figure_base', (.16, .062, .018), (0, 0, .009), M['bw_walnut'], g, bevel=.004)
    B = .018
    # Bulle rechts, schaut nach links (-x)
    blob('bw_bull_body', (.04, .021, .023), (.042, 0, B + .036), br, g)
    blob('bw_bull_hump', (.02, .017, .017), (.026, 0, B + .05), br, g)
    blob('bw_bull_head', (.016, .013, .013), (-.002, 0, B + .026), br, g, rot=(0, .35, 0))
    for y in (-.009, .009):
        cyl('bw_bull_horn', .0042, .026, (-.002, y, B + .042), br, g, r_top=.0008, verts=6, rot=(0, -.75, 0))
    for x in (.016, .066):
        for y in (-.011, .011):
            cyl('bw_bull_leg', .005, .026, (x, y, B + .013), br, g, verts=6)
    blob('bw_bull_tail', (.004, .004, .016), (.082, 0, B + .034), br, g, rot=(0, -.7, 0))
    # Baer links, aufgerichtet, schaut nach rechts, rechte Tatze erhoben
    blob('bw_bear_body', (.024, .02, .036), (-.05, 0, B + .044), br, g, rot=(0, .12, 0))
    blob('bw_bear_head', (.017, .015, .015), (-.043, 0, B + .092), br, g)
    blob('bw_bear_snout', (.009, .007, .007), (-.026, 0, B + .089), br, g)
    for y in (-.009, .009):
        blob('bw_bear_ear', (.006, .004, .006), (-.048, y, B + .107), br, g)
        cyl('bw_bear_leg', .008, .018, (-.054, y, B + .009), br, g, verts=6)
    blob('bw_bear_arm', (.007, .007, .02), (-.03, -.012, B + .088), br, g, rot=(0, .45, 0))      # erhobene Tatze
    blob('bw_bear_arm', (.007, .007, .018), (-.034, .012, B + .052), br, g, rot=(0, 1.1, 0))     # zweite Tatze vorn
    return g
