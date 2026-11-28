"""Blaetter, Ranken und Blueten als wenige, gut geformte Dreiecke (Block B Nachbesserung, wiederverwendbar).

Eine Pflanze wird in einem Foliage-Sammler aufgebaut und am Ende als EIN Objekt mit mehreren Materialien angelegt
(wenige Objekte = wenige Inseln im Lightmap-Atlas). Blatt: gewoelbt (V entlang der Mittelrippe), mit Spitze, haengt
leicht durch; der Blattgrund bekommt das dunkle, die Spitze das helle Material (Farbverlauf in zwei Stufen).

    f = Foliage()
    f.vine(start, length, rng, ...)          # Ranke mit Blaettern
    f.rosette(center, rng, ...)              # Blattschopf ueber dem Topf
    f.flower(center, normal, radius, mat)    # flache Bluete (5 Bluetenblaetter)
    f.build('bw_ivy', [materialien], parent)
Spaeter auch fuer Fensterbank-, Leseecken- und grosse Pflanzen nutzbar (andere Blattmasse, Materialien).
"""
import math

import bpy
from mathutils import Matrix, Vector


class Foliage:
    def __init__(self):
        self.verts, self.faces, self.mats = [], [], []

    # ── Grundformen ──
    def leaf(self, base, direction, facing, length, width, mat_base, mat_tip, fold=0.35, droop=0.18, segs=5, tip_from=0.55):
        """Blatt mit Grund bei base, Spitze Richtung direction, Oberseite Richtung facing (Weltkoordinaten)."""
        d = Vector(direction).normalized()
        n = (Vector(facing) - d * Vector(facing).dot(d)).normalized()
        side = d.cross(n)
        pts_c, pts_l, pts_r = [], [], []
        for i in range(segs + 1):
            t = i / segs
            w = width * (math.sin(math.pi * min(t * 1.08, 1.0)) ** 0.85) * (1.0 - 0.25 * t)   # breit am Grund, spitz zulaufend
            c = Vector(base) + d * (t * length) - n * (droop * length * t * t)
            pts_c.append(c)
            edge = n * (fold * w * 0.5)
            pts_l.append(c - side * (w * 0.5) + edge)
            pts_r.append(c + side * (w * 0.5) + edge)
        idx = lambda p: (self.verts.append(tuple(p)), len(self.verts) - 1)[1]
        C = [idx(p) for p in pts_c]
        L = [C[0]] + [idx(p) for p in pts_l[1:-1]] + [C[-1]]
        R = [C[0]] + [idx(p) for p in pts_r[1:-1]] + [C[-1]]
        for i in range(segs):
            m = mat_tip if (i + 0.5) / segs > tip_from else mat_base
            for E, flip in ((L, False), (R, True)):
                for tri in ((C[i], E[i], E[i + 1]), (C[i], E[i + 1], C[i + 1])):
                    if len(set(tri)) == 3:
                        self.faces.append(tri[::-1] if flip else tri)
                        self.mats.append(m)

    def stem(self, points, radius, mat, sides=4):
        """Duenner Stiel entlang einer Punktfolge (vierkantig, wird weich schattiert)."""
        rings = []
        for k, p in enumerate(points):
            a = points[min(k + 1, len(points) - 1)] - points[max(k - 1, 0)]
            a = a.normalized() if a.length else Vector((0, 0, 1))
            u = a.cross(Vector((0, 1, 0)) if abs(a.y) < 0.9 else Vector((1, 0, 0))).normalized()
            v = a.cross(u)
            r = radius * (1.0 - 0.5 * k / max(1, len(points) - 1))
            ring = []
            for s in range(sides):
                ang = 2 * math.pi * s / sides
                self.verts.append(tuple(p + (u * math.cos(ang) + v * math.sin(ang)) * r))
                ring.append(len(self.verts) - 1)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for s in range(sides):
                self.faces.append((a[s], a[(s + 1) % sides], b[(s + 1) % sides], b[s]))
                self.mats.append(mat)

    def flower(self, center, normal, radius, mat, petals=5, mat_center=None):
        """Flache Bluete: Mittelpunkt und Bluetenblaetter als Dreiecksfaecher, leicht schalenfoermig."""
        n = Vector(normal).normalized()
        u = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized()
        v = n.cross(u)
        c = len(self.verts)
        self.verts.append(tuple(Vector(center)))
        ring = []
        for k in range(petals * 2):
            ang = math.pi * k / petals
            r = radius if k % 2 == 0 else radius * 0.45
            self.verts.append(tuple(Vector(center) + (u * math.cos(ang) + v * math.sin(ang)) * r + n * (0.3 * r if k % 2 == 0 else 0)))
            ring.append(len(self.verts) - 1)
        for k in range(len(ring)):
            self.faces.append((c, ring[k], ring[(k + 1) % len(ring)]))
            self.mats.append(mat)

    # ── Zusammengesetzte Formen ──
    def vine(self, start, length, rng, mats, out=Vector((0, -1, 0)), step=0.04, leaf_len=(0.06, 0.035), stem_mat=0,
             facing=Vector((0, -1, 0.25)), dark_share=0.55):
        """Haengende Ranke: erst ueber die Kante nach vorn, dann frei fallend mit leichtem Pendeln; Blaetter wechselseitig,
        zur Spitze hin kleiner. mats = (dunkel, mittel, hell) als Materialindizes."""
        p = Vector(start)
        pts = [p.copy()]
        n = max(3, int(length / step))
        phase, sway = rng.uniform(0, 6.3), rng.uniform(0.01, 0.025)
        for k in range(1, n + 1):
            t = k / n
            fwd = out * (0.03 * math.exp(-k * 0.9))                      # erst etwas nach vorn ueber die Kante
            drift = Vector((math.sin(k * 0.55 + phase) * sway, 0, 0))
            pts.append(pts[-1] + fwd + drift * 0.5 + Vector((0, 0, -step * (0.5 if k == 1 else 1.0))))
        self.stem(pts, 0.0028, stem_mat)
        dark, mid, light = mats
        for k in range(1, len(pts)):
            t = k / (len(pts) - 1)
            if rng.random() < 0.08:                                     # nicht jeder Knoten traegt ein Blatt
                continue
            if t < 0.5 and rng.random() < 0.35:                         # oben dichter: zweites, kleineres Blatt
                self.leaf(pts[k], Vector((-(1 if k % 2 else -1) * .7, -.5, .1)), facing, leaf_len[0] * .7, leaf_len[0] * .42,
                          mats[0], mats[1], fold=.35, droop=.2)
            side = 1 if k % 2 else -1
            size = leaf_len[0] + (leaf_len[1] - leaf_len[0]) * min(1.0, t * 1.5)   # oberes Drittel gross
            size *= rng.uniform(0.8, 1.15)
            d = Vector((side * rng.uniform(0.6, 1.0), -rng.uniform(0.2, 0.5), -rng.uniform(0.2, 0.9)))
            base_mat, tip_mat = (dark, mid) if rng.random() < dark_share else (mid, light)
            self.leaf(pts[k], d, facing + Vector((rng.uniform(-.3, .3), 0, rng.uniform(-.1, .3))), size, size * rng.uniform(0.55, 0.7),
                      base_mat, tip_mat, fold=rng.uniform(0.25, 0.45), droop=rng.uniform(0.1, 0.3))
        return pts[-1]

    def rosette(self, center, rng, mats, count=11, length=(0.07, 0.11), spread=0.7, dark_every=3):
        """Blattschopf: Blaetter aus der Topfmitte schraeg nach oben und aussen, unterschiedlich gross."""
        dark, mid, light = mats
        for i in range(count):
            a = i * 2.39996 + rng.uniform(-.2, .2)                      # goldener Winkel: natuerlich verteilt
            up = rng.uniform(0.25, 1.0)
            d = Vector((math.cos(a) * spread, math.sin(a) * spread, up))
            L = rng.uniform(*length)
            base_mat, tip_mat = (mid, light) if i % dark_every else (dark, mid)
            face = Vector((0, 0, 1)) + Vector((math.cos(a), math.sin(a), 0)) * 0.4
            self.leaf(Vector(center) + Vector((math.cos(a), math.sin(a), 0)) * 0.012, d, face, L, L * rng.uniform(0.5, 0.65),
                      base_mat, tip_mat, fold=rng.uniform(0.3, 0.5), droop=rng.uniform(0.15, 0.35))

    # ── Objekt anlegen ──
    def build(self, name, materials, parent=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for m in materials:
            obj.data.materials.append(m)
        for poly, m in zip(obj.data.polygons, self.mats):
            poly.material_index = m
        obj.data.shade_smooth()
        if parent is not None:
            obj.parent = parent
            obj.matrix_parent_inverse = parent.matrix_world.inverted()
        return obj
