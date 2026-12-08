"""Lo-Fi-Arbeitszimmer als Blender-Szene.

Aufruf:  Blender -b -P build_room.py -- <ausgabe.png> [samples] [day|dusk|night] [--web [--bake]] [--blend-out=<pfad>] [--formen]
--formen: Designprobe A4 'Formensprache' (formen.py): rundere, gedrungene, leicht schiefe Formen. Ohne: alter Stand.
--rechteck: Designprobe A7 'Raumform': Rechteck 4,2 x 5,2 m mit parallelen Seitenwaenden statt Trapez; Ausgabe in
            room_rect*.glb und lightmap_rect_*.{jpg,json} (der Trapez-Stand bleibt daneben bestehen).
--rueckwand: Block B 'Rueckwand' (back_wall_b.py): Regal oben mit Erinnerungsstuecken, neue Motive (im Browser),
            Lochwand als Hobby-Ecke, warmer Lichtstreifen hinter den Monitoren (nur abends/nachts gebacken).
--huelle:   Paket R1 (huelle.py, nur mit --web): Decke/Boden/Waende enden an der Huelle, zwei Deckenbalken, Tuer in der
            Vorderwand (interactive_door), dicker Teppich, Fussball, Kletterschuhe, Papierlampen.
--tisch:    Paket R2 (tisch.py, nach --huelle): Tastatur, Maus, Unterlage, Handy im Staender, Notizbuch, Kleinkram,
            Kopfhoerer am Staender, Stuhl; anklickbare Elternobjekte interactive_* an der Rueckwand.
--seiten:   Paket R3 (seiten.py, nach --tisch): Regal mit Lebenslauf-Buch, Pflanzen, Fensterglas, Vorhaenge,
            Schubladenschrank, Leseliste und Dinge auf dem Beistelltisch.
Baut die Szene neu auf, speichert room.blend neben dem Skript und rendert ein Bild.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector, noise

random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else os.path.join(HERE, 'preview.png')
SAMPLES = int(ARGS[1]) if len(ARGS) > 1 else 96
MODE = ARGS[2] if len(ARGS) > 2 else 'night'
WEB_EXPORT = '--web' in ARGS
BAKE = '--bake' in ARGS            # nur mit --web: Lightmap backen (bake_light.py), eigene Ausgabedateien
FORMEN = '--formen' in ARGS        # Designprobe A4 (formen.py), nach dem Aufbau, vor dem Backen
RECHTECK = '--rechteck' in ARGS    # Designprobe A7: rechteckiger Raum, eigene Ausgabedateien
RUECKWAND = '--rueckwand' in ARGS  # Block B: Rueckwand mit Erinnerungsstuecken, Hobby-Lochwand, Lichtstreifen (back_wall_b.py)
SEITEN = '--seiten' in ARGS        # Paket R3: Regal, Lebenslauf-Buch, Pflanzen, Glas, Vorhaenge, Beistelltisch (seiten.py)
TISCH = '--tisch' in ARGS          # Paket R2: Schreibtisch, Stuhl, anklickbare Elternobjekte (tisch.py)
HUELLE = '--huelle' in ARGS        # Paket R1: Huelle gekuerzt, Deckenbalken, Tuer, dicker Teppich, Dinge am Boden (huelle.py)

# Stimmung: Tag = goldenes Nachmittagslicht, Abend = pink-orange mit tiefer Sonne von der Seeseite (links),
# Nacht = Violett-Blau mit warmen Lichtinseln.
# Nur fuer das Licht-Backen (bake_light.py) genutzt: reading_energy (Leselampe), shade_glow (Lampenschirm),
# screen_energy (Flaechenlicht vor den Bildschirmen), shelf_energy (Leiste unter dem oberen Wandregal).
# C2: strip_glow (Leuchtstreifen unter dem Wandregal, wie shelf_energy tags 0, abends/nachts wie bar_glow), sconce_glow und
# sconce_energy (Schirm und Lampe der Wandleuchte an der Tuer): morgens, mittags und trueb 0, abends und nachts an.
LEFT_FILL_NIGHT = 14.0    # L1: Watt des Fuelllichts links in der Nacht (bake_light_moods.add_lamps, 'leftfill')
MOODS = {
    'day': dict(
        sky=[(0.00, (1.0, 0.55, 0.20)), (0.06, (1.0, 0.68, 0.34)), (0.22, (0.45, 0.66, 0.95)), (0.50, (0.18, 0.40, 0.90))],
        sky_strength=0.9, sun_energy=26.0, sun_color=(1.0, 0.60, 0.28), sun_dir=(0.75, -0.30, -0.60), sun_angle=1.5, exposure=0.7,
        fill_energy=30, fill_color=(1.0, 0.66, 0.36), bar_energy=4, bar_glow=3, fairy_glow=2.5, fairy_energy=0.15,
        globe_glow=0.0, globe_energy=0.0, screen=1.0, stars=False,
        lake=(0.10, 0.38, 0.48), outline=(0.14, 0.06, 0.03),
        reading_energy=0.0, shade_glow=0.45, screen_energy=1.0, shelf_energy=0.0, wash_energy=0.0,
        strip_glow=0, sconce_glow=0, sconce_energy=0),
    # Teil A: truebes Tageslicht (bewoelkt, Regen, Schnee, Nebel). Keine direkte Sonne, also keine Sonnenflecken;
    # nur grauer, etwas staerkerer Himmel. Lampen wie am Tag.
    'trueb': dict(
        sky=[(0.00, (0.70, 0.72, 0.76)), (0.06, (0.66, 0.69, 0.74)), (0.22, (0.58, 0.62, 0.68)), (0.50, (0.50, 0.54, 0.60))],
        sky_strength=1.3, sun_energy=0.0, sun_color=(0.85, 0.88, 0.95), sun_dir=(0.0, 0.0, -1.0), sun_angle=1.5, exposure=0.8,
        fill_energy=22, fill_color=(0.86, 0.90, 1.0), bar_energy=4, bar_glow=3, fairy_glow=2.5, fairy_energy=0.15,
        globe_glow=0.0, globe_energy=0.0, screen=1.0, stars=False,
        lake=(0.20, 0.30, 0.34), outline=(0.12, 0.07, 0.05),
        reading_energy=0.0, shade_glow=0.45, screen_energy=1.0, shelf_energy=0.0, wash_energy=0.0,
        strip_glow=0, sconce_glow=0, sconce_energy=0),
    # Abend passend zum Ausblick um 18 Uhr (landscape.js): Sonne knapp ueber dem See, Himmel orange-pink-violett,
    # Lampen im Raum leicht an.
    'dusk': dict(
        sky=[(0.00, (1.0, 0.42, 0.16)), (0.06, (0.95, 0.30, 0.32)), (0.22, (0.42, 0.14, 0.44)), (0.50, (0.10, 0.07, 0.30))],
        sky_strength=0.75, sun_energy=14.0, sun_color=(1.0, 0.42, 0.20), sun_dir=(0.93, -0.20, -0.24), sun_angle=2.0, exposure=0.5,
        fill_energy=16, fill_color=(1.0, 0.52, 0.48), bar_energy=5, bar_glow=7, fairy_glow=12, fairy_energy=0.3,
        globe_glow=3.0, globe_energy=2.0, screen=1.2, stars=False,
        lake=(0.20, 0.16, 0.28), outline=(0.12, 0.04, 0.05),
        reading_energy=4.0, shade_glow=1.2, screen_energy=1.5, shelf_energy=1.0, wash_energy=2.5,
        strip_glow=7, sconce_glow=1.2, sconce_energy=4.0),
    # L1 Morgen (H5): Sonnenaufgang ueber den Alpen, also flach von rechts durch das Alpenfenster; kuehles Rosa und helles
    # Gold, lange blasse Lichtflecken nach links, Lampen fast aus. Passend zum Ausblick um 7 Uhr (ausblick.js: Aufgang
    # bei az 1,55 = rechts, uDawn).
    'dawn': dict(
        sky=[(0.00, (1.0, 0.72, 0.62)), (0.06, (0.96, 0.66, 0.72)), (0.22, (0.60, 0.64, 0.92)), (0.50, (0.32, 0.46, 0.86))],
        sky_strength=0.85, sun_energy=16.0, sun_color=(1.0, 0.80, 0.58), sun_dir=(-0.95, -0.08, -0.28), sun_angle=1.5, exposure=0.85,
        fill_energy=20, fill_color=(0.92, 0.84, 0.94), bar_energy=2, bar_glow=3, fairy_glow=5, fairy_energy=0.12,
        globe_glow=0.0, globe_energy=0.0, screen=1.0, stars=False,
        lake=(0.32, 0.42, 0.55), outline=(0.12, 0.06, 0.07),
        reading_energy=1.5, shade_glow=0.6, screen_energy=1.0, shelf_energy=0.3, wash_energy=0.8,
        strip_glow=0, sconce_glow=0, sconce_energy=0),
    'night': dict(
        sky=[(0.00, (0.30, 0.14, 0.50)), (0.08, (0.14, 0.09, 0.36)), (0.25, (0.03, 0.03, 0.13)), (0.60, (0.01, 0.01, 0.05))],
        sky_strength=1.0, exposure=0.0, sun_energy=0.9, sun_color=(0.55, 0.65, 1.0), sun_dir=(0.45, 0.55, -0.50), sun_angle=1.0,
        fill_energy=24, fill_color=(0.34, 0.20, 0.95), bar_energy=8, bar_glow=14, fairy_glow=30, fairy_energy=0.55,
        globe_glow=8.0, globe_energy=5.0, screen=1.4, stars=True,
        lake=(0.05, 0.08, 0.20), outline=(0.025, 0.015, 0.06),
        reading_energy=10.0, shade_glow=2.5, screen_energy=2.5, shelf_energy=2.5, wash_energy=3.0,
        strip_glow=14, sconce_glow=2.5, sconce_energy=10.0,
        # Nur fuers Backen (Browser, ACES statt AgX): weniger flaechiges Fuell-/Himmelslicht und Streulicht der
        # Bildschirme/Regalleiste, dunklere Belichtung -> dunkler Raum mit warmen Lichtinseln, passend zum Ausblick.
        bake=dict(fill_energy=4, sky_strength=0.35, screen_energy=0.8, shelf_energy=1.2, exposure=-0.8,
                  # L1: Ohne die Kugellampen (R4) lag die linke Raumhaelfte nachts fast schwarz (Regal, Boden vor dem
                  # Regal). Ein schwaches, kuehles Fuelllicht von oben rechts auf Regal und Boden links, gefaerbt wie das
                  # Mondlicht durchs Seefenster; die Lichtinseln bleiben deutlich heller.
                  left_fill_energy=LEFT_FILL_NIGHT)),
}
P = MOODS[MODE]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ───────────────────────── Materialien ─────────────────────────
def mat(name, color, rough=0.85, emit=None, strength=0.0, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m

M = {
    'terracotta': mat('terracotta', (0.72, 0.27, 0.11)),
    'cream': mat('cream', (0.86, 0.80, 0.70)),
    'ceiling': mat('ceiling', (0.90, 0.87, 0.80)),
    'white': mat('white', (0.88, 0.87, 0.84), 0.6),
    'wood': mat('wood', (0.66, 0.44, 0.22), 0.6),
    'wood_dark': mat('wood_dark', (0.48, 0.30, 0.15), 0.6),
    'black': mat('black', (0.02, 0.02, 0.025), 0.45),
    'charcoal': mat('charcoal', (0.07, 0.07, 0.08), 0.7),
    'leaf': mat('leaf', (0.07, 0.30, 0.12), 0.55),
    'leaf_dark': mat('leaf_dark', (0.04, 0.19, 0.10), 0.55),
    'pot_white': mat('pot_white', (0.85, 0.84, 0.80), 0.5),
    'pot_grey': mat('pot_grey', (0.45, 0.47, 0.48), 0.6),
    'pot_yellow': mat('pot_yellow', (0.80, 0.62, 0.15), 0.6),
    'pole': mat('pole', (0.35, 0.22, 0.12)),
    'paper': mat('paper', (0.90, 0.88, 0.82)),
    'mug': mat('mug', (0.55, 0.68, 0.66), 0.4),
    'red': mat('red', (0.70, 0.10, 0.08), 0.5),
    'pine': mat('pine', (0.03, 0.10, 0.09)),
    'shore': mat('shore', (0.05, 0.09, 0.10)),
    'lake': mat('lake', P['lake'], 0.10, metallic=0.6),
    'bar_glow': mat('bar_glow', (1, 0.8, 0.55), emit=(1.0, 0.72, 0.42), strength=P['bar_glow']),
    'fairy': mat('fairy', (1, 0.8, 0.5), emit=(1.0, 0.70, 0.35), strength=P['fairy_glow']),
    'globe': mat('globe', (0.95, 0.90, 0.80), 0.4, emit=(1.0, 0.72, 0.40), strength=P['globe_glow']),
    'star': mat('star', (0, 0, 0), emit=(0.9, 0.92, 1.0), strength=25),
    'screen_term': mat('screen_term', (0, 0, 0), emit=(0.01, 0.10, 0.035), strength=1.2 * P['screen']),
    'term_text': mat('term_text', (0, 0, 0), emit=(0.2, 1.0, 0.4), strength=5),
    'screen_proj': mat('screen_proj', (0, 0, 0), emit=(0.03, 0.04, 0.09), strength=1.2),
}
for key, col in {'c_purple': (0.45, 0.25, 0.85), 'c_green': (0.15, 0.75, 0.50),
                 'c_amber': (0.95, 0.60, 0.12), 'c_blue': (0.20, 0.45, 0.95),
                 'c_magenta': (0.85, 0.20, 0.45), 'c_orange': (0.95, 0.45, 0.12)}.items():
    M[key] = mat(key, col, 0.7)
    M[key + '_glow'] = mat(key + '_glow', (0, 0, 0), emit=col, strength=3)

def floor_material():
    m = mat('floor', (0.60, 0.42, 0.24), 0.5)
    nt = m.node_tree
    brick = nt.nodes.new('ShaderNodeTexBrick')
    brick.inputs['Color1'].default_value = (0.62, 0.43, 0.24, 1)
    brick.inputs['Color2'].default_value = (0.52, 0.35, 0.19, 1)
    brick.inputs['Mortar'].default_value = (0.36, 0.24, 0.13, 1)
    brick.inputs['Scale'].default_value = 1.0
    brick.inputs['Mortar Size'].default_value = 0.004
    brick.inputs['Brick Width'].default_value = 1.1
    brick.inputs['Row Height'].default_value = 0.11
    coord = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(coord.outputs['Object'], brick.inputs['Vector'])
    nt.links.new(brick.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def mountain_material(name, low, mid, snow_from):
    m = mat(name, low, 0.9)
    nt = m.node_tree
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    rng = nt.nodes.new('ShaderNodeMapRange')
    rng.inputs['From Min'].default_value = 0.0
    rng.inputs['From Max'].default_value = 16.0
    nt.links.new(geo.outputs['Position'], sep.inputs['Vector'])
    nt.links.new(sep.outputs['Z'], rng.inputs['Value'])
    nt.links.new(rng.outputs['Result'], ramp.inputs['Fac'])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.05, (*low, 1)
    e[1].position, e[1].color = snow_from / 16 - 0.05, (*mid, 1)
    s = e.new(snow_from / 16)
    s.color = (0.95, 0.96, 1.0, 1)
    nt.links.new(ramp.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

M['floor'] = floor_material()
M['alps'] = mountain_material('alps', (0.06, 0.08, 0.15), (0.20, 0.23, 0.36), 3.0)
M['lake_hills'] = mountain_material('lake_hills', (0.03, 0.10, 0.09), (0.16, 0.22, 0.30), 6.5)

# ───────────────────────── Bausteine ─────────────────────────
def finish(obj, material, parent=None, bevel=0.0, segments=2):
    obj.data.materials.append(material)
    if parent:
        obj.parent = parent
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments = bevel, segments
        mod.limit_method = 'ANGLE'
        mod.harden_normals = True          # Flaechen bleiben flach, nur die Rundung wird weich schattiert
        obj.data.shade_smooth()
    return obj

# Abgerundete Kanten: Boxen bekommen automatisch eine Fase passend zur Groesse (auch im Licht-Backen sichtbar).
# Ausgenommen: Raumhuelle und winzige/duenne Teile (Tastenkappen, Etiketten, Papier, Teppichfransen ...).
NO_BEVEL = ('floor', 'ceiling', 'wall_', 'w_below', 'w_above', 'w_back', 'w_front', 'skirting', 'cornice',
            'keycap', 'rug_', 'spine_band', 'notebook_line', 'loose_paper', 't_line', 'p_card',
            'm_screen', 'bar_light', 'bw_light_', 'bw_book_label', 'bw_art', 'bw_washi', 'bw_paper_edge',
            'lake', 'valley', 'shore')                    # Landschaft draussen
BEVEL_MIN_THICK, BEVEL_MIN_SIZE = 0.012, 0.06     # duenner oder kleiner (in m): keine Fase

def auto_bevel(name, size):
    """Fasenbreite und Segmente fuer eine Box der Groesse size (m); (0, 0) = keine Fase."""
    if name.startswith(NO_BEVEL) or min(size) < BEVEL_MIN_THICK or max(size) < BEVEL_MIN_SIZE:
        return 0.0, 0
    width = min(max(0.2 * min(size), 0.002), 0.016)
    return width, bevel_segments(size)

def bevel_segments(size):
    return 3 if max(size) >= 0.35 else 2 if max(size) >= 0.12 else 1

def box(name, size, loc, material, parent=None, rot=(0, 0, 0), bevel=None):
    """bevel=None: automatisch nach Groesse; 0: keine Fase; Zahl: diese Breite (Meter, nach Skalierung)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name, o.scale = name, size
    width, segments = auto_bevel(name, size)
    if bevel is not None:
        tiny = name.startswith(NO_BEVEL) or max(size) < BEVEL_MIN_SIZE
        width, segments = (0.0, 0) if tiny or not bevel else (bevel, bevel_segments(size))
    if width:
        # Skalierung in das Netz uebernehmen, sonst wird die Fase mit der Box verzerrt (Breite in Metern).
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, parent, width, segments)

def cyl(name, r, h, loc, material, parent=None, r_top=None, verts=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r_top is None else r_top,
                                    depth=h, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    return finish(o, material, parent)

def blob(name, scale, loc, material, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name, o.scale = name, scale
    return finish(o, material, parent)

def group(name, loc=(0, 0, 0), rot_z=0.0, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location, e.rotation_euler = loc, (0, 0, rot_z)
    e.parent = parent
    scene.collection.objects.link(e)
    return e

# ───────────────────────── Raum ─────────────────────────
BACK_Y, FRONT_Y, HEIGHT = 2.8, -2.4, 2.6
BACK_HALF = 2.1 if RECHTECK else 1.6
SLOPE = 0.0 if RECHTECK else 1.4 / 3.3  # Seitenwände öffnen sich nach vorn (Bühnenform); Rechteck: parallel
FRONT_HALF = BACK_HALF + (BACK_Y - FRONT_Y) * SLOPE
WALL_LEN = math.hypot(FRONT_HALF - BACK_HALF, BACK_Y - FRONT_Y)
WALL_T = 0.15
WIN = (-WALL_LEN / 2 + 0.35, -WALL_LEN / 2 + 1.80, 0.88, 2.12)   # x0, x1, z0, z1 lokal

floor = box('floor', (9, 6.5, 0.1), (0, 0.4, -0.05), M['floor'])
bpy.ops.object.transform_apply(scale=True)
box('ceiling', (9, 6.5, 0.1), (0, 0.4, HEIGHT + 0.05), M['ceiling'])
box('wall_back', (2 * BACK_HALF + 0.4, WALL_T, HEIGHT), (0, BACK_Y + WALL_T / 2, HEIGHT / 2), M['terracotta'])
box('wall_front', (9, WALL_T, HEIGHT), (0, FRONT_Y - WALL_T / 2, HEIGHT / 2), M['cream'])
box('skirting', (2 * BACK_HALF, 0.02, 0.08), (0, BACK_Y - 0.01, 0.04), M['white'])
box('cornice', (2 * BACK_HALF, 0.05, 0.07), (0, BACK_Y - 0.025, HEIGHT - 0.035), M['ceiling'])

def side_wall(sign):
    """sign=+1 rechte Wand, -1 linke Wand. Lokal: x entlang der Wand (hinten negativ), z hoch."""
    mid = (sign * (BACK_HALF + FRONT_HALF) / 2, (BACK_Y + FRONT_Y) / 2, 0)
    rot = math.atan2(FRONT_Y - BACK_Y, sign * (FRONT_HALF - BACK_HALF))
    g = group('wall_right' if sign > 0 else 'wall_left', mid, rot)
    inside = -sign                                    # lokale y-Richtung, die in den Raum zeigt
    x0, x1, z0, z1 = WIN
    half = WALL_LEN / 2 + 0.2
    box('w_below', (2 * half, WALL_T, z0), (0, 0, z0 / 2), M['cream'], g)
    box('w_above', (2 * half, WALL_T, HEIGHT - z1), (0, 0, (HEIGHT + z1) / 2), M['cream'], g)
    box('w_back', (x0 + half, WALL_T, z1 - z0), ((x0 - half) / 2, 0, (z0 + z1) / 2), M['cream'], g)
    box('w_front', (half - x1, WALL_T, z1 - z0), ((x1 + half) / 2, 0, (z0 + z1) / 2), M['cream'], g)
    # Fensterrahmen, Sprossen, Fensterbank
    cx, cz, w, h, f = (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0.06
    for nm, size, loc in [('top', (w, 0.10, f), (cx, 0, z1 - f / 2)), ('bottom', (w, 0.10, f), (cx, 0, z0 + f / 2)),
                          ('l', (f, 0.10, h), (x0 + f / 2, 0, cz)), ('r', (f, 0.10, h), (x1 - f / 2, 0, cz)),
                          ('mullion', (0.05, 0.08, h), (cx, 0, cz)),
                          ('bar', (w, 0.03, 0.025), (cx, 0, z0 + h * 0.68))]:
        box('frame_' + nm, size, loc, M['white'], g)
    box('sill', (w + 0.12, 0.22, 0.035), (cx, inside * 0.13, z0 - 0.018), M['white'], g, bevel=0.006)
    return g, inside

wall_r, in_r = side_wall(+1)
wall_l, in_l = side_wall(-1)

# ───────────────────────── Schreibtisch ─────────────────────────
DESK_SCALE = 1.28
DESK_PIVOT = Vector((0, BACK_Y, 0))
_before_desk = set(bpy.data.objects)

def desk_point(x, y, z):
    return tuple(DESK_PIVOT + DESK_SCALE * (Vector((x, y, z)) - DESK_PIVOT))

DESK_Z, DESK_Y = 0.74, 2.36
box('desk_top', (1.55, 0.78, 0.04), (0, DESK_Y, DESK_Z - 0.02), M['wood'], bevel=0.008)
for sx in (-0.6, 0.6):
    box('desk_leg', (0.07, 0.05, DESK_Z - 0.06), (sx, DESK_Y + 0.05, (DESK_Z - 0.06) / 2), M['white'])
    box('desk_foot', (0.08, 0.66, 0.03), (sx, DESK_Y, 0.015), M['white'])

def monitor(x, rot, screen_mat, deco):
    g = group('monitor', (x, DESK_Y + 0.17, DESK_Z), rot)
    box('m_base', (0.22, 0.16, 0.012), (0, 0, 0.006), M['black'], g)
    box('m_neck', (0.04, 0.03, 0.14), (0, 0.03, 0.08), M['black'], g)
    box('m_body', (0.60, 0.035, 0.36), (0, 0, 0.32), M['black'], g, bevel=0.006)
    box('m_screen', (0.57, 0.004, 0.32), (0, -0.019, 0.325), screen_mat, g)
    deco(g)

def terminal_lines(g):
    widths = [0.30, 0.22, 0.0, 0.38, 0.34, 0.16, 0.0, 0.10]
    for i, w in enumerate(widths):
        if w:
            box('t_line', (w, 0.002, 0.012), (-0.25 + w / 2, -0.022, 0.455 - i * 0.032), M['term_text'], g)

def project_cards(g):
    cards = [('c_purple_glow', -0.135, 0.395), ('c_green_glow', 0.135, 0.395),
             ('c_amber_glow', -0.135, 0.255), ('c_blue_glow', 0.135, 0.255)]
    for key, cx, cz in cards:
        box('p_card', (0.23, 0.002, 0.11), (cx, -0.022, cz), M[key], g)

monitor(-0.32, 0.10, M['screen_term'], terminal_lines)
monitor(0.33, -0.12, M['screen_proj'], project_cards)

# Lichtleiste über den Monitoren, 11 cm (Welt) tiefer (C1/C2: sonst schnitt sie aus Augenhöhe den unteren Rand des Bilds dahinter).
# Die Stange endet oben auf Höhe der Leistenmitte; ein kurzer Querarm führt von der Stange zur Leiste.
BAR_DROP = 0.11 / DESK_SCALE
BAR_Z = DESK_Z + 0.62 - BAR_DROP
STAND_LEN = BAR_Z - DESK_Z
box('bar_stand', (0.02, 0.02, STAND_LEN), (0, DESK_Y + 0.33, DESK_Z + STAND_LEN / 2), M['black'])
box('bar', (1.00, 0.035, 0.022), (0, DESK_Y + 0.20, BAR_Z), M['black'])
box('bar_arm', (0.02, 0.1225, 0.02), (0, DESK_Y + 0.27875, BAR_Z), M['black'])
box('bar_light', (0.96, 0.02, 0.004), (0, DESK_Y + 0.19, DESK_Z + 0.607 - BAR_DROP), M['bar_glow'])

# Kleinteile am Tisch
box('keyboard', (0.42, 0.13, 0.018), (-0.10, DESK_Y - 0.10, DESK_Z + 0.009), M['black'], bevel=0.004)
blob('mouse', (0.032, 0.05, 0.016), (0.30, DESK_Y - 0.14, DESK_Z + 0.014), M['charcoal'])
cyl('mug', 0.042, 0.095, (0.50, DESK_Y + 0.02, DESK_Z + 0.048), M['mug'], verts=12)
cyl('pen_cup', 0.036, 0.09, (0.62, DESK_Y + 0.14, DESK_Z + 0.045), M['charcoal'], verts=8)
for i, col in enumerate(['red', 'c_blue', 'paper']):
    cyl('pen', 0.005, 0.15, (0.61 + i * 0.012, DESK_Y + 0.14, DESK_Z + 0.12), M[col], verts=5, rot=(0.15 * (i - 1), 0.1, 0))
box('notepad', (0.15, 0.20, 0.012), (-0.52, DESK_Y - 0.16, DESK_Z + 0.006), M['paper'], rot=(0, 0, 0.18))
box('note_pen', (0.012, 0.14, 0.01), (-0.50, DESK_Y - 0.16, DESK_Z + 0.018), M['c_blue'], rot=(0, 0, -0.5))
box('phone', (0.07, 0.145, 0.008), (-0.30, DESK_Y - 0.26, DESK_Z + 0.004), M['black'], rot=(0, 0, -0.25), bevel=0.003)

# Kopfhörer am Ständer (rechts am Tisch)
hp = group('headphones', (0.70, DESK_Y + 0.26, DESK_Z))
cyl('hp_base', 0.06, 0.012, (0, 0, 0.006), M['black'], hp, verts=12)
cyl('hp_pole', 0.012, 0.26, (0, 0, 0.13), M['black'], hp, verts=8)
bpy.ops.mesh.primitive_torus_add(major_radius=0.085, minor_radius=0.012, major_segments=14, minor_segments=5,
                                 location=(0, 0, 0.20), rotation=(math.pi / 2, 0, 0))
finish(bpy.context.object, M['charcoal'], hp)
for sx in (-0.085, 0.085):
    cyl('hp_cup', 0.045, 0.035, (sx, 0, 0.16), M['charcoal'], hp, verts=10, rot=(0, math.pi / 2, 0))

desk_group = group('desk', DESK_PIVOT)
desk_group.scale = (DESK_SCALE,) * 3
for o in [o for o in bpy.data.objects if o not in _before_desk and o.parent is None and o is not desk_group]:
    o.location = Vector(o.location) - DESK_PIVOT
    o.parent = desk_group

# Stuhl (angeschnitten im Vordergrund)
chair = group('chair', (1.02, 1.25, 0), -0.55)
for k in range(5):                                   # Fußkreuz
    box('ch_leg', (0.30, 0.05, 0.035), (0.14 * math.cos(k * 1.2566), 0.14 * math.sin(k * 1.2566), 0.05), M['black'], chair, rot=(0, 0, k * 1.2566))
cyl('ch_post', 0.03, 0.36, (0, 0, 0.26), M['black'], chair, verts=8)
box('ch_seat', (0.50, 0.50, 0.09), (0, 0, 0.48), M['charcoal'], chair, bevel=0.03)
box('ch_back', (0.46, 0.09, 0.62), (0, -0.25, 0.84), M['charcoal'], chair, rot=(-0.12, 0, 0), bevel=0.035)

# ───────────────────────── Rückwand: Bilder ─────────────────────────
def frame(name, x, z, w, h, inner_mat, frame_mat=None, deco=None):
    g = group(name, (x, BACK_Y, z))
    box('f_rim', (w, 0.025, h), (0, -0.0125, 0), frame_mat or M['black'], g)
    box('f_in', (w - 0.04, 0.004, h - 0.04), (0, -0.027, 0), inner_mat, g)
    if deco:
        deco(g)
    return g

def poster_shapes(g):                 # eigenes abstraktes Motiv statt des echten Plakats
    for key, sx, sz, w, h in [('c_orange', 0, 0.13, 0.26, 0.10), ('c_magenta', -0.07, 0.01, 0.12, 0.10),
                              ('c_blue', 0.07, 0.01, 0.12, 0.10), ('black', 0, -0.11, 0.26, 0.07),
                              ('c_orange', 0, -0.20, 0.20, 0.05)]:
        box('p_shape', (w, 0.003, h), (sx, -0.031, sz), M[key], g)

def tall_lines(g):
    for sx, rz in ((-0.05, 0.25), (0.05, -0.25)):
        box('line', (0.03, 0.003, 0.34), (sx, -0.031, 0.05), M['charcoal'], g, rot=(0, rz, 0))

frame('poster', -0.50, 2.16, 0.42, 0.62, M['paper'], deco=poster_shapes)
frame('small_art', 0.06, 2.26, 0.22, 0.34, M['wood'], deco=lambda g: box('bulb', (0.05, 0.003, 0.16), (0, -0.031, 0), M['paper'], g))
frame('tall_art', 0.56, 2.17, 0.34, 0.56, M['paper'], deco=tall_lines)
frame('photo_card', 0.06, 1.95, 0.12, 0.16, M['c_blue'], M['wood'])
for i, (dx, dz, w, h, key) in enumerate([(-1.38, 2.08, .13, .16, 'c_amber'), (-1.20, 2.14, .12, .15, 'c_green'),
                                          (-1.02, 2.05, .12, .16, 'c_purple'), (-1.34, 1.84, .14, .12, 'c_blue'),
                                          (-1.14, 1.88, .13, .15, 'c_magenta'), (-0.96, 1.80, .12, .14, 'c_orange')]):
    frame('gallery', dx, dz, w, h, M[key], M['black'] if i % 2 else M['paper'])
box('wall_shelf', (0.46, 0.12, 0.025), (-1.18, BACK_Y - 0.06, 1.42), M['wood'])
for i, key in enumerate(['c_blue', 'paper', 'c_magenta', 'charcoal']):
    box('shelf_book', (0.035, 0.09, 0.13 + 0.02 * (i % 2)), (-1.32 + i * 0.045, BACK_Y - 0.06, 1.50), M[key])
cyl('shelf_pot', 0.035, 0.06, (-1.04, BACK_Y - 0.06, 1.465), M['pot_white'], verts=8)
blob('shelf_plant', (0.05, 0.05, 0.06), (-1.04, BACK_Y - 0.06, 1.54), M['leaf'])

# ───────────────────────── Linke Seite: Regal + Pflanzen ─────────────────────────
x0, x1 = WIN[0] - 0.15, WIN[1] + 0.35
SH_D, SH_H = 0.40, 0.76
sy = in_l * (WALL_T / 2 + SH_D / 2)
box('shelf_body', (x1 - x0, SH_D, SH_H), ((x0 + x1) / 2, sy, SH_H / 2), M['white'], wall_l)
box('shelf_top', (x1 - x0 + 0.06, SH_D + 0.05, 0.035), ((x0 + x1) / 2, sy, SH_H + 0.018), M['wood'], wall_l, bevel=0.006)
cols = 5
cw = (x1 - x0 - 0.04) / cols
for c in range(cols):
    for r in range(2):
        cx = x0 + 0.02 + cw * (c + 0.5)
        cz = 0.04 + (SH_H - 0.06) / 2 * (r + 0.5)
        fy = in_l * (WALL_T / 2 + SH_D + 0.001)
        box('cubby', (cw - 0.03, 0.01, (SH_H - 0.06) / 2 - 0.03), (cx, fy, cz), M['charcoal'], wall_l)
        if (c + r) % 2 == 0:                       # Ordner = Lebenslauf-Stationen
            for k, key in enumerate(random.sample(['black', 'c_amber', 'paper', 'c_blue', 'c_green'], 3)):
                box('folder', (0.055, 0.02, 0.26), (cx - 0.09 + k * 0.065, fy + in_l * 0.012, cz - 0.02), M[key], wall_l)

def monstera(parent, lx, ly, lz):
    g = group('monstera', (lx, ly, lz), parent=parent)
    cyl('pot', 0.15, 0.24, (0, 0, 0.12), M['pot_grey'], g, r_top=0.19, verts=10)
    cyl('pole', 0.035, 0.95, (0, 0, 0.70), M['pole'], g, verts=8)
    for i in range(9):
        a, h = i * 2.4, 0.45 + (i % 5) * 0.17
        r = 0.16 + (i % 3) * 0.06
        lx, ly = math.cos(a) * r, math.sin(a) * r
        blob('leaf', (0.21, 0.16, 0.014), (lx, ly, h),
             M['leaf'] if i % 2 else M['leaf_dark'], g, rot=(0.5 * math.sin(a * 1.7), 0.6 * math.cos(a), a))
        stem = Vector((lx, ly, 0.10))                       # Stiel vom Stab zum Blatt
        cyl('stem', 0.008, stem.length, (lx / 2, ly / 2, h - 0.05), M['leaf_dark'], g, verts=5,
            rot=stem.to_track_quat('Z', 'Y').to_euler())

def zz_plant(parent, lx, ly, lz, pot):
    g = group('zz', (lx, ly, lz), parent=parent)
    cyl('pot', 0.11, 0.20, (0, 0, 0.10), M[pot], g, r_top=0.13, verts=10)
    for i in range(7):
        a = i * 0.9
        tilt = 0.25 + 0.12 * (i % 3)
        blob('frond', (0.035, 0.05, 0.28), (math.cos(a) * 0.09, math.sin(a) * 0.09, 0.44),
             M['leaf_dark'] if i % 2 else M['leaf'], g, rot=(tilt * math.sin(a), -tilt * math.cos(a), 0))

py = in_l * (WALL_T / 2 + SH_D * 0.5)
monstera(wall_l, x1 - 0.30, py, SH_H + 0.035)
zz_plant(wall_l, x0 + 0.30, py, SH_H + 0.035, 'pot_white')
zz_plant(wall_l, (x0 + x1) / 2 + 0.05, py + in_l * 0.05, SH_H + 0.035, 'pot_yellow')

# ───────────────────────── Rechte Seite: Beistelltisch ─────────────────────────
rx0, rx1, R_D = WIN[0] - 0.10, WIN[1] + 0.45, 0.50
ry = in_r * (WALL_T / 2 + R_D / 2)
box('side_top', (rx1 - rx0, R_D, 0.04), ((rx0 + rx1) / 2, ry, 0.72), M['wood'], wall_r, bevel=0.008)
box('drawers', (0.62, R_D - 0.04, 0.62), (rx1 - 0.34, ry, 0.34), M['wood_dark'], wall_r, bevel=0.008)
for k in range(3):
    box('handle', (0.22, 0.02, 0.022), (rx1 - 0.34, in_r * (WALL_T / 2 + R_D + 0.005), 0.16 + k * 0.19), M['white'], wall_r)
box('side_leg', (0.05, 0.05, 0.70), (rx0 + 0.06, in_r * (WALL_T / 2 + R_D - 0.06), 0.35), M['white'], wall_r)
box('books_a', (0.26, 0.19, 0.05), (rx1 - 0.55, ry, 0.765), M['c_blue'], wall_r, rot=(0, 0, 0.2))
box('books_b', (0.22, 0.17, 0.035), (rx1 - 0.55, ry, 0.81), M['paper'], wall_r, rot=(0, 0, -0.15))
box('lean_frame', (0.24, 0.02, 0.26), (rx0 + 0.42, in_r * 0.16, 0.87), M['wood'], wall_r, rot=(in_r * 0.22, 0, 0))
box('lean_pic', (0.17, 0.006, 0.19), (rx0 + 0.42, in_r * 0.172, 0.87), M['red'], wall_r, rot=(in_r * 0.22, 0, 0))
cyl('red_mug', 0.04, 0.10, (rx0 + 0.18, in_r * 0.285, 0.79), M['red'], wall_r, verts=10)   # C1: 6,5 cm vor die Fensterbank (stand 12 mm darunter)
sill_x = (WIN[0] + WIN[1]) / 2 + 0.38
cyl('sill_pot', 0.055, 0.09, (sill_x, in_r * 0.14, WIN[2] + 0.045), M['pot_white'], wall_r, verts=8)
blob('sill_plant', (0.09, 0.09, 0.10), (sill_x, in_r * 0.14, WIN[2] + 0.17), M['leaf'], wall_r)

# Lichterkette um das rechte Fenster
def fairy_lights(parent, inside):
    y = inside * (WALL_T / 2 + 0.02)
    a, b, lo, hi = WIN[0] - 0.12, WIN[1] + 0.12, WIN[2] + 0.25, WIN[3] + 0.16
    pts = [(a, lo + (hi - lo) * t / 6) for t in range(7)]
    pts += [(a + (b - a) * t / 10, hi - 0.07 * abs(math.sin(t * 1.3))) for t in range(1, 11)]
    pts += [(b, hi - (hi - lo) * t / 6) for t in range(1, 7)]
    for i, (px, pz) in enumerate(pts):
        blob('bulb', (0.016, 0.016, 0.016), (px, y, pz), M['fairy'], parent)
        if i % 4 == 0:
            light = bpy.data.lights.new('fairy_light', 'POINT')
            light.energy, light.color, light.shadow_soft_size = P['fairy_energy'], (1.0, 0.62, 0.30), 0.05
            lo_obj = bpy.data.objects.new('fairy_light', light)
            lo_obj.location, lo_obj.parent = (px, y + inside * 0.06, pz), parent
            scene.collection.objects.link(lo_obj)
    # C1 3: Kabel links durch die Birnen hoch, oben auf den Stangenhaltern hinter der Stange (Birnen haengen an kurzen
    # Stichen), rechts hinter dem Vorhang durch die Birnen hinab und verdeckt bis auf die Fensterbank.
    top = hi + 0.009                                    # liegt auf den Haltern der Stange (Mitte hi, Arm r 6 mm)
    sill_end = (WIN[0] + WIN[1]) / 2 + 0.765, WIN[2] + 0.002   # auf der Fensterbank, hinter dem rechten Vorhang
    main = pts[:7] + [(a, top), (b, top)] + [(b, pz) for px, pz in pts[17:]] + [sill_end]
    drops = [((px, top), (px, pz + 0.012)) for px, pz in pts[7:17] if top - pz > 0.02]
    curve = bpy.data.curves.new('fairy_wire', 'CURVE')
    curve.dimensions, curve.bevel_depth = '3D', 0.003
    for line in [main] + drops:
        sp = curve.splines.new('POLY')
        sp.points.add(len(line) - 1)
        for p, (px, pz) in zip(sp.points, line):
            p.co = (px, y, pz, 1)
    wire = bpy.data.objects.new('fairy_wire', curve)
    wire.parent = parent
    wire.data.materials.append(M['black'])
    scene.collection.objects.link(wire)

fairy_lights(wall_r, in_r)

# ───────────────────────── Landschaft draußen ─────────────────────────
def mountain_arc(name, a0, a1, radius, depth, peak, material, cols=46, rows=7, seed=0.0):
    """Bergkette als Bogen. Winkel in Grad, gemessen von +y Richtung +x."""
    verts, faces = [], []
    for r in range(rows):
        for c in range(cols):
            ang = math.radians(a0 + (a1 - a0) * c / (cols - 1))
            ridge = math.sin(math.pi * r / (rows - 1)) ** 0.8
            n = noise.noise(Vector((c * 0.33 + seed, r * 0.5, seed)))
            jag = noise.noise(Vector((c * 1.1 + seed, r * 1.3, seed + 5)))
            edge = min(1.0, 6 * c / cols, 6 * (cols - 1 - c) / cols)
            hgt = max(0.0, peak * ridge * (0.55 + 0.6 * n + 0.25 * jag)) * (0.5 + 0.5 * edge)
            rad = radius + depth * r / (rows - 1)
            verts.append((math.sin(ang) * rad, math.cos(ang) * rad, hgt - 0.6))
    for r in range(rows - 1):
        for c in range(cols - 1):
            i = r * cols + c
            faces.append((i, i + 1, i + cols + 1, i + cols))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    obj.modifiers.new('tri', 'TRIANGULATE')
    return obj

# rechts: Alpenpanorama, zwei Staffeln
mountain_arc('alps_far', 8, 85, 46, 22, 11.5, M['alps'], seed=3.1)
mountain_arc('alps_near', 5, 88, 30, 12, 5.0, M['alps'], cols=40, seed=9.4)
box('valley', (80, 120, 0.1), (42, 30, -0.65), M['pine'])
for i in range(70):
    ang, rad = math.radians(random.uniform(12, 85)), random.uniform(9, 27)
    cyl('pine', random.uniform(0.5, 0.9), random.uniform(1.6, 2.8),
        (math.sin(ang) * rad, math.cos(ang) * rad, 0.5), M['pine'], r_top=0, verts=6)

# links: Bergsee mit Spiegelung, Berge weit hinten, eine Halbinsel mit Bäumen
mountain_arc('lake_hills', -88, -5, 72, 26, 16.0, M['lake_hills'], seed=21.7)
box('lake', (140, 200, 0.1), (-73, 40, -0.65), M['lake'])
box('shore', (2.6, 120, 0.12), (-4.4, 30, -0.60), M['shore'])
blob('peninsula', (7.5, 3.2, 0.45), (-21, 17.5, -0.62), M['shore'], rot=(0, 0, 0.5))
for i in range(16):
    px, py = -21 + random.uniform(-5.5, 5.5), 17.5 + random.uniform(-1.6, 1.6)
    cyl('lake_pine', 0.6, random.uniform(1.8, 3.0), (px, py + (px + 21) * 0.5, 0.7), M['pine'], r_top=0, verts=6)

# ───────────────────────── Himmel und Licht ─────────────────────────
world = bpy.data.worlds.new('dusk')
scene.world = world
world.use_nodes = True
wn = world.node_tree
coord = wn.nodes.new('ShaderNodeTexCoord')
sep = wn.nodes.new('ShaderNodeSeparateXYZ')
ramp = wn.nodes.new('ShaderNodeValToRGB')
wn.links.new(coord.outputs['Generated'], sep.inputs['Vector'])
wn.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
stops = P['sky']
el = ramp.color_ramp.elements
el[0].position, el[0].color = stops[0][0], (*stops[0][1], 1)
el[1].position, el[1].color = stops[-1][0], (*stops[-1][1], 1)
for pos, col in stops[1:-1]:
    e = el.new(pos)
    e.color = (*col, 1)
bg = wn.nodes['Background']
wn.links.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = P['sky_strength']

def add_light(name, kind, loc, energy, color, rot=(0, 0, 0), size=None, size_y=None):  # liefert das Objekt
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, color
    if kind == 'AREA':
        data.shape, data.size, data.size_y = 'RECTANGLE', size, size_y
    obj = bpy.data.objects.new(name, data)
    obj.location, obj.rotation_euler = loc, rot
    scene.collection.objects.link(obj)
    return obj

sun = add_light('sun_or_moon', 'SUN', (0, 0, 10), P['sun_energy'], P['sun_color'],
                rot=Vector(P['sun_dir']).to_track_quat('-Z', 'Y').to_euler())
sun.data.angle = math.radians(P['sun_angle'])

# Kugellampen am Boden (nachts an). R4: mit --huelle ersatzlos entfallen (Wunsch des Nutzers); der Globus auf dem
# Wandregal (interactive_globe) ist etwas anderes und bleibt.
for gx, gy, gr in [] if HUELLE else [(-1.05, 1.35, 0.15), (1.40, 2.30, 0.12) if RECHTECK else (1.45, 2.35, 0.12)]:
    blob('globe', (gr, gr, gr), (gx, gy, gr), M['globe']).modifiers.new('sub', 'SUBSURF').levels = 1
    if P['globe_energy']:
        add_light('globe_light', 'POINT', (gx, gy, gr + 0.02), P['globe_energy'] * gr / 0.15, (1.0, 0.66, 0.34)).data.shadow_soft_size = gr

if P['stars']:
    for i in range(170):
        ang, elev = random.uniform(0, 2 * math.pi), random.uniform(0.04, 0.9)
        d = 180
        blob('star', (random.uniform(0.35, 0.75),) * 3,
             (d * math.cos(elev) * math.cos(ang), d * math.cos(elev) * math.sin(ang), d * math.sin(elev)), M['star'])
add_light('bar_area', 'AREA', desk_point(0, DESK_Y + 0.17, DESK_Z + 0.58 - BAR_DROP), P['bar_energy'], (1.0, 0.74, 0.46), size=0.95, size_y=0.05)
add_light('room_fill', 'AREA', (0, 0.6, HEIGHT - 0.1), P['fill_energy'], P['fill_color'], size=2.2, size_y=2.2)
add_light('term_glow', 'POINT', desk_point(-0.32, DESK_Y - 0.05, DESK_Z + 0.30), 1.0, (0.3, 1.0, 0.5))

# ───────────────────────── Kamera und Render ─────────────────────────
cam_data = bpy.data.cameras.new('camera')
cam_data.lens = 17
cam = bpy.data.objects.new('camera', cam_data)
cam.location = (0.0, -1.20, 1.40)
scene.collection.objects.link(cam)
target = Vector((0.0, BACK_Y, 1.22))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.render.filepath = OUT
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.exposure = P['exposure']
try:
    scene.view_settings.look = 'AgX - Punchy'
except TypeError:
    pass

# Konturen für den gezeichneten Look
scene.render.use_freestyle = True
scene.render.line_thickness = 0.85
view_layer = scene.view_layers[0]
lineset = view_layer.freestyle_settings.linesets.new('outline')
lineset.select_silhouette, lineset.select_border, lineset.select_crease = True, True, True
lineset.linestyle.color = P['outline']
no_lines = bpy.data.collections.new('no_lines')
scene.collection.children.link(no_lines)
for o in bpy.data.objects:
    if o.name.split('.')[0] in {'floor', 'ceiling', 'wall_back', 'wall_front', 'w_below', 'w_above', 'w_back', 'w_front',
                                'lake', 'valley', 'shore', 'star', 'bulb', 'cornice', 'skirting'}:
        no_lines.objects.link(o)
lineset.select_by_collection = True
lineset.collection = no_lines
lineset.collection_negation = 'EXCLUSIVE'
view_layer.freestyle_settings.crease_angle = math.radians(120)

# --blend-out=<pfad> schreibt die .blend anderswohin (bestehende room*.blend-Dateien bleiben unberuehrt).
BLEND_OUT = next((a.split('=', 1)[1] for a in ARGS if a.startswith('--blend-out=')), None)

if WEB_EXPORT:
    sys.path.insert(0, HERE)
    from room_details import add_details
    add_details(globals())
    if FORMEN:
        from formen import apply_formen
        apply_formen(globals())
    if HUELLE:
        from huelle import apply_huelle
        apply_huelle(globals())
    if TISCH:
        from tisch import apply_tisch
        apply_tisch(globals())
    if SEITEN:
        from seiten import apply_seiten
        apply_seiten(globals())
    if BAKE:
        from bake_light import bake_all
        bake_all(HERE, globals())
    # Dedicated output preserves the original day/night scene files.
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT or os.path.join(HERE, 'room_web_baked.blend' if BAKE else 'room_web.blend'))
    os.makedirs(os.path.join(HERE, 'web', 'public'), exist_ok=True)
    glb = ('room_rect' if RECHTECK else 'room') + ('_baked.glb' if BAKE else '.glb')
    # L1: Die Landschaft (Berge, See, Fichten, Sterne) blendet der Browser immer aus (Ausblick im Shader, landscape.js);
    # sie wird nur beim Backen als Boden vor dem Himmel gebraucht und fehlt deshalb in der GLB (ca. 0,2 MB).
    for o in [o for o in bpy.data.objects if o.name.startswith(('alps', 'lake', 'pine', 'shore', 'valley', 'star', 'peninsula'))]:
        bpy.data.objects.remove(o, do_unlink=True)
    glb_path = os.path.join(HERE, 'web', 'public', glb)
    bpy.ops.export_scene.gltf(filepath=glb_path,
                              export_format='GLB', export_apply=True, export_lights=False,
                              export_cameras=False, export_animations=False)
    # L1: Normalen int8, Texturkoordinaten uint16 (KHR_mesh_quantization), ein bufferView je Art (glb_pack.py)
    from glb_pack import pack_file
    pack_file(glb_path)
    print('WEB_EXPORT_OK')
else:
    if FORMEN:
        sys.path.insert(0, HERE)
        from formen import apply_formen
        apply_formen(globals())
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT or os.path.join(HERE, 'room_%s.blend' % MODE))
    bpy.ops.render.render(write_still=True)
    print('RENDER_OK', OUT)
