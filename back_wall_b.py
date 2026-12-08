"""Block B 'Rueckwand' (nur mit build_room.py --rueckwand, aufgerufen aus back_wall.add_back_wall).

B2 Erinnerungsstuecke auf dem oberen Wandregal: Globus, Sucherkamera, Oldtimer-Modell, Bulle und Baer (Messing).
   Paket K: Stern im Ring auf Holzsockel ('bw_star_ring', 'bw_star_points' beweglich, 'bw_star_sockel' gebacken).
B5 Lochwand als Hobby-Ecke: Fanschal Rot/Weiss mit 'LFC', Medaille, Schluesselbund, Gamepad, Kappe (Kopfhoerer, Glaeser bleiben).
B2b Haengepflanzen an den Regalenden (foliage.py) und zwei kleine bluehende Toepfe.
B6 Leiste fuer den warmen Lichtstreifen hinter den Monitoren (das Licht selbst entsteht nur beim Backen, bake_light_moods).
Marker: leeres Objekt 'bw_block_b', daran erkennt der Browser die neuen Bildmotive (web/src/back-wall-motifs.js).
Alles low-poly, neue Objekte mit Praefix bw_, leicht schief (fester Seed), nichts anklickbar.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

SHELF_TOP = 2.3025     # Oberseite des oberen Wandregals (bw_top_shelf, z 2.28, 45 mm; formen.py verdickt nach unten)
SHELF_Y = 2.63
BOARD_Y = 2.732        # Vorderseite der Lochwand
DEG = math.pi / 180


def add_block_b(ctx, root, k):
    box, cyl, blob, group, mat, finish = (ctx[n] for n in ('box', 'cyl', 'blob', 'group', 'mat', 'finish'))
    M = ctx['M']
    rng = random.Random(77)
    for key, color, rough in (('bw_scarf_a', (.48, .016, .027), .95), ('bw_scarf_b', (.93, .84, .66), .95),
                              ('bw_leaf_light', (.29, .40, .07), .6), ('bw_bloom_orange', (.69, .18, .02), .7),
                              ('bw_bloom_magenta', (.58, .06, .19), .7), ('bw_bloom_yellow', (.91, .56, .05), .7),
                              ('bw_globe_sea', (.03, .38, .36), .35), ('bw_car', (.16, .02, .04), .3),
                              ('bw_cap', (.91, .56, .05), .95), ('bw_ribbon', (.58, .06, .19), .9),
                              ('bw_glass', (.86, .9, .88), .08)):
        M[key] = mat(key, color, rough)
    marker = bpy.data.objects.new('bw_block_b', None)
    marker.parent = root
    bpy.context.scene.collection.objects.link(marker)

    def torus(name, loc, major, minor, material, parent, rot, segs=(16, 4)):
        bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs[0],
                                         minor_segments=segs[1], location=loc, rotation=rot)
        o = bpy.context.object
        o.name = name
        return finish(o, material, parent)

    def tilt():
        return rng.uniform(-3, 3) * DEG

    # ── B2 Globus auf Fuss ──
    g = group('bw_globe', (-.88 * k, SHELF_Y, SHELF_TOP), rot_z=tilt(), parent=root)
    cyl('bw_globe_foot', .042, .014, (0, 0, .007), M['bw_walnut'], g, r_top=.034, verts=16)
    cyl('bw_globe_stem', .005, .05, (0, 0, .038), M['brass'], g, verts=6)
    c = Vector((0, 0, .118))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=9, radius=.055, location=c)
    ball = finish(bpy.context.object, M['bw_globe_sea'], g)
    ball.name = 'bw_globe_ball'
    ball.data.shade_smooth()
    torus('bw_globe_ring', c, .064, .0035, M['brass'], g, (math.pi / 2, 23.5 * DEG, 0))
    for i, (az, el, s) in enumerate(((-.6, .35, (.030, .022, .008)), (.5, -.1, (.024, .030, .008)), (1.9, .55, (.026, .018, .008)))):
        d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))   # -y = zum Raum
        blob('bw_globe_land', s, c + d * .052, M['leaf'], g, rot=d.to_track_quat('Z', 'Y').to_euler())

    # ── Paket K: Stern im Ring auf rundem Holzsockel (ohne Text, nicht anklickbar). Stern beweglich (Chrom im Browser),
    #    Sockel gebacken. Ring 7,9 cm hoch, Sockel 5 cm Durchmesser.
    M['bw_chrome'] = mat('bw_chrome', (.8, .8, .82), .15)
    sx, base_h = -1.03 * k, .018
    cyl('bw_star_sockel', .025, base_h, (sx, SHELF_Y, SHELF_TOP + base_h / 2), M['bw_walnut'], root, verts=24)
    ring_r, tube = .036, .0035
    c = Vector((sx, SHELF_Y, SHELF_TOP + base_h + ring_r + tube))
    torus('bw_star_ring', c, ring_r, tube, M['bw_chrome'], root, (math.pi / 2, 0, 0), segs=(32, 8))
    bm = bmesh.new()
    for i in range(3):                                   # drei Zacken: oben, links unten, rechts unten
        a = math.pi / 2 + i * 2 * math.pi / 3
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        tip = bm.verts.new(d * (ring_r - tube))
        left, right = bm.verts.new(-d * .004 + n * .0085), bm.verts.new(-d * .004 - n * .0085)
        front, back = bm.verts.new(Vector((0, -.0045, 0))), bm.verts.new(Vector((0, .0045, 0)))
        for face in ((tip, left, front), (tip, front, right), (tip, right, back), (tip, back, left), (left, back, right, front)):
            bm.faces.new(face)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('bw_star_points'); bm.to_mesh(me); bm.free()
    star = bpy.data.objects.new('bw_star_points', me)
    bpy.context.scene.collection.objects.link(star)
    star.location = c
    finish(star, M['bw_chrome'], root)

    # ── B2 Sucherkamera (generisch), schraeg, damit das Objektiv im Profil zu sehen ist ──
    g = group('bw_camera', (-.58 * k, SHELF_Y - .01, SHELF_TOP), rot_z=28 * DEG + tilt(), parent=root)
    box('bw_camera_body', (.125, .06, .074), (0, 0, .037), M['bw_ink'], g, bevel=.008)
    box('bw_camera_top', (.127, .062, .014), (0, 0, .081), M['brass'], g, bevel=.003)
    box('bw_camera_finder', (.04, .036, .022), (-.03, 0, .099), M['brass'], g, bevel=.004)
    cyl('bw_camera_lens', .029, .045, (.012, -.05, .036), M['bw_ink'], g, verts=16, rot=(math.pi / 2, 0, 0))
    cyl('bw_camera_ring', .032, .008, (.012, -.07, .036), M['brass'], g, verts=16, rot=(math.pi / 2, 0, 0))
    cyl('bw_camera_glass', .02, .004, (.012, -.074, .036), M['bw_blue'], g, verts=12, rot=(math.pi / 2, 0, 0))
    cyl('bw_camera_knob', .009, .012, (.042, 0, .094), M['bw_ink'], g, verts=8)

    # ── B2 Oldtimer-Modell (generisch, ohne Logo), Seitenansicht zum Raum ──
    g = group('bw_car', (.44 * k, SHELF_Y, SHELF_TOP), rot_z=-7 * DEG + tilt(), parent=root)
    R = .019
    box('bw_car_body', (.17, .062, .032), (0, 0, R + .012), M['bw_car'], g, bevel=.009)
    box('bw_car_hood', (.06, .05, .014), (.045, 0, R + .034), M['bw_car'], g, bevel=.005)
    box('bw_car_cabin', (.068, .058, .04), (-.03, 0, R + .046), M['bw_car'], g, bevel=.007)
    box('bw_car_roof', (.078, .064, .008), (-.032, 0, R + .068), M['bw_ink'], g, bevel=.003)
    for x in (-.052, .056):
        for y in (-.034, .034):
            cyl('bw_car_wheel', R, .012, (x, y, R), M['black'], g, verts=12, rot=(math.pi / 2, 0, 0))
            cyl('bw_car_hub', .007, .014, (x, y, R), M['brass'], g, verts=6, rot=(math.pi / 2, 0, 0))
    for y in (-.02, .02):
        blob('bw_car_lamp', (.008, .008, .008), (.088, y, R + .03), M['brass'], g)
    cyl('bw_car_spare', .016, .01, (-.09, 0, R + .02), M['black'], g, verts=10, rot=(0, math.pi / 2, 0))

    # ── B2 Bulle und Baer (props.py): gross und naeher zur Brettmitte, damit man aus der Raummitte zwei Tiere sieht ──
    from props import bull_and_bear, gamepad
    bull_and_bear(ctx, root, (.76 * k, SHELF_Y, SHELF_TOP), rot_z=-4 * DEG + tilt(), scale=2.1)

    # ── B5 Lochwand: Haken, Fussballschal, Schluesselbund, Gamepad ──
    # R4 (Wunsch des Nutzers): Kopfhoerer und gelbe Kappe samt Haken entfallen (die Kopfhoerer am Schreibtisch heissen jetzt
    # interactive_headphones, tisch.py). Neu geordnet: Schal links (Haken .86/2.14), Schluesselbund rechts oben am Haken
    # 1.25/2.14 (back_wall.py), Gamepad rechts darunter; der Schal hat das Elternobjekt interactive_scarf (Easter Egg).
    # Fanschal Rot/Weiss ueber dem Haken (.86/2.14): zwei Bahnen; auf der vorderen ein roter Block mit 'LFC'
    # (Schriftzug als bemalte Flaeche bw_art_lfc, im Browser gezeichnet; kein Wappen)
    hook = Vector((.86, 2.70, 2.152))
    scarf = group('interactive_scarf', tuple(hook), parent=root)       # Ursprung am Haken; Teile in Koordinaten relativ dazu
    for j, (dx, y, n, ang) in enumerate(((-.016, 2.712, 7, 2.5), (.018, 2.722, 6, -1.5))):
        a = ang * DEG
        down = Vector((math.sin(a), 0, -math.cos(a)))
        for i in range(n):
            p = Vector((dx, y - hook.y, 0)) + down * (.0225 + i * .045)
            red = i % 2 == 0 or (j == 0 and i in (2, 3, 4))
            box('bw_scarf_stripe', (.05, .006, .045), tuple(p), M['bw_scarf_a' if red else 'bw_scarf_b'], scarf, rot=(0, -a, 0))
        end = Vector((dx, y - hook.y, 0)) + down * (n * .045)
        for f in range(4):
            box('bw_scarf_fringe', (.005, .004, .018), tuple(end + Vector((-.018 + f * .012, 0, -.008))),
                M['bw_scarf_b'], scarf, rot=(0, -a, 0))
        if j == 0:
            p = Vector((dx, y - hook.y - .0035, 0)) + down * (.0225 + 3 * .045)
            bpy.ops.mesh.primitive_plane_add(size=1, location=tuple(p), rotation=(math.pi / 2, -a, 0))
            txt = bpy.context.object
            txt.name, txt.scale = 'bw_art_lfc', (.040, .125, 1)
            finish(txt, M['bw_paper'], scarf)
    # Schluesselbund rechts oben am Haken 1.25/2.14 (vorher Mitte 1.04/2.125 an eigenem Haken)
    kx, kz = 1.25, 2.12
    torus('bw_key_ring', (kx, 2.706, kz), .016, .0022, M['brass'], root, (math.pi / 2, 0, 0), segs=(12, 4))
    for i, ang in enumerate((-18, 4, 22)):
        a = ang * DEG
        p = Vector((kx, 2.704 - i * .002, kz - .016)) + Vector((math.sin(a), 0, -math.cos(a))) * .024
        box('bw_key', (.009, .003, .044), tuple(p), M['brass' if i != 1 else 'bw_ink'], root, rot=(0, -a, 0))
    box('bw_key_fob', (.022, .006, .032), (kx - .029, 2.70, kz - .04), M['bw_clay'], root, rot=(0, 10 * DEG, 0), bevel=.004)
    # Gamepad rechts unter dem Schluesselbund auf Stiften (props.py)
    gamepad(ctx, root, (1.15, 2.70, 1.86), rot_y=-3 * DEG)

    # Brett unter der Lochwand: Stiftebecher, Schraubglas mit Inhalt, Kaktus
    top = 1.6225
    cyl('bw_pen_cup', .025, .07, (.85, 2.62, top + .035), M['bw_olive'], root, r_top=.027, verts=14)
    for i, (dx, dy, ang, key, length) in enumerate(((-.01, .005, -10, 'bw_bloom_magenta', .12), (.006, -.006, 7, 'bw_mustard', .115),
                                                    (.012, .008, 14, 'bw_blue', .11), (-.004, -.01, -4, 'bw_oak', .13))):
        r = ang * DEG
        c = Vector((.85 + dx, 2.62 + dy, top + .02 + length / 2 * math.cos(r)))
        c.x += length / 2 * math.sin(r)
        cyl('bw_pen', .0035, length, tuple(c), M[key], root, verts=6, rot=(0, r, 0))
        if key == 'bw_oak':                                              # Pinsel: Zwinge und Borsten
            tip = c + Vector((math.sin(r), 0, math.cos(r))) * (length / 2)
            cyl('bw_brush_ferrule', .0045, .014, tuple(tip + Vector((math.sin(r), 0, math.cos(r))) * .007), M['brass'], root, verts=8, rot=(0, r, 0))
            cyl('bw_brush_tip', .005, .018, tuple(tip + Vector((math.sin(r), 0, math.cos(r))) * .022), M['bw_ink'], root, r_top=.0008, verts=8, rot=(0, r, 0))
    jx = .99
    cyl('bw_glass_jar', .03, .065, (jx, 2.62, top + .0325), M['bw_glass'], root, verts=16)
    cyl('bw_jar_lid2', .032, .012, (jx, 2.62, top + .071), M['brass'], root, verts=16)
    jr = random.Random(9)
    for i in range(16):                                                  # Inhalt: Muenzen und bunte Kleinteile
        z = top + .004 + (i // 5) * .011 + jr.uniform(0, .004)
        a, rr = jr.uniform(0, 6.3), jr.uniform(0, .017)
        p = (jx + math.cos(a) * rr, 2.62 + math.sin(a) * rr, z)
        if i % 3 == 0:
            cyl('bw_jar_bit', .006, .008, p, M[('bw_scarf_a', 'bw_globe_sea', 'bw_mustard', 'bw_bloom_magenta')[i % 4]], root, verts=6,
                rot=(jr.uniform(-.6, .6), jr.uniform(-.6, .6), 0))
        else:
            cyl('bw_coin', .0095, .0025, p, M['brass'], root, verts=10, rot=(jr.uniform(-.5, .5), jr.uniform(-.5, .5), 0))
    cx = 1.15
    cyl('bw_pot_terra', .022, .034, (cx, 2.62, top + .017), M['bw_clay'], root, r_top=.027, verts=12)
    body = blob('bw_cactus', (.017, .017, .04), (cx, 2.62, top + .07), M['leaf'], root)
    for s_, h in ((-1, .072), (1, .086)):
        blob('bw_cactus', (.009, .009, .018), (cx + s_ * .022, 2.62, top + h), M['leaf'], root, rot=(0, s_ * .35, 0))
    blob('bw_cactus_flower', (.007, .007, .005), (cx + .003, 2.618, top + .111), M['bw_bloom_magenta'], root)

    # ── B6 Leiste fuer den indirekten Lichtstreifen hinter den Monitoren (Licht nur beim Backen) ──
    box('bw_wash_channel', (1.30, .02, .018), (0, 2.778, 1.165), M['brass'], root)

    add_plants(ctx, root, k)


def add_plants(ctx, root, k):
    """Ueppige Haengepflanzen an beiden Regalenden (Terrakotta links, Keramik rechts) und zwei bluehende Toepfe."""
    from foliage import Foliage
    cyl, M = ctx['cyl'], ctx['M']
    extra = ctx['BACK_HALF'] - 1.6
    leaves = [M['leaf_dark'], M['leaf'], M['bw_leaf_light']]
    for side, x in ((-1, -1.43 - .7 * extra), (1, 1.34 + .7 * extra)):
        rng = random.Random(500 + side)
        if side < 0:      # Terrakotta, nach oben leicht ausladend
            cyl('bw_pot_terra', .07, .11, (x, 2.59, SHELF_TOP + .055), M['bw_clay'], root, r_top=.088, verts=14)
            cyl('bw_pot_terra_rim', .093, .016, (x, 2.59, SHELF_TOP + .104), M['bw_clay'], root, verts=14)
        else:             # Keramik (Tuerkis wie bisher)
            cyl('bw_plant_pot', .068, .11, (x, 2.59, SHELF_TOP + .055), M['bw_clay'], root, r_top=.085, verts=14)
            cyl('bw_pot_rim', .089, .014, (x, 2.59, SHELF_TOP + .105), M['bw_clay'], root, verts=14)
        cyl('bw_soil', .078, .004, (x, 2.59, SHELF_TOP + .108), M['bw_walnut'], root, verts=14)
        f = Foliage()
        # dichter, breiter Schopf: zwei Lagen (aussen flach und lang, innen steil), ueberwiegend helle Toene
        f.rosette(Vector((x, 2.59, SHELF_TOP + .11)), rng, (0, 1, 2), count=22, length=(.10, .15), spread=1.6, dark_every=4)
        f.rosette(Vector((x, 2.59, SHELF_TOP + .115)), rng, (0, 1, 2), count=14, length=(.08, .12), spread=.6, dark_every=4)
        for dx, length in ((-.06, .82), (-.035, .70), (-.01, .58), (.02, .50), (.045, .40), (.07, .33), (-.085, .27),
                           (.085, .22), (.0, .16), (-.04, .12)):
            start = Vector((x + dx * side, 2.515 - rng.uniform(0, .012), SHELF_TOP + .095))
            f.vine(start, length, rng, (0, 1, 2), out=Vector((0, -1.9, 0)), leaf_len=(.095, .045), dark_share=.3)
        ivy = f.build('bw_ivy', leaves, root)
        if side < 0:      # C1: Ranken 2 cm vom Fensterrand weg, sonst stechen Blaetter oben durch den Vorhang (gemessen ab 1,5 cm frei)
            ivy.location.x += .02
    # Bluehende Toepfe: Orange/Gelb zwischen Vase und Auto, Magenta neben der linken Pflanze
    for x, blooms in ((.275 * k, ('bw_bloom_orange', 'bw_bloom_yellow')), (-1.607 * k, ('bw_bloom_magenta', 'bw_bloom_magenta'))):
        rng = random.Random(int(abs(x) * 1000))
        cyl('bw_pot_terra', .028, .05, (x, 2.62, SHELF_TOP + .025), M['bw_clay'], root, r_top=.035, verts=12)
        cyl('bw_soil', .031, .004, (x, 2.62, SHELF_TOP + .049), M['bw_walnut'], root, verts=12)
        f = Foliage()
        c = Vector((x, 2.62, SHELF_TOP + .05))
        f.rosette(c, rng, (0, 1, 2), count=8, length=(.035, .05), spread=.9)
        for i in range(7):
            a = i * 2.4 + rng.uniform(-.3, .3)
            top = c + Vector((math.cos(a) * .022, math.sin(a) * .018 - .006, .045 + rng.uniform(0, .03)))
            f.stem([c + Vector((math.cos(a) * .006, math.sin(a) * .006, 0)), top], .0018, 0, sides=3)
            f.flower(top, Vector((math.cos(a) * .3, -.6, 1)), rng.uniform(.010, .014), 3 + (i % 2))
        f.build('bw_bloom', leaves + [M[blooms[0]], M[blooms[1]]], root)
