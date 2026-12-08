"""Lightmap-Baking fuer die Web-Szene: drei Stimmungen (day, dusk, night) bei EINER gemeinsamen UV-Ebene.

Wird von build_room.py im --web-Pfad aufgerufen, wenn zusaetzlich --bake angegeben ist:

    Blender -b -P build_room.py -- preview_web.png 16 day --web --bake [--bake-size=2048] [--bake-samples=256]
            [--bake-moods=day,dusk,night] [--blend-out=<pfad>]

Ablauf:
  1. Feste Raumobjekte auswaehlen (ohne Landschaft, ohne reine Leuchtflaechen, ohne MOVABLE).
     Bewegliche Objekte (MOVABLE) sind fuer alle Lichtstrahlen unsichtbar: kein gebackener Schatten.
  2. Modifikatoren anwenden; Boden und Decke an den Wandinnenseiten zerschneiden (bake_light_moods.flatten_shell).
  3. Zweite UV-Ebene 'lightmap': sichtbare und nie sichtbare Flaechen (Mittelpunkt ausserhalb des Raums) getrennt
     abwickeln; sichtbare in Weltmass, nie sichtbare auf HIDDEN_SCALE verkleinert, kleine Objekte vergroessert
     (MIN_PX, MIN_BOOST). Gepackt in PACK_GROUPS Teil-Atlanten, die danach als Quadrate verteilt werden.
  4. Kopie aller Objekte zu einem Hilfsobjekt verbinden. Lampen ergaenzen (Leselampe, Bildschirme, Kugellampen,
     Regalleiste). Je Stimmung: Himmel, Sonne, Lampen und Leuchtstaerken aus MOODS setzen, backen (Cycles, Diffus
     direkt+indirekt ohne Farbe), entrauschen, durch scale teilen, als sRGB-JPEG speichern
     (web/public/lightmap_<stimmung>.jpg + .json mit knee, exposure, Sonnenrichtung/-farbe, ambient, movable).
     R4: Kodierung y = x / (x + knee) statt x / scale (siehe knee_encode), Dekodierung im Browser (baked-light.js);
     Bildformat WebP (cwebp), Rueckfall JPEG.
  5. Die UV-Ebene ist fuer alle Stimmungen dieselbe; die GLB (room_baked.glb) wird einmal exportiert.

Landschaft (alps/lake/pine/shore/valley/peninsula/star) wird NICHT gebacken, bleibt aber in der Lichtberechnung
sichtbar (verdeckt den unteren Himmel wie ein echter Boden).
"""
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import time
import zlib

import bpy
import numpy as np

LANDSCAPE = ('alps', 'lake', 'pine', 'shore', 'valley', 'star', 'peninsula')
SCREEN_OBJECTS = ('m_screen', 't_line', 'p_card', 'interactive_phone_screen')   # Bildschirme, im Browser ersetzt/ausgeblendet
UV_NAME = 'lightmap'
JPEG_QUALITY = 85        # nur noch Rueckfall ohne cwebp
WEBP_QUALITY = 87        # R4: WebP (cwebp), siehe save_lightmap. C2 3: 85 -> 87, weniger Farbbloecke auf den Waenden (+~12 % Groesse)
MOODS_TO_BAKE = ('day', 'dusk', 'night', 'dawn', 'trueb')   # Teil A: truebes Tageslicht ohne Sonnenflecken
KNEE_HEADROOM = 6.0      # Befund C: 99,9-%-Wert = 6 * knee (siehe save_lightmap)
SMOOTH = ('curtain_fold',)   # nur fuers Backen weich schattiert: sonst harte Streifen je Zylinderfacette
# C1 3: tiefe Falten (Flanken bis 160 Grad zueinander). smart_project schnitt fast jede Flanke zu einer eigenen Insel,
# schmaler als ein Texel (1,1 cm) -> schwarze Schlitze. Diese Objekte (eine Bahn ohne Naht) werden als eine Insel abgewickelt.
CONTINUOUS_UV = ('curtain_fold',)   # nur fuer Objekte ganz ohne verborgene Flaechen (sonst zerreisst das getrennte Skalieren die Insel)

# Bewegliche Objekte (Namensanfaenge wie in Blender, ohne .001-Endung). Sie werden NICHT gebacken, werfen in Blender
# keinen Schatten und kein Streulicht (sonst bliebe ihr Schatten an der alten Stelle zurueck) und bekommen im Browser
# ein eigenes einfaches Licht aus der gemischten Stimmung (baked-light.js). Die Liste steht in jeder lightmap_*.json.
# Beispiel: das blaue Buch auf dem Beistelltisch ('books_a'). Weitere Eintraege, z. B. der Stuhl: 'ch_'.
MOVABLE = ('books_a', 'bw_ivy', 'bw_bloom', 'bw_glass_jar', 'bw_star_ring', 'bw_star_points', 'reading_book', 'reading_spine')
# Bewegliche, die beim Backen trotzdem Schatten werfen (weicher Schatten der Haengepflanzen an der Rueckwand).
SHADOW_CASTERS = ('bw_ivy', 'bw_bloom')
# R1 (--huelle) hatte die runden Papierlampen ('globe') hier als beweglich gefuehrt; seit R4 gibt es sie mit --huelle nicht
# mehr (Wunsch des Nutzers), der Eintrag ist entfallen. Ohne --huelle (Trapez) werden sie wie frueher gebacken.
# R3 (--seiten): neue Pflanzen wie die Haengepflanzen (Raumlicht, werfen Schatten); Fensterglas nicht gebacken und fuer
# alle Strahlen unsichtbar (sonst haelt es Sonne und Himmel ab).
if '--seiten' in sys.argv:
    MOVABLE += ('plant_', 'window_glass')
    SHADOW_CASTERS += ('plant_',)
# bw_ivy/bw_bloom (Block B Haengepflanzen): viele kleine, duenne Blaetter wurden gebacken fast schwarz (Selbstverschattung,
# winzige Atlasinseln); als 'beweglich' bekommen sie das gemischte Raumlicht und bleiben gruen.
# Designprobe A7 (--rechteck): eigene Lightmap-Dateien neben denen des Trapez-Raums.
PREFIX = 'lightmap_rect_' if '--rechteck' in sys.argv else 'lightmap_'


def _arg(name, default):
    for a in sys.argv:
        if a.startswith(name + '='):
            return type(default)(a.split('=', 1)[1])
    return default


def _principled(material):
    if material is None or not material.node_tree:
        return None
    return next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)


def is_emitter(material):
    """Selbstleuchtende Flaechen: Bildschirme, Text, Lichtleisten, Lichterkette."""
    b = _principled(material)
    if b is None:
        return False
    strength = b.inputs['Emission Strength'].default_value
    base = max(b.inputs['Base Color'].default_value[:3])
    return strength >= 1.0 or (strength > 0 and base < 0.05)


def bake_targets():
    out = []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.hide_render:
            continue
        if o.name.startswith(LANDSCAPE) or o.name.startswith(SCREEN_OBJECTS) or o.name.startswith(MOVABLE):
            continue
        mats = [s.material for s in o.material_slots]
        if mats and all(is_emitter(m) for m in mats):
            continue
        out.append(o)
    return out


def apply_modifiers(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if not o.modifiers:
            continue
        old = o.data
        new = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.clear()
        o.data = new
        name = old.name
        bpy.data.meshes.remove(old)
        new.name = name


HIDDEN_SCALE = 0.03      # nie sichtbare Flaechen: 3 % der Kantenlaenge (0,1 % der Flaeche)
MIN_PX = 8               # Mindestbreite kleiner Objekte im Atlas (zweitkleinste Abmessung), Pixel
MIN_BOOST = 3.0          # hoechstens dreifache Texeldichte fuer kleine Objekte
# C2 3: Mindestbreite JEDER sichtbaren Insel (geschaetzte Pixel; die Schaetzung liegt ~25 % ueber der echten Dichte).
# MIN_PX wirkt je Objekt und greift bei verbundenen Netzen nicht (rug_tassel 2,4 m gross, Fransen 0,3-0,8 Texel breit).
MIN_ISLAND_PX = 3.0
PACK_FILL = 0.6          # angenommene Packdichte fuer die Schaetzung der Texeldichte
PACK_GROUPS = 4          # so viele Teil-Atlanten (siehe make_lightmap_uvs)
# R4: grosse Flaechen der Huelle (Waende, Decke, Boden) bekommen auf Wunsch mehr Texel je Meter (Faktor auf die Kante).
SHELL_NAMES = ('ceiling', 'floor', 'wall_front', 'wall_back', 'w_below', 'w_above', 'w_front', 'w_back')
SHELL_BOOST = 1.0


def _select_faces(objs, masks):
    """Im Bearbeitungsmodus genau die Flaechen mit masks[name] auswaehlen (Flaechenmodus)."""
    import bmesh
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    for o in objs:
        bm = bmesh.from_edit_mesh(o.data)
        bm.faces.ensure_lookup_table()
        for v in bm.verts:
            v.select = False
        for e in bm.edges:
            e.select = False
        mask = masks[o.name]
        for f in bm.faces:
            f.select = bool(mask[f.index])
        bm.select_flush_mode()
        bmesh.update_edit_mesh(o.data)


def unwrap_one_island(o):
    """Ein Netz ohne Naehte als eine zusammenhaengende Insel (winkeltreu, Flaechenverzerrung gemessen 0,95..1,3)."""
    import bmesh
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(o.data)
    for f in bm.faces:
        f.select = True
    bmesh.update_edit_mesh(o.data)
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.0)   # follow_active_quads verzerrte bis Faktor 20
    bpy.ops.object.mode_set(mode='OBJECT')


def stretch_thin_islands(o, hidden, px_per_unit):
    """Sichtbare Inseln schmaler als MIN_ISLAND_PX quer zur schmalsten Richtung strecken (nur in dieser Richtung, kostet
    kaum Atlasflaeche). Sonst blutet Rand bzw. Nachbarinsel hinein (schwarze Raender wie frueher bei den Vorhaengen)."""
    import bmesh
    from bpy_extras.bmesh_utils import bmesh_linked_uv_islands
    from mathutils.geometry import convex_hull_2d
    me = o.data
    me.uv_layers.active = me.uv_layers[UV_NAME]
    uv = me.uv_layers[UV_NAME]
    u = np.empty(len(me.loops) * 2)
    uv.data.foreach_get('uv', u)
    u = u.reshape(-1, 2)
    starts = np.empty(len(me.polygons), dtype=np.int32)
    counts = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get('loop_start', starts)
    me.polygons.foreach_get('loop_total', counts)
    stretched = 0
    bm = bmesh.new()
    bm.from_mesh(me)
    # bmesh_linked_uv_islands wie pack_islands; mesh_linked_uv_islands fasste auch Flaechen ohne gemeinsame Kante zusammen
    islands = [[f.index for f in isl] for isl in bmesh_linked_uv_islands(bm, bm.loops.layers.uv[UV_NAME])]
    bm.free()
    for isl in islands:
        if all(hidden[f] for f in isl):
            continue
        loops = np.concatenate([np.arange(starts[f], starts[f] + counts[f]) for f in isl])
        hit = False
        for _ in range(4):          # weitere Durchgaenge: Inseln, die auch in anderer Richtung schmal sind (Fransenenden, Haken)
            p = u[loops]
            hull = p[convex_hull_2d([tuple(q) for q in p])]
            width, normal = np.inf, None
            for e in np.roll(hull, -1, axis=0) - hull:      # schmalste Breite: eine Huellkante liegt an
                length = math.hypot(*e)
                if length > 1e-12:
                    n = np.array((-e[1], e[0])) / length
                    d = hull @ n
                    if d.max() - d.min() < width:
                        width, normal = d.max() - d.min(), n
            if normal is None or width * px_per_unit >= MIN_ISLAND_PX * 0.999:
                break
            k = min(MIN_ISLAND_PX / max(width * px_per_unit, 1e-3), 50.0)
            u[loops] = p + np.outer(((p - p.mean(0)) @ normal) * (k - 1), normal)
            hit = True
        stretched += hit
    uv.data.foreach_set('uv', u.ravel())
    return stretched


def make_lightmap_uvs(objs, size, ctx):
    from bake_light_moods import hidden_faces
    for o in objs:
        me = o.data
        if len(me.uv_layers) == 0:          # sonst wuerde die Lightmap zu TEXCOORD_0
            me.uv_layers.new(name='UVMap')
        uv = me.uv_layers.get(UV_NAME) or me.uv_layers.new(name=UV_NAME)
        me.uv_layers.active = uv
        me.uv_layers[0].active_render = True   # Farbtexturen im Browser haengen an der ersten UV-Ebene
    hidden = {o.name: hidden_faces(o, ctx) for o in objs}
    visible = {k: ~v for k, v in hidden.items()}

    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # Sichtbare und unsichtbare Flaechen getrennt abwickeln: getrennte Inseln, getrennt skalierbar.
    for masks in (visible, hidden):
        bpy.ops.object.mode_set(mode='EDIT')
        _select_faces(objs, masks)
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, area_weight=0.0,
                                 correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs:
        if o.name.startswith(CONTINUOUS_UV):
            assert not hidden[o.name].any(), f'{o.name}: CONTINUOUS_UV vertraegt keine verborgenen Flaechen'
            unwrap_one_island(o)

    # Weltflaeche je Objekt (nur sichtbare Flaechen), geschaetzte Texeldichte, Mindestgroesse kleiner Objekte.
    info, vis_total, hid_total = {}, 0.0, 0.0
    for o in objs:
        me, uv = o.data, o.data.uv_layers[UV_NAME]
        w_all, uv_all, w_vis, uv_vis = face_areas(o, uv, visible[o.name])
        info[o.name] = (w_vis, uv_vis, w_all - w_vis, uv_all - uv_vis)
        vis_total += w_vis
        hid_total += w_all - w_vis
    density = size * math.sqrt(PACK_FILL / max(vis_total, 1e-6))     # Pixel je Meter (Schaetzung)
    boosts = {}
    for o in objs:
        w_vis, uv_vis, w_hid, uv_hid = info[o.name]
        dims = sorted(o.dimensions)
        boosts[o.name] = min(max(MIN_PX / max(dims[1] * density, 1e-6), 1.0), MIN_BOOST)
        if o.name.split('.')[0] in SHELL_NAMES:
            boosts[o.name] *= SHELL_BOOST
        # Innerhalb des Objekts: sichtbare Inseln in Weltmass, unsichtbare auf HIDDEN_SCALE verkleinert.
        f_vis = math.sqrt(w_vis / uv_vis) if w_vis > 1e-8 and uv_vis > 1e-12 else 0.0
        f_hid = math.sqrt(w_hid / uv_hid) * HIDDEN_SCALE if w_hid > 1e-8 and uv_hid > 1e-12 else 0.0
        if not f_vis:
            f_vis = f_hid or 1.0
        uv = o.data.uv_layers[UV_NAME]
        uvs = np.empty(len(o.data.loops) * 2)
        uv.data.foreach_get('uv', uvs)
        uvs = uvs.reshape(-1, 2)
        starts = np.empty(len(o.data.polygons), dtype=np.int32)
        counts = np.empty(len(o.data.polygons), dtype=np.int32)
        o.data.polygons.foreach_get('loop_start', starts)
        o.data.polygons.foreach_get('loop_total', counts)
        loop_hidden = np.zeros(len(o.data.loops), dtype=bool)
        for st, ct, hdn in zip(starts, counts, hidden[o.name]):
            loop_hidden[st:st + ct] = hdn
        uvs[~loop_hidden] *= f_vis
        uvs[loop_hidden] *= (f_hid or f_vis * HIDDEN_SCALE)
        uv.data.foreach_set('uv', uvs.ravel())
    boosted = sum(b > 1.0 for b in boosts.values())

    # Packen in zwei Stufen. Ein gemeinsames pack_islands ueber alle rund 840 Objekte liefert mit den gefasten
    # Netzen (Aufgabe A) zu Punkten zusammengefallene Inseln (Blender 5.2, gesehen; Haelften einzeln gingen). Deshalb:
    # 1. Objekte in PACK_GROUPS Gruppen (gemischt) je in ein Einheitsquadrat packen, 2. die Gruppenquadrate selbst legen.
    for o in objs:                      # Boost (Mindestgroesse) in die Inseln einrechnen
        uv = o.data.uv_layers[UV_NAME]
        u = np.empty(len(o.data.loops) * 2)
        uv.data.foreach_get('uv', u)
        uv.data.foreach_set('uv', u * boosts[o.name])
    stretched = sum(stretch_thin_islands(o, hidden[o.name], density) for o in objs)
    print('BAKE: %d schmale Inseln auf %.1f px gestreckt' % (stretched, MIN_ISLAND_PX))
    uv_want = {o.name: face_areas(o, o.data.uv_layers[UV_NAME], visible[o.name])[3] for o in objs}   # mit Streckung
    # Befund C: groesste Objekte reihum auf die Gruppen verteilen (die verschweissten Seitenwaende landeten sonst beide in
    # einer Gruppe; deren Quadrat war nur zu 27 % gefuellt und alle Objekte verloren rund 15 % Texeldichte).
    by_size = sorted(objs, key=lambda o: -info[o.name][0] * boosts[o.name] ** 2)
    groups = [by_size[i::PACK_GROUPS] for i in range(PACK_GROUPS)]
    side, members = {}, {}
    for gi, grp in enumerate(groups):
        lo, hi = np.full(2, np.inf), np.full(2, -np.inf)
        for o in grp:
            u = np.empty(len(o.data.loops) * 2)
            o.data.uv_layers[UV_NAME].data.foreach_get('uv', u)
            if u.size:
                u = u.reshape(-1, 2)
                lo, hi = np.minimum(lo, u.min(0)), np.maximum(hi, u.max(0))
        ext = float((hi - lo).max())
        for o in grp:                   # in die erste Kachel schieben (CLOSEST_UDIM)
            uv = o.data.uv_layers[UV_NAME]
            u = np.empty(len(o.data.loops) * 2)
            uv.data.foreach_get('uv', u)
            uv.data.foreach_set('uv', ((u.reshape(-1, 2) - lo) / ext * 0.98 + 0.01).ravel())
        want = sum(uv_want[o.name] for o in grp) + 1e-6
        rect_px = size * math.sqrt(1.0 / PACK_GROUPS)
        bpy.ops.object.select_all(action='DESELECT')
        for o in grp:
            o.select_set(True)
        bpy.context.view_layer.objects.active = grp[0]
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='FRACTION',
                                margin=3.0 / rect_px, shape_method='CONCAVE')
        bpy.ops.object.mode_set(mode='OBJECT')
        got = sum(face_areas(o, o.data.uv_layers[UV_NAME], visible[o.name])[3] for o in grp)
        print('BAKE: Gruppe %d: %d Objekte, Fuellung sichtbar %.2f' % (gi, len(grp), got))
        if got < 1e-4:
            raise RuntimeError('Packen der Gruppe %d fehlgeschlagen (Inseln zusammengefallen)' % gi)
        side[gi] = math.sqrt(want / got)          # Seitenlaenge in Metern, damit die Texeldichte ueberall gleich ist
        members[gi] = grp
    gap = 4.0 / size

    def shelf(k):
        """Regalpacken bei k Atlas-Einheiten je Meter; liefert Positionen oder None, wenn es nicht passt."""
        x = y = row = 0.0
        pos = {}
        for name in sorted(side, key=lambda n: -side[n]):
            w = side[name] * k + gap
            if x + w > 1.0:
                x, y, row = 0.0, y + row, 0.0
            if y + w > 1.0:
                return None
            pos[name] = (x + gap / 2, y + gap / 2, side[name] * k)
            x += w
            row = max(row, w)
        return pos

    lo_k, hi_k = 0.0, 1.0 / max(side.values())
    for _ in range(40):
        mid = (lo_k + hi_k) / 2
        lo_k, hi_k = (mid, hi_k) if shelf(mid) else (lo_k, mid)
    pos = shelf(lo_k)
    for gi, grp in members.items():
        x, y, sz = pos[gi]
        for o in grp:
            uv = o.data.uv_layers[UV_NAME]
            u = np.empty(len(o.data.loops) * 2)
            uv.data.foreach_get('uv', u)
            uv.data.foreach_set('uv', (u.reshape(-1, 2) * sz + (x, y)).ravel())

    # Kontrolle: Texel je Objekt nach dem Packen.
    texels = []
    for o in objs:
        _, uv_all, _, uv_vis = face_areas(o, o.data.uv_layers[UV_NAME], visible[o.name])
        texels.append(uv_vis * size * size)
    texels = np.array(texels)
    # R4: Texel je sichtbarem Quadratmeter fuer die grossen Flaechen (Huelle) und im Mittel aller uebrigen Objekte.
    shell, rest = [0.0, 0.0], [0.0, 0.0]
    for o, t in zip(objs, texels):
        acc = shell if o.name.split('.')[0] in SHELL_NAMES else rest
        acc[0] += t
        acc[1] += info[o.name][0]
    shell_density = round(shell[0] / max(shell[1], 1e-6))
    rest_density = round(rest[0] / max(rest[1], 1e-6))
    stats = dict(visible_m2=round(vis_total, 1), hidden_m2=round(hid_total, 1), boosted_objects=int(boosted),
                 objects_below_16_texels=int((texels < 16).sum()), median_texels=round(float(np.median(texels)), 1),
                 visible_atlas_percent=round(float(texels.sum()) / size / size * 100, 1),
                 shell_texels_per_m2=shell_density, other_texels_per_m2=rest_density, shell_boost=SHELL_BOOST,
                 stretched_islands=int(stretched))
    print('BAKE: Atlas', stats)
    return stats


def face_areas(o, uv, vis_mask):
    """Weltflaeche und UV-Flaeche: gesamt und nur fuer Flaechen mit vis_mask."""
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    if n == 0:
        return 0.0, 0.0, 0.0, 0.0
    tri_loops = np.empty(n * 3, dtype=np.int32)
    me.loop_triangles.foreach_get('loops', tri_loops)
    tri_verts = np.empty(n * 3, dtype=np.int32)
    me.loop_triangles.foreach_get('vertices', tri_verts)
    tri_poly = np.empty(n, dtype=np.int32)
    me.loop_triangles.foreach_get('polygon_index', tri_poly)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    m = np.array(o.matrix_world)
    co = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    p = co[tri_verts].reshape(n, 3, 3)
    world = 0.5 * np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
    uvs = np.empty(len(me.loops) * 2)
    uv.data.foreach_get('uv', uvs)
    t = uvs.reshape(-1, 2)[tri_loops].reshape(n, 3, 2)
    a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
    uva = 0.5 * np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
    v = vis_mask[tri_poly]
    return float(world.sum()), float(uva.sum()), float(world[v].sum()), float(uva[v].sum())


def apply_scale(objs):
    """Objektskalierung ins Netz uebernehmen. Smart UV Project wickelt im Objektraum ab: Bei einer skalierten Box
    (z. B. Wandstueck 4,2 x 1,2 x 0,15 m als Einheitswuerfel) bekaeme jede Seite gleich viel Atlasflaeche; die grosse
    Innenseite waere dann in einer Richtung bis zu 8-mal groeber aufgeloest als in der anderen (gemessen: 93 gegen
    765 px/m) und zeigte Schmierstreifen."""
    from mathutils import Matrix
    for o in objs:
        sc = o.scale.copy()
        if max(abs(sc.x - 1), abs(sc.y - 1), abs(sc.z - 1)) < 1e-6:
            continue
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(Matrix.Diagonal((*sc, 1.0)))
        o.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()     # matrix_world neu berechnen (flatten_shell liest sie danach)


def build_proxy(objs):
    copies = []
    for o in objs:
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.scene.collection.objects.link(c)
        copies.append(c)
    for o in objs:
        o.hide_render = True                # nur das Hilfsobjekt wirft Schatten
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies:
        c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    proxy = bpy.context.view_layer.objects.active
    proxy.name = 'lightmap_bake_proxy'
    proxy.data.uv_layers.active = proxy.data.uv_layers[UV_NAME]
    return proxy


def use_gpu(scene):
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
        return [d.name for d in prefs.devices if d.use]
    except Exception as exc:                # noqa: BLE001
        print('BAKE: GPU nicht verfuegbar, CPU', exc)
        return ['CPU']


def denoise(image):
    """Entrauscht das gebackene Bild ueber den Compositor (OpenImageDenoise)."""
    size = image.size[0]
    sc = bpy.data.scenes.new('lightmap_denoise')
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    cam = bpy.data.objects.new('lightmap_denoise_cam', bpy.data.cameras.new('lightmap_denoise_cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    tree = bpy.data.node_groups.new('lightmap_denoise', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    src = tree.nodes.new('CompositorNodeImage')
    src.image = image
    den = tree.nodes.new('CompositorNodeDenoise')
    out = tree.nodes.new('NodeGroupOutput')
    tree.links.new(src.outputs['Image'], den.inputs['Image'])
    tree.links.new(den.outputs['Image'], out.inputs[0])
    sc.compositing_node_group = tree
    sc.render.use_compositing = True
    path = os.path.join(bpy.app.tempdir, 'lightmap_denoised.exr')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)
    result = bpy.data.images.load(path)
    px = np.empty(size * size * 4, dtype=np.float32)
    result.pixels.foreach_get(px)
    bpy.data.images.remove(result)
    bpy.data.scenes.remove(sc)
    return px.reshape(size, size, 4)[:, :, :3]


def write_png(path, rgb8):
    """Minimaler PNG-Schreiber (RGB, 8 Bit), Zeile 0 = oben."""
    h, w, _ = rgb8.shape
    raw = b''.join(b'\x00' + rgb8[y].tobytes() for y in range(h))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
    png += chunk(b'sRGB', b'\x00') + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def srgb_encode(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def movable_objects():
    out = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith(MOVABLE)]
    for o in out:                 # unsichtbar fuer alle Lichtstrahlen: kein Schatten, kein Streulicht
        if o.name.startswith(SHADOW_CASTERS):
            continue              # nicht gebacken (eigenes Licht im Browser), wirft aber Schatten
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    return out


def knee_encode(rgb, knee):
    """R4 Knie-Kodierung: y = x / (x + knee), Gegenstueck bakedDecode in web/src/baked-light.js (dort getestet).
    Vorher: x / scale mit scale = 99,5-%-Wert (nachts 7 wegen Lampen und Leuchtflaechen). Die Waende lagen damit in den
    untersten 6 bis 12 von 255 Codewerten; im Browser mal PI * 7 verstaerkt wurden daraus Stufen und JPEG-Bloecke.
    Mit knee = Median der beleuchteten Texel liegt der Median bei y = 0,5 (Codewert ~186), Helles laeuft weich aus."""
    return rgb / (rgb + knee)


def save_lightmap(here, mood, rgb, meta):
    """Knie-kodiert im sRGB-Verlauf, 8 Bit, JPEG. Zeile 0 der Datei = UV v=1 (Blender: unten zuerst)."""
    import json
    public = os.path.join(here, 'web', 'public')
    rgb = np.maximum(rgb, 0.0)
    lit = rgb[rgb.max(axis=2) > 1e-4]
    p99 = float(np.percentile(lit.max(axis=1), 99.5)) if lit.size else 1.0
    # Befund C (24.11.2026): Mit knee = Median lagen Sonnenflecken und Lampennaehe (20- bis 80-fach) in den obersten
    # Codewerten (1-2 % der Texel ab 245). Dort aendert ein Codewert den Wert um 30 % bis 8-fach; WebP-Rundung je Kanal
    # machte daraus rote Flecken (R am Anschlag, G/B nicht), sichtbar schon bei 4 % Abendanteil um 14:45. Jetzt reicht
    # das Knie so weit, dass der 99,9-%-Wert bei y = KNEE_HEADROOM / (KNEE_HEADROOM + 1) liegt (Codewert ~238).
    knee = float(max(np.median(lit.max(axis=1)), np.percentile(lit.max(axis=1), 99.9) / KNEE_HEADROOM, 1e-3)) if lit.size else 1.0
    enc = (srgb_encode(knee_encode(rgb, knee)) * 255.0 + 0.5).astype(np.uint8)[::-1]
    png = os.path.join(bpy.app.tempdir, 'lightmap_%s.png' % mood)
    write_png(png, np.ascontiguousarray(enc))
    # R4: WebP statt JPEG, wenn cwebp vorhanden ist (gleiche Qualitaet bei etwa halber Groesse; der Browser laedt den
    # Dateinamen aus der JSON, keine Web-Aenderung noetig). Sonst JPEG wie bisher.
    cwebp = shutil.which('cwebp') or ('/opt/homebrew/bin/cwebp' if os.path.exists('/opt/homebrew/bin/cwebp') else None)
    if cwebp:
        img_name, quality = '%s%s.webp' % (PREFIX, mood), WEBP_QUALITY
        subprocess.run([cwebp, '-quiet', '-q', str(quality), '-m', '6', '-sharp_yuv', '-metadata', 'none', png,
                        '-o', os.path.join(public, img_name)], check=True)
        stale = os.path.join(public, '%s%s.jpg' % (PREFIX, mood))
        if os.path.exists(stale):
            os.remove(stale)
    else:
        img_name, quality = '%s%s.jpg' % (PREFIX, mood), JPEG_QUALITY
        tmp = bpy.data.images.load(png)
        out = bpy.data.scenes.new('lightmap_jpeg')   # eigene Szene: neutrale Farbverwaltung, Werte bleiben gleich
        st = out.render.image_settings
        st.file_format, st.quality, st.color_management = 'JPEG', JPEG_QUALITY, 'OVERRIDE'
        st.view_settings.view_transform, st.view_settings.look = 'Standard', 'None'
        tmp.save_render(os.path.join(public, img_name), scene=out)
        bpy.data.images.remove(tmp)
        bpy.data.scenes.remove(out)
    # Mittleres Licht im Raum (fuer bewegliche Objekte im Browser): Median der beleuchteten Texel je Kanal.
    ambient = [round(float(np.median(lit[:, k])), 4) for k in range(3)] if lit.size else [0, 0, 0]
    # Groesster darstellbarer Wert: knee * 255 (letzter Codewert); Anteil darueber.
    clipped = float((rgb.max(axis=2) > knee * 254).mean() * 100)
    meta.update(mood=mood, image=img_name, quality=quality, encoding='knee', knee=round(knee, 5), scale=1.0,
                p99_5=round(p99, 3), clipped_percent=round(clipped, 4), ambient=ambient)
    with open(os.path.join(public, '%s%s.json' % (PREFIX, mood)), 'w') as f:
        json.dump(meta, f, indent=1)
    print('BAKE_OK', json.dumps(meta))


def bake_all(here, ctx):
    """Eine UV-Ebene, ein Hilfsobjekt, je Stimmung ein Bake (Himmel, Sonne, Lampen, Leuchtstaerken umgestellt)."""
    from bake_light_moods import add_lamps, apply_mood, flatten_shell, weld_side_walls
    size = _arg('--bake-size', 2048)
    samples = _arg('--bake-samples', 256)
    moods = tuple(_arg('--bake-moods', ','.join(MOODS_TO_BAKE)).split(','))
    scene = bpy.context.scene
    t0 = time.time()
    movable = movable_objects()
    objs = bake_targets()
    print('BAKE: %d Objekte, %d beweglich, Atlas %d px, %d Samples, Stimmungen %s' % (len(objs), len(movable), size, samples, moods))
    for o in objs:
        if o.name.startswith(SMOOTH):
            o.data.shade_smooth()
    apply_modifiers(objs)
    apply_scale(objs)
    flatten_shell(ctx)
    names = [o.name for o in objs]
    weld_side_walls(ctx)
    objs = [bpy.data.objects[n] for n in names if n in bpy.data.objects]   # verschweisste Wandteile sind weg
    atlas = make_lightmap_uvs(objs, size, ctx)
    t_uv = time.time()
    print('BAKE: UV fertig in %.1f s' % (t_uv - t0))

    image = bpy.data.images.new('lightmap_bake', size, size, alpha=False, float_buffer=True)
    image.colorspace_settings.name = 'Linear Rec.709'
    proxy = build_proxy(objs)
    added = []
    for m in {s.material for s in proxy.material_slots if s.material}:
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        m.node_tree.nodes.active = node
        added.append((m, node))
    lamps = add_lamps()
    scene.render.engine = 'CYCLES'
    devices = use_gpu(scene)
    old = scene.cycles.samples, scene.render.use_freestyle
    scene.cycles.samples = samples
    scene.render.use_freestyle = False
    bake = scene.render.bake
    bake.use_pass_direct = bake.use_pass_indirect = True
    bake.use_pass_color = False
    bake.margin, bake.margin_type, bake.use_clear, bake.target = 8, 'EXTEND', True, 'IMAGE_TEXTURES'
    results = {}
    for mood in moods:
        # Optionale Abweichungen nur fuers Backen (MOODS[m]['bake']); die Blender-Vorschau bleibt unveraendert.
        P = {**ctx['MOODS'][mood], **ctx['MOODS'][mood].get('bake', {})}
        apply_mood(P, lamps)
        t1 = time.time()
        bpy.ops.object.select_all(action='DESELECT')
        proxy.select_set(True)
        bpy.context.view_layer.objects.active = proxy
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=8, use_clear=True)
        t2 = time.time()
        rgb = denoise(image)
        t3 = time.time()
        print('BAKE: %s Cycles %.1f s, entrauscht %.1f s' % (mood, t2 - t1, t3 - t2))
        meta = dict(size=size, samples=samples, objects=len(objs), atlas=atlas, devices=devices,
                    exposure=P['exposure'], sun_dir=list(P['sun_dir']), sun_color=list(P['sun_color']),
                    movable=list(MOVABLE),
                    seconds=dict(uv_shared=round(t_uv - t0, 1), bake=round(t2 - t1, 1), denoise=round(t3 - t2, 1)))
        save_lightmap(here, mood, rgb, meta)
        results[mood] = meta

    # Aufraeumen: Hilfsobjekt, Bildknoten und Back-Lampen weg, Originale wieder sichtbar; Stimmung des Aufrufs zurueck.
    for m, node in added:
        m.node_tree.nodes.remove(node)
    bpy.data.objects.remove(proxy)
    for group in lamps.values():
        for lo in group:
            bpy.data.objects.remove(lo, do_unlink=True)
    for o in objs:
        o.hide_render = False
    # C2: Lichtstreifen und Wandleuchte sind tags 0; fuer die GLB aber Leuchtfarbe wie bar_glow/lamp_shade behalten (sonst
    # exportiert glTF kein emissive, und der Browser koennte sie abends nicht einschalten; die Staerke setzt glow-rules.js).
    apply_mood({**ctx['P'], 'strip_glow': ctx['P']['bar_glow'], 'sconce_glow': ctx['P']['shade_glow']}, {k: [] for k in lamps})
    scene.cycles.samples, scene.render.use_freestyle = old
    return results
