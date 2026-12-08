"""Detailed rear-wall composition, isolated from the rest of the room."""
import math
import random
import bpy


def add_back_wall(ctx):
    box, cyl, blob, group, mat = (ctx[k] for k in ('box', 'cyl', 'blob', 'group', 'mat'))
    M = ctx['M']
    rng = random.Random(102)
    # Remove only the previous rear-wall ornaments, including their children.
    roots = {'poster','small_art','tall_art','photo_card','gallery','wall_shelf',
             'shelf_book','shelf_pot','shelf_plant','vine_stem','vine_leaf'}
    remove = set()
    for obj in bpy.data.objects:
        if obj.name.split('.')[0] in roots:
            remove.add(obj)
            remove.update(obj.children_recursive)
    for obj in remove:
        bpy.data.objects.remove(obj, do_unlink=True)
    root = group('back_wall_details')
    # Rechteck (A7): Rueckwand breiter als 3,2 m -> Vertaefelung, Wandregal und Lichtleiste mitwachsen, Pflanzen nach
    # aussen. Bei Trapez ist extra 0 und alles bleibt exakt wie vorher.
    extra = ctx['BACK_HALF'] - 1.6
    palette = {
        'bw_walnut': (.22,.115,.061), 'bw_oak':(.45,.27,.135),
        'bw_plaster':(.43,.23,.16), 'bw_cork':(.36,.235,.13),
        'bw_paper':(.84,.77,.61), 'bw_ink':(.08,.105,.10),
        'bw_olive':(.24,.29,.16), 'bw_clay':(.56,.255,.14),
        'bw_blue':(.14,.23,.27), 'bw_mustard':(.62,.41,.15),
        'bw_burgundy':(.32,.12,.12), 'bw_cream':(.72,.62,.44),
    }
    for key, color in palette.items(): M[key] = mat(key,color)
    bpy.data.objects['wall_back'].data.materials[0] = M['bw_plaster']

    def front(name,x,z,w,h,material,y=2.735,parent=root):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x,y,z), rotation=(math.pi/2,0,0))
        obj=bpy.context.object;obj.name=name;obj.scale=(w,h,1)
        return ctx['finish'](obj,material,parent)

    def rail(name,x,z,w):
        box(name,(w,.26,.045),(x,2.65,z),M['bw_walnut'],root,bevel=.005)
        box('bw_shelf_lip',(w,.016,.018),(x,2.512,z-.007),M['bw_oak'],root)
        for dx in (-w*.36,w*.36):
            box('bw_bracket',(.018,.19,.016),(x+dx,2.665,z-.045),M['brass'],root)
            box('bw_bracket',(.018,.018,.14),(x+dx,2.75,z-.09),M['brass'],root)
            cyl('bw_screw',.006,.006,(x+dx,2.737,z-.135),M['black'],root,verts=10,rot=(math.pi/2,0,0))

    # Wainscot adds depth below the desk without covering its working surface.
    box('bw_panel_back',(3.18+2*extra,.028,.84),(0,2.785,.44),M['bw_walnut'],root)
    n_panels = 22 + 2 * round(extra / .145)
    for i in range(n_panels):
        box('bw_panel',(.134,.017,.77),(-1.52-(n_panels-22)/2*.145+i*.145,2.762,.435),M['bw_oak'],root,bevel=.003)
    box('bw_dado',(3.22+2*extra,.065,.04),(0,2.752,.87),M['bw_walnut'],root,bevel=.006)
    rail('bw_top_shelf',0,2.28,3.08+1.6*extra)

    # Real book covers, recessed page blocks and individual illustrated spine labels.
    covers=['bw_olive','bw_clay','bw_blue','bw_mustard','bw_burgundy','bw_cream']
    def book(x,z,width,height,index):
        g=group('bw_book',(x,2.63,z),parent=root)
        g.rotation_euler[1]=rng.uniform(-.045,.045)
        color=M[covers[index%len(covers)]]
        box('bw_pages',(width-.008,.136,height-.012),(0,0,height/2),M['bw_paper'],g)
        for dx in (-width/2,width/2):
            box('bw_cover',(.004,.16,height),(dx,0,height/2),color,g)
        box('bw_spine',(width,.012,height),(0,-.081,height/2),color,g)
        front('bw_book_label_'+str(index),0,height*.53,width*.84,height*.80,M['bw_paper'],y=-.088,parent=g)
    block_b = ctx.get('RUECKWAND')               # Block B: weniger Buecher, dazwischen Erinnerungsstuecke (back_wall_b.py)
    k = (3.08+1.6*extra)/2/1.94                   # Positionen fuer das 3,88-m-Regal des Rechteckraums, sonst gestaucht
    if block_b:
        x=-1.54*k
        for i in range(7):
            width=rng.uniform(.043,.067);height=rng.uniform(.17,.255)
            book(x,2.305,width,height,i);x+=width+.008
        for i in range(5):book((1.02+i*.067)*k,2.305,.052,rng.uniform(.16,.25),i+13)   # Platz fuer Bulle und Baer
    else:
        x=-1.37
        for i in range(13):
            width=rng.uniform(.043,.067);height=rng.uniform(.17,.255)
            book(x,2.305,width,height,i);x+=width+.008
        for i in range(7):book(.42+i*.067,2.305,.052,rng.uniform(.16,.25),i+13)
    for i in range(3):
        box('bw_flat_book',(.26,.17,.027),(-.23,2.63,2.324+i*.031),M[covers[i]],root,rot=(0,0,(i-1)*.08),bevel=.002)
        box('bw_flat_pages',(.245,.005,.019),(-.23,2.541,2.324+i*.031),M['bw_paper'],root)

    def pot(x,y,z,radius=.07):
        cyl('bw_plant_pot',radius*.8,.105,(x,y,z+.052),M['bw_clay'],root,r_top=radius,verts=24)
        cyl('bw_pot_rim',radius*1.04,.012,(x,y,z+.105),M['bw_clay'],root,verts=24)
        cyl('bw_soil',radius*.88,.003,(x,y,z+.108),M['bw_walnut'],root,verts=24)
        return z+.11

    def vine(x,y,z,length,phase):
        for i in range(int(length/.042)):
            px=x+.035*math.sin(i*.55+phase);pz=z-i*.042
            cyl('bw_vine',.0028,.055,(px,y,pz),M['leaf_dark'],root,verts=6)
            for side in (-1,1):
                leaf=blob('bw_leaf',(.038,.013,.024),(px+side*.027,y-.012,pz-.01),M['leaf'] if i%3 else M['leaf_dark'],root,rot=(.3,side*.6,0))
                sub=leaf.modifiers.new('leaf_soft','SUBSURF');sub.levels=1
    for x in (-1.43-.7*extra,1.34+.7*extra) if not block_b else ():   # Block B: neue Haengepflanzen (back_wall_b.py)
        z=pot(x,2.59,2.305,.085)
        for j in range(4):
            a=j*1.7
            blob('bw_plant_crown',(.065,.05,.045),(x+.035*math.cos(a),2.59+.025*math.sin(a),z+.035),M['leaf'],root)
        vine(x,2.48,2.40,.65,0)
        vine(x+.07,2.49,2.37,.37,1)
    # Little ceramic vase and dried stems on the shelf.
    blob('bw_vase',(.055,.045,.065),(.14,2.64,2.37),M['bw_cream'],root)
    cyl('bw_vase_neck',.021,.055,(.14,2.64,2.426),M['bw_cream'],root,verts=20)
    for i in range(3):
        cyl('bw_dried_stem',.002,.12,(.12+i*.016,2.64,2.49),M['bw_oak'],root,verts=5,rot=(0,(i-1)*.18,0))
        blob('bw_seed_head',(.009,.008,.026),(.108+i*.028,2.64,2.55),M['bw_mustard'],root)

    def framed(name,x,z,w,h):
        box('bw_frame_back',(w,.03,h),(x,2.752,z),M['bw_walnut'],root,bevel=.003)
        box('bw_mat',(w-.022,.004,h-.022),(x,2.734,z),M['bw_paper'],root)
        front('bw_art_'+name,x,z,w-.06,h-.06,M['bw_paper'],y=2.729)
        for dx in (-w/2,w/2):
            box('bw_frame_edge',(.012,.04,h+.012),(x+dx,2.738,z),M['bw_oak'],root,bevel=.002)
        for dz in (-h/2,h/2):
            box('bw_frame_edge',(w,.04,.012),(x,2.738,z+dz),M['bw_oak'],root,bevel=.002)
    framed('mountains',-.35,1.972,.49,.51)
    framed('botanical',.18,2.015,.30,.40)
    framed('record',.54,2.015,.30,.30)
    framed('moon',.54,1.785,.22,.13)

    # A layered corkboard: postcards, sketches, receipts, pins and tape.
    box('bw_board_frame',(.68,.045,.56),(-1.02,2.74,1.943),M['bw_walnut'],root,bevel=.004)
    box('bw_cork',(.642,.012,.522),(-1.02,2.71,1.943),M['bw_cork'],root)
    notes=[(-1.19,2.08,.19,.135,'postcard',-.09),(-.96,2.075,.17,.19,'sketch',.07),
           (-1.20,1.86,.17,.18,'notes',.04),(-.96,1.86,.20,.14,'polaroid',-.12),
           (-.77,1.99,.085,.22,'ticket',.04),(-1.07,1.73,.12,.065,'memo',-.04)]
    for i,(x,z,w,h,kind,angle) in enumerate(notes):
        card=group('bw_card',(x,2.696-i*.0008,z),parent=root);card.rotation_euler[1]=angle
        box('bw_paper_edge',(w,.002,h),(0,0,0),M['bw_paper'],card)
        front('bw_art_'+kind,0,0,w,h,M['bw_paper'],y=-.002,parent=card)
        cyl('bw_pin',.007,.009,(0,-.009,h/2-.012),M['bw_clay'] if i%2 else M['brass'],card,verts=12,rot=(math.pi/2,0,0))
        if i%2==0:box('bw_washi_tape',(.045,.002,.016),(-w*.2,-.004,h*.49),M['bw_cream'],card,rot=(0,.15,0))

    # Pegboard at right: hooks, hanging headphones, notes and a small supply shelf.
    box('bw_pegboard',(.61,.026,.66),(1.055,2.745,1.92),M['bw_oak'],root,bevel=.009)
    front('bw_art_pegboard',1.055,1.92,.59,.64,M['bw_oak'],y=2.73)
    rail('bw_supply_shelf',1.055,1.60,.61)
    for i in range(3) if not block_b else ():     # Block B: Stiftebecher, Schraubglas, Kaktus (back_wall_b.py)
        cyl('bw_jar',.026,.065,(.86+i*.072,2.62,1.655),M[covers[i]],root,verts=20)
        cyl('bw_jar_lid',.029,.008,(.86+i*.072,2.62,1.692),M['brass'],root,verts=20)
    if not block_b:                               # Block B: Platz fuer Medaille und Schluessel
        framed('small_note',1.02,1.985,.18,.20)
        # Offset this card to sit on the pegboard face, not inside it.
        for obj in list(root.children):
            if obj.name.startswith('bw_art_small_note'):obj.location.y=2.70
    # R4: mit Block B ohne den Kappenhaken (Kappe entfallen); Haken 1.25/2.14 traegt jetzt den Schluesselbund.
    for x,z in ((.86,2.14),(1.25,2.14)) if block_b else ((.86,2.14),(1.25,2.14),(1.25,1.83)):
        cyl('bw_hook',.007,.05,(x,2.70,z),M['brass'],root,verts=10,rot=(math.pi/2,0,0))
    if not block_b:                               # Block B: Over-Ear-Kopfhoerer aus props.py
        bpy.ops.mesh.primitive_torus_add(major_radius=.078,minor_radius=.009,major_segments=32,minor_segments=8,location=(1.23,2.665,1.99),rotation=(math.pi/2,0,0))
        ctx['finish'](bpy.context.object,M['bw_ink'],root).name='bw_headphone_band'
        for x in (1.153,1.307):box('bw_headphone_pad',(.031,.046,.066),(x,2.662,1.945),M['bw_ink'],root,bevel=.01)

    # A soft light under the upper shelf; actual illumination is driven by browser time.
    box('bw_light_channel',(2.82+1.6*extra,.025,.012),(0,2.57,2.253),M['brass'],root)
    # C2: eigenes Material (tags aus, Staerke je Stimmung beim Backen); Kopie, damit Farbe und Exportstaerke wie bar_glow bleiben.
    if 'strip_glow' not in M:
        M['strip_glow']=M['bar_glow'].copy();M['strip_glow'].name='strip_glow'
    box('bw_light_diffuser',(2.76+1.6*extra,.023,.005),(0,2.57,2.245),M['strip_glow'],root)
    if block_b:
        from back_wall_b import add_block_b
        add_block_b(ctx, root, k)
