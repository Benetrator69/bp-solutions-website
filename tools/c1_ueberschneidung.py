"""C1: Ueberschneidungen zwischen Teilen messen (groesste Eindringtiefe in mm je Paar).

Aufruf (zuerst ungebacken bauen und die .blend in einen Scratch-Ordner schreiben, room_web.blend bleibt so unberuehrt):

    B=/Applications/Blender.app/Contents/MacOS/Blender
    $B -b -P build_room.py -- /tmp/pw.png 16 day --web --formen --rechteck --rueckwand --huelle --tisch --seiten --blend-out=/tmp/c1.blend
    $B -b /tmp/c1.blend -P tools/c1_ueberschneidung.py -- paare.json
    $B -b /tmp/c1.blend -P tools/c1_ueberschneidung.py -- interactive_cv_book shelf_body   # ein Paar direkt

paare.json: Liste von Paaren aus Namensanfaengen, z. B. [["interactive_football", "desk"], ["plant_monstera", "floor"]].
Ein Anfang trifft alle Mesh-Objekte, deren Name damit beginnt (z. B. "drawer_front" auch "drawer_front.001").

Messung (ausgewertete Meshes, Weltkoordinaten): BVH-Overlap sucht sich schneidende Dreiecke. Auf deren Flaechen und an
allen Ecken werden Punkte gesetzt (Abstand <= 2 mm); liegt ein Punkt von A in einem geschlossenen Teilstueck von B (oder
umgekehrt), zaehlt sein Abstand zur Oberflaeche dieses Teilstuecks. Offene Flaechen (Blatt, Ebene) koennen nichts
enthalten, schneiden aber in geschlossene Teile ein. Ausgabe: A, B, Tiefe in mm, "ok" bei <= 1 mm, sonst der tiefste Punkt.
Exit-Code 1, wenn ein Paar ueber 1 mm liegt oder ein Name nichts trifft.
"""
import json
import math
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

LIMIT_MM = 1.0
STEP = 0.002


def meshes(prefix, dg):
    """Dreiecke (Weltkoordinaten) aller Mesh-Objekte mit diesem Namensanfang."""
    verts, tris = [], []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith(prefix):
            continue
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        off = len(verts)
        verts += [o.matrix_world @ v.co for v in me.vertices]
        tris += [tuple(off + i for i in t.vertices) for t in me.loop_triangles]
        o.evaluated_get(dg).to_mesh_clear()
    return verts, tris


def closed_parts(verts, tris):
    """Zusammenhaengende Teilstuecke, die geschlossen sind (jede Kante an genau zwei Dreiecken), je als BVH."""
    parent = list(range(len(verts)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for a, b, c in tris:
        parent[find(b)] = find(a)
        parent[find(c)] = find(a)
    groups = {}
    for t in tris:
        groups.setdefault(find(t[0]), []).append(t)
    parts = []
    for ts in groups.values():
        edges = {}
        for a, b, c in ts:
            for e in ((a, b), (b, c), (c, a)):
                k = (min(e), max(e))
                edges[k] = edges.get(k, 0) + 1
        if all(n == 2 for n in edges.values()):
            parts.append(BVHTree.FromPolygons(verts, ts))
    return parts


RAYS = (Vector((0.31, 0.52, 0.80)).normalized(), Vector((-0.67, 0.21, -0.71)).normalized(), Vector((0.45, -0.88, 0.15)).normalized())


def crossings(bvh, p, d):
    n, o = 0, p
    while n < 1000:
        loc, _, _, _ = bvh.ray_cast(o, d)
        if loc is None:
            return n
        n += 1
        o = loc + d * 1e-6
    return n


def depth_in(p, parts):
    """(Tiefe, p) von Punkt p in einem der geschlossenen Teilstuecke (Strahlparitaet, Mehrheit aus 3 Richtungen)."""
    best = 0.0
    for bvh in parts:
        loc, _, _, dist = bvh.find_nearest(p)
        if loc is None or dist < 1e-6 or dist <= best:
            continue
        if sum(crossings(bvh, p, d) % 2 for d in RAYS) >= 2:
            best = dist
    return best, tuple(round(c, 3) for c in p)


def samples(verts, tri):
    a, b, c = (verts[i] for i in tri)
    n = min(60, max(1, math.ceil(max((a - b).length, (b - c).length, (c - a).length) / STEP)))
    for i in range(n + 1):
        for j in range(n + 1 - i):
            u, v = i / n, j / n
            yield a + (b - a) * u + (c - a) * v


def penetration(A, B):
    (va, ta), (vb, tb) = A, B
    if not ta or not tb:
        return 0.0, None
    ba, bb = BVHTree.FromPolygons(va, ta), BVHTree.FromPolygons(vb, tb)
    hits = ba.overlap(bb)
    pa, pb = closed_parts(va, ta), closed_parts(vb, tb)
    best = max([depth_in(v, pb) for v in va] + [depth_in(v, pa) for v in vb] + [(0.0, None)], key=lambda r: r[0])
    for ia in {h[0] for h in hits}:
        best = max([best] + [depth_in(p, pb) for p in samples(va, ta[ia])], key=lambda r: r[0])
    for ib in {h[1] for h in hits}:
        best = max([best] + [depth_in(p, pa) for p in samples(vb, tb[ib])], key=lambda r: r[0])
    return best[0] * 1000, best[1]


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) == 1 and args[0].endswith('.json'):
        with open(args[0]) as fh:
            pairs = json.load(fh)
    elif len(args) >= 2 and len(args) % 2 == 0:
        pairs = [args[i:i + 2] for i in range(0, len(args), 2)]
    else:
        print('Aufruf: blender -b <datei.blend> -P tools/c1_ueberschneidung.py -- paare.json | a b [a b ...]')
        sys.exit(2)
    dg = bpy.context.evaluated_depsgraph_get()
    failed = False
    for a, b in pairs:
        A, B = meshes(a, dg), meshes(b, dg)
        if not A[1] or not B[1]:
            print('UEBERSCHNEIDUNG %-28s %-28s FEHLT (%s)' % (a, b, a if not A[1] else b))
            failed = True
            continue
        mm, where = penetration(A, B)
        ok = mm <= LIMIT_MM
        failed |= not ok
        print('UEBERSCHNEIDUNG %-28s %-28s %8.2f mm  %s' % (a, b, mm, 'ok' if ok else 'ZU TIEF bei %s (Blender-Welt)' % (where,)))
    sys.exit(1 if failed else 0)


main()
