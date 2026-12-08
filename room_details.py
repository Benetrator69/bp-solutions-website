"""Additional furnishings shared by the Blender preview and browser export."""
import math
import random
import bpy


def rail_ends(ctx, wall, inside, xc, half, z):
    """C1 3: runder Endknauf (4 cm) an jedem Stangenende und zwei Wandhalter (Platte + Arm), beide Seiten gleich."""
    import bmesh
    from mathutils import Matrix
    M, wt, ry = ctx['M'], ctx['WALL_T'] / 2, inside * .12
    along_y = Matrix.Rotation(math.pi / 2, 4, 'X')
    def part(name, build):
        bm = bmesh.new()
        build(bm)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        me.shade_smooth()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        ctx['finish'](o, M['brass'], wall)
    for e in (-1, 1):
        part('curtain_finial', lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.02, calc_uvs=True,
             matrix=Matrix.Translation((xc + e * (half + .017), ry, z))))
    for e in (-1, 1):
        def bracket(bm, x=xc + e * .62):   # neben der Vorhangbahn, sichtbar; Abstand zu den Birnen >= 3 cm
            # Platte liegt an der Wand, der Arm endet 5 mm in der Stange
            bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=.018, radius2=.018, depth=.006, calc_uvs=True,
                                  matrix=Matrix.Translation((x, inside * (wt + .003), z)) @ along_y)
            bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=.006, radius2=.006, depth=.035, calc_uvs=True,
                                  matrix=Matrix.Translation((x, inside * (wt + .0175), z)) @ along_y)
        part('curtain_bracket', bracket)


def add_details(ctx):
    box, cyl, blob, group, mat = (ctx[k] for k in ('box', 'cyl', 'blob', 'group', 'mat'))
    M = ctx['M']
    rng = random.Random(41)
    M['fabric'] = mat('fabric', (.35, .16, .12))
    M['linen'] = mat('linen', (.65, .49, .32))
    M['rug'] = mat('rug', (.27, .32, .30))
    M['brass'] = mat('brass', (.52, .32, .10), .35, metallic=.65)
    M['coffee'] = mat('coffee', (.032, .014, .008), .22)
    M['clock_face'] = mat('clock_face', (.008, .014, .012))
    M['lamp_shade'] = mat('lamp_shade', (.8, .58, .25), emit=(1, .56, .19), strength=.45)

    # Clock: physical frame, with a correctly oriented plane for the live display.
    desk = ctx['desk_group']
    # Desk local coordinates use the existing back-wall pivot.
    # R4: halb so breit und hoch wie vorher und mittig zwischen den Monitorfuessen (vorher vorne rechts, zu dominant).
    # Monitore stehen in Tisch-Koordinaten bei y = -0,27 (Fuesse 16 cm tief); die Uhr steht knapp davor.
    # Seitenverhaeltnis der Anzeige bleibt 3:1 (clock.js zeichnet 768 x 256).
    clock = group('digital_clock', (.0, -.30, .74), parent=desk)
    box('clock_body', (.145, .05, .06), (0, 0, .034), M['wood_dark'], clock, bevel=.006)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -.0255, .034), rotation=(math.pi / 2, 0, 0))
    face = bpy.context.object
    face.name = 'clock_display'
    face.scale = (.1265, .0425, 1)
    ctx['finish'](face, M['clock_face'], clock)
    for x in (-.05, .05):
        box('clock_foot', (.018, .028, .008), (x, 0, .004), M['black'], clock)

    # Desk: individual keycaps, coffee, paper edges and handwritten-looking lines.
    for row in range(4):
        for col in range(13):
            box('keycap', (.025, .021, .006), (-.285 + col * .031, -.51 + row * .028, .761), M['cream'] if col % 4 else M['wood'], desk, bevel=.002)
    cyl('coffee_surface', .036, .002, (.50, -.42, .838), M['coffee'], desk, verts=24)
    for i in range(7):
        box('notebook_line', (.10 - .008 * (i % 3), .0018, .001), (-.52, -.65 + i * .018, .754), M['wood_dark'], desk)
    for i in range(3):
        box('loose_paper', (.19, .14, .001), (-.68, -.49, .745 + i*.002), M['paper'], desk, rot=(0,0,-.14+i*.08))
    # R4: die vier Haftnotizen vor den Bildschirmen sind entfallen (Wunsch des Nutzers).

    # A woven rug with inset border and tassels, in the walking area.
    box('woven_rug', (2.5, 1.75, .012), (0, .60, .012), M['rug'], bevel=.01)
    for x in (-1.15,1.15):
        box('rug_border', (.025,1.55,.003), (x,.60,.02), M['linen'])
    for y in (-.15,1.35):
        box('rug_border', (2.3,.025,.003), (0,y,.02), M['linen'])
    for i in range(42):
        for y in (-.315,1.515):
            box('rug_tassel', (.008,.07,.003), (-1.19+i*.058,y,.014), M['linen'])
    for i in range(9):
        box('rug_pattern', (.12,.12,.002), (-.92+i*.23,.60,.021), M['linen'],rot=(0,0,math.pi/4))

    # Curtains follow the original slanted walls and leave the glass open.
    for wall, inside in ((ctx['wall_l'],ctx['in_l']),(ctx['wall_r'],ctx['in_r'])):
        x0,x1,z0,z1 = ctx['WIN']
        cyl('curtain_rail', .015, x1-x0+.35, ((x0+x1)/2,inside*.12,z1+.16), M['brass'], wall, verts=12,rot=(0,math.pi/2,0))
        rail_ends(ctx, wall, inside, (x0+x1)/2, (x1-x0+.35)/2, z1+.16)
        for edge in (x0-.055,x1+.055):
            for i in range(7):
                x = edge+(i-3)*.026
                # Fluted geometry reads as folds from every angle.
                cyl('curtain_fold', .031,1.41,(x,inside*(.10+.025*math.sin(i)),1.48),M['linen'],wall,verts=10)
            box('curtain_tie',(.22,.065,.035),(edge,inside*.12,1.15),M['brass'],wall)

    # Populate the existing bookcase, giving each book a spine and gilt bands.
    wall, inside = ctx['wall_l'],ctx['in_l']
    fy = inside*(ctx['WALL_T']/2+ctx['SH_D']+.018)
    x0,cw = ctx['x0'],ctx['cw']
    colors=['c_blue','wood_dark','c_magenta','c_green','linen','terracotta','charcoal']
    for c in range(5):
        for r in range(2):
            if (c+r)%2 == 0:
                continue
            for k in range(5):
                x=x0+.02+cw*c+.055+k*.055
                height=rng.uniform(.19,.29)
                z=.055+r*.35+height/2
                box('book_spine',(.044,.045,height),(x,fy,z),M[rng.choice(colors)],wall,rot=(0,rng.uniform(-.06,.06),0),bevel=.002)
                for dz in (-height*.35,height*.35):
                    box('spine_band',(.034,.002,.006),(x,fy+inside*.025,z+dz),M['brass'],wall)
    # Extra books and a small reading lamp on the right side table.
    wall,inside=ctx['wall_r'],ctx['in_r']
    for i in range(5):
        book=group('stacked_book',(ctx['rx0']+.55,ctx['ry'],.76+i*.033),rot_z=(i%3-1)*.12,parent=wall)
        box('book_pages',(.28,.18,.026),(0,0,0),M['paper'],book)
        for z in (-.015,.015):
            box('book_cover',(.29,.19,.004),(0,0,z),M[colors[i]],book)
    lamp=group('reading_lamp',(ctx['rx0']+.91,ctx['ry'],.745),parent=wall)
    cyl('lamp_base',.11,.025,(0,0,.015),M['brass'],lamp,verts=32)
    cyl('lamp_stem',.014,.35,(0,0,.19),M['brass'],lamp,verts=12)
    cyl('lamp_shade',.17,.18,(0,0,.43),M['lamp_shade'],lamp,r_top=.075,verts=32)
    bulb=blob('reading_bulb',(.035,)*3,(0,0,.34),M['fairy'],lamp)

    # Cushioned reading bench against the near right wall.
    # Rechteck (A7): Bank gerade an der rechten Wand, vor dem Beistelltisch; sonst schraeg wie bisher.
    if ctx.get('RECHTECK'):
        bench=group('reading_bench',(ctx['BACK_HALF']-ctx['WALL_T']/2-.34,-.16,0),rot_z=0.0)
    else:
        bench=group('reading_bench',(2.35,-.05,0),rot_z=-.4)
    box('bench_frame',(.64,1.25,.12),(0,0,.30),M['wood_dark'],bench,bevel=.02)
    box('bench_cushion',(.64,1.23,.14),(0,0,.41),M['fabric'],bench,bevel=.07)
    for x in (-.24,.24):
        for y in (-.49,.49):
            box('bench_leg',(.055,.055,.27),(x,y,.135),M['wood_dark'],bench)
    pillow=blob('linen_pillow',(.22,.28,.13),(0,.36,.56),M['linen'],bench,rot=(.12,.1,.18))
    pillow.modifiers.new('soft','SUBSURF').levels=2
    for i in range(15):
        box('blanket_fold',(.38,.043,.023),(-.06,-.20+i*.025,.50+.008*math.sin(i)),M['rug'],bench,bevel=.012)

    from back_wall import add_back_wall
    add_back_wall(ctx)
