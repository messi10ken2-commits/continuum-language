"""Rebuild with Blender 4.3: blender -b --factory-startup --python-exit-code 1 -P scripts/build-tokyo-blender.py
Original metre-scale meshes. Append -- --save-blend to keep a visual inspection scene.
The compact bake uses signed coordinates, one palette index per triangle, and no external textures.
"""
import bpy, bmesh, struct, base64, json, sys, math
from pathlib import Path
from math import pi, sin, cos

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
models = {}
materials = {}

def solid(rings, color):
    """Closed loft. Assemble the full Blender mesh before recalculating normals."""
    vertices, faces, colours = models.setdefault(model, ([], [], []))
    n = len(rings[0])
    start = len(vertices)
    for ring in rings:
        assert len(ring) == n
        vertices.extend((x, -z, y) for x, y, z in ring)
    def face(indices):
        faces.append(tuple(start+i for i in indices))
        colours.append(color)
    face(range(n))
    for row in range(len(rings)-1):
        i = row*n
        for a in range(n):
            b = (a+1)%n
            face([i+a, i+b, i+n+b, i+n+a])
    face(range(len(rings)*n-n, len(rings)*n))

def box(x,y,z,w,h,d,c,angle=0,roll=0):
    def point(dx,dy,dz):
        u, v = dx*cos(roll)-dy*sin(roll), dx*sin(roll)+dy*cos(roll)
        return (x+u*cos(angle)+dz*sin(angle),y+v,z+dz*cos(angle)-u*sin(angle))
    solid([[point(a*w/2,b*h/2,k*d/2) for a,k in [(-1,-1),(1,-1),(1,1),(-1,1)]] for b in [-1,1]], c)

def profile(px, bottom, top, c):
    solid([[(x,y,z) for x,z in px] for y in [bottom,top]], c)

def rail(p,q,width,height,color):
    x,y,z=p
    X,Y,Z=q
    assert abs(Y-y) < .0001
    box((x+X)/2,y,(z+Z)/2,width,height,math.hypot(X-x,Z-z),color,math.atan2(X-x,Z-z))

def cylinder(rings,c,n=20,axis='x'):
    def point(t,r,a):
        return (t,cos(a)*r,sin(a)*r) if axis=='x' else (cos(a)*r,t,sin(a)*r)
    solid([[point(t,r,a*2*pi/n) for a in range(n)] for t,r in rings],c)

# Compact Japanese hatchback: bonnet, shoulders, curved glazing and offset headlamps.
def car():
    global model
    dark=0x202932
    model='hatch.paint'
    # Loft across the length; seven longitudinal creases keep the waist pronounced.
    rings=[]
    for z,w,low,high in [(-2.06,.60,.305,.63),(-1.96,.746,.225,.738),(-1.64,.816,.194,.839),
                         (-1.26,.831,.192,.91),(-.94,.825,.19,.953),(.05,.831,.19,.97),
                         (1.34,.835,.198,1.016),(1.87,.815,.219,1.04),(2.043,.718,.315,.968)]:
        side=[(.79*w,low),(w*.965,low+.064),(w,high-.134),(w*.972,high-.051),(w*.83,high-.008),(.45*w,high+.015)]
        rings.append([(x,y,z) for x,y in side]+[(-x,y,z) for x,y in reversed(side)])
    solid(rings,0xffffff)
    # Rolled roof and overhanging spoiler.
    solid([[(-w*.94,y,z),(-w,y+.023,z),(-w*.8,y+.062,z),(0,y+.077,z),(w*.8,y+.062,z),(w,y+.023,z),(w*.94,y,z)]
           for z,w,y in [(-.46,.604,1.365),(-.19,.654,1.426),(.46,.668,1.452),(1.15,.654,1.434),(1.5,.605,1.387),(1.76,.587,1.337)]],0xf5f7fa)
    for side in [-1,1]:
        solid([[(side*x,y,z) for x,z in [(.764,-.72),(.848,-.744),(.884,-.684),(.88,-.592),(.78,-.592)]]
               for y in [1.008,1.079]],0xffffff)
        box(side*.813,.263,.0,.062,.078,1.885,0xe4e6ed)
    model='hatch.glass'
    solid([[(-w,lo,z),(-w+.018,lo+.052,z),(-roof,hi,z),(-roof*.65,hi+.043,z),
            (roof*.65,hi+.043,z),(roof,hi,z),(w-.018,lo+.052,z),(w,lo,z)]
           for z,w,lo,roof,hi in [(-1.024,.748,.926,.632,.994),(-.432,.766,.928,.587,1.357),
                                  (-.19,.771,.934,.628,1.425),(.43,.777,.937,.641,1.448),
                                  (1.17,.77,.974,.627,1.425),(1.515,.751,.986,.581,1.378),
                                  (1.927,.703,.989,.609,1.07)]],0x375663)
    for s in [-1,1]:
        box(s*.829,1.046,-.589,.084,.057,.014,0x8eb1c1)
    model='hatch.frame'
    box(0,.218,0,1.5,.105,3.62,0x20262a)
    # Lower splitter, recessed cooling intake, grille slats, bumper and plates.
    box(0,.337,-2.046,1.27,.073,.088,dark)
    box(0,.46,-2.069,.872,.156,.029,0x131c23)
    for y in [.408,.459,.51]: box(0,y,-2.087,.829,.012,.006,0x566471)
    box(0,.64,-2.061,.74,.049,.036,0x1d282e)
    box(0,.635,-2.083,.196,.015,.01,0xb4ccca)
    box(0,.342,2.041,1.281,.12,.059,dark)
    box(0,.741,2.048,.431,.208,.044,dark)
    box(0,.746,2.075,.397,.173,.019,0xe5ecdd)
    box(0,.897,2.055,.435,.031,.014,0x8a9d99)
    box(0,1.333,1.758,1.124,.036,.061,dark)
    for i in range(4):
        box((i-1.5)*.07,.725,2.087,.044,.061,.005,0x4b5b51)
    for s in [-1,1]:
        # Glazing surrounds, A/B/C pillars, door shut lines and handles.
        for z,base,top,lean,w in [(-.981,.936,1.418,.641,.045),(.245,.962,1.477,.018,.089),(1.805,1.0,1.426,-.457,.092)]:
            solid([[(s*x,y,z0+delta) for x,delta in [(x0-.031,-w/2),(x0+.014,-w/2),(x0+.014,w/2),(x0-.031,w/2)]]
                   for y,z0,x0 in [(base,z,.762),(top,z+lean,.64)]],0x202932)
        box(s*.792,.947,.274,.029,.025,2.61,dark)
        for z in [.23,1.159]:
            box(s*.833,.833,z-.135,.021,.034,.16,0xb6bcc0)
        box(s*.83,.598,.23,.012,.578,.011,0x34434a)
        box(s*.782,1.001,-.683,.117,.052,.095,dark)
        for z in [-1.30,1.30]:
            # Eight segments of the wheel-arch trim sit slightly behind the tyre face.
            for i in range(10):
                a,b = pi*i/10, pi*(i+1)/10
                solid([[(s*x,.318+r*sin(t),z+r*cos(t)) for x,r in [(.804,.32),(.851,.32),(.851,.36),(.804,.36)]] for t in [a,b]],0x242b31)
        box(s*.549,.451,-2.057,.164,.121,.032,0x19262b)
        box(s*.673,.641,-2.008,.201,.089,.03,0x2a343e,-s*.607)
        box(s*.496,.618,-2.063,.283,.095,.031,0x2a343e,0,s*.075)
        # Parked wipers and the rubber valance at the foot of the windscreen.
        box(s*.291,1.006,-1.011,.522,.018,.024,0x1f282e,0,s*.018)
        box(s*.545,.86,2.045,.377,.149,.032,0x5e262e)
    model='hatch.lamps'
    for s in [-1,1]:
        box(s*.492,.621,-2.079,.288,.061,.018,0xfff3d4,0,s*.075)
        box(s*.68,.645,-2.021,.176,.054,.020,0xd5edff,-s*.607)
        box(s*.755,.655,-1.942,.022,.044,.059,0xffc787)
        box(s*.54,.869,2.067,.361,.071,.023,0xff423a)
        box(s*.693,.814,2.063,.052,.048,.032,0xff8546)
        box(s*.605,.349,2.078,.103,.032,.012,0xd4212e)
    box(0,1.349,1.79,.555,.022,.013,0xff3e37)
    model='hatch.wheel'
    cylinder([(-.094,.27),(-.073,.318),(.059,.318),(.086,.293),(.092,.224)],0x22262c,24)
    cylinder([(.09,.208),(.101,.207)],0x95a4af,20)
    cylinder([(.102,.175),(.103,.175)],0x353e47,20)
    cylinder([(.103,.068),(.106,.055)],0xbbc8cd,12)
    for i in range(7):
        t=i*2*pi/7
        solid([[(x,r*cos(t+a),r*sin(t+a)) for x,a in [(.102,-v),(.106,-v),(.106,v),(.102,v)]] for r,v in [(.039,.28),(.191,.112)]],0xa5b2b9)

def architecture(k):
    global model
    name = ['arc','lane','sky'][k]
    peak = [38,21,55][k]
    stone = [0xdcd4c7,0xa0654f,0x728593][k]
    metal = [0x56646b,0x574b40,0x9eafb8][k]
    glass = [0x567889,0x45616a,0x558695][k]
    accent = [0x6ce4ea,0xffaa6f,0xe7a2ff][k]
    line = 0x32424c
    def use(surface):
        global model
        model=name+'.'+surface
    def outline(w,d):
        if k==0:
            # Two rolled corners at the avenue, square service alley at the back.
            return [(-w,-d),(w,-d)]+[(sign*(w-1.12+1.12*cos(t)),d-1.12+1.12*sin(t))
                for sign in [1,-1] for t in ([0,pi/6,pi/3,pi/2] if sign==1 else [pi/2,pi/3,pi/6,0])]
        if k==2:
            return [(-w,-d+.8),(-w+.8,-d),(w,-d),(w,d-1.68),(w-1.68,d),(-w,d)]
        return [(-w,-d),(w,-d),(w,d),(-w,d)]
    use('stone')
    profile(outline(5.85,4.68),.0,.19,metal)
    box(0,1.66,-1.13,11.35,3.1,6.79,stone)
    # Recessed shop entrance and surrounding structural frame.
    for x in [-5.44,-1.20,1.20,5.44]:
        box(x,1.62,4.358,.245,3.22,.465,metal)
    for s in [-1,1]:
        box(s*5.56,1.588,3.31,.25,2.867,2.29,stone)
        for x in [s*2.54,s*3.76]:
            box(x,1.49,4.205,.055,2.80,.095,line)
        box(s*.130,1.39,3.825,.054,.685,.053,0xcbbda1)
        box(s*1.157,1.43,4.035,.058,2.74,.546,metal)
    box(0,1.52,3.81,.053,2.82,.048,line)
    profile(outline(5.647,4.453),2.907,4.009,stone)
    box(0,3.437,4.55,9.71,1.0,.634,line)
    box(0,2.887,4.474,10.88,.118,.953,metal)
    box(0,3.97,4.52,10.74,.098,.86,metal)
    use('glass')
    box(0,1.536,3.756,2.273,2.755,.063,glass)
    for s in [-1,1]:
        box(s*3.32,1.55,4.127,4.039,2.76,.084,glass)
        box(s*1.133,1.5,3.976,.052,2.7,.364,glass)
    use('lit')
    box(0,3.447,4.892,9.49,.871,.036,0xf8edcf if k==1 else 0xe3f1f4)
    box(0,2.812,4.704,10.44,.034,.051,accent)
    for s in [-1,1]:
        box(s*3.341,2.58,4.182,3.656,.079,.031,0xffdfac)
    # Ground-level rain channels, warm brass sills and gridded mechanical louvers.
    use('stone')
    for side in [-1,1]:
        box(side*3.32,.29,4.29,4.04,.165,.23,line)
        box(side*3.32,.387,4.29,4.06,.027,.26,0xc4a680)
    if k:
        for side in [-1,1]:
            box(side*5.696,1.26,-2.4,.09,1.78,2.34,line)
            for j in range(3 if k==2 else 5):
                box(side*5.78,.55+(.59 if k==2 else .31)*j,-2.4,.1,.12,2.22,metal)
    # Curtain wall tiers; output is three meshes per building, regardless of floor count.
    floors = [9,4,14][k]
    wh = (peak-7.0)/floors
    for i in range(floors):
        use('stone')
        lo = 4+i*wh
        hi = lo+wh
        inset = .89 if k==2 and i>=10 else (.62 if k==0 and i>=7 else 0)
        w,d=5.66-inset,4.53-inset
        profile(outline(w+.225,d+.22),lo-.04,lo+.25,metal if i%3 else stone)
        use('glass')
        profile(outline(w,d),lo+.249,hi+.009,[glass,glass,0x496471 if k==1 else 0x658597][i%3])
        use('stone')
        if k==1:
            box(0,hi-.504,4.587,11.528,.973,.158,stone)
            box(0,lo+.437,4.685,10.96,.15,.386,metal)
            for x in [-4.93,-2.31,.0,2.31,4.93]:
                box(x,lo+1.548,4.61,.15,2.68,.27,stone)
            # Street balconies and handrails with steel post supports.
            box(.0,lo+1.16,4.83,10.91,.068,.048,line)
            for x in [-5.32,-2.65,0,2.65,5.32]:
                box(x,lo+.83,4.832,.056,.66,.047,line)
        if (i+1)%3==0 or k==1:
            use('lit')
            for x in [-3.285,-1.088,1.088,3.285]:
                if (int((x+4)*17)+i*7+k)%3:
                    box(x,lo+2.66,d+.014,1.82,.064,.025,0xffd3a2 if (i+k)%2 else 0xb1d4df)
        if i in [2,6,10]:
            use('lit')
            box(0,lo+.204,d+.235,7.78,.071,.015,accent)
    use('stone')
    for tier in range(2 if k!=1 else 1):
        shift = [7,4,10][k] if tier else 0
        last = floors if tier or k==1 else [7,4,10][k]
        inset = ([.62,0,.89][k] if tier else 0)
        d,w = 4.53-inset,5.66-inset
        h = (last-shift)*wh
        y = 4+(shift+last)*wh/2
        for x in [-4.35,-2.2,0,2.2,4.35] if k==0 else [-3.86,-2.25,0,2.25,3.86]:
            if k==1 or (k==2 and x>2.3): continue
            box(x,y,d+.08,.092,h,.181,metal)
            box(x,y,-d-.08,.105,h,.21,metal)
        for s in [-1,1]:
            for z in [-2.67,-.812,1.09,1.89 if k==2 else 2.48]:
                box(s*(w+.043),y,z,.129,h,.14 if k!=1 else .412,metal if k!=1 else stone)
            box(s*(w-.19),y,-d-.063,.29,h,.19,stone)
        if k==2:
            # Diagonal corner fin.
            rail((w+0.04,y,d-1.66),(w-1.66,y,d+.04),.046,h,metal)
        if k==1:
            box(-4.09,y,-d-.166,2.03,h,.359,stone)
    use('stone')
    profile(outline(w+.24,d+.242),peak-3.043,peak-2.718,stone)
    box(0,peak-1.928,-1.07,4.53,1.61,3.177,metal)
    box(0,peak-1.106,-1.07,4.72,.113,3.302,stone)
    for x in [-1.65,-.55,.55,1.65]:
        box(x,peak-1.957,.594,.856,.951,.154,line)
    # Utility penthouse, service stacks, edge safety rails.
    for x in [-2.63,2.63]:
        box(x,peak-2.163,-.632,.626,1.13,1.044,0x9c9e98)
        box(x,peak-1.593,-.632,.698,.072,1.123,0x545b59)
    for z in [-d+.34,d-.34]:
        box(0,peak-2.01,z,(w-.36)*2,.075,.05,metal)
        for x in [-w+.36,.0,w-.36]:
            box(x,peak-2.38,z,.06,.715,.051,metal)
    box(1.703,peak-.539,-1.872,.075,1.044,.071,metal)
    use('lit')
    box(1.703,peak-.054,-1.872,.135,.108,.128,0xff5b35)

def river_roof():
    # Hipped zinc roof seen across the canal. Four planes share one compact mesh.
    global model
    model='lane.river-roof'
    solid([
        [(-.5,0,-.5),(.5,0,-.5),(.5,0,.5),(-.5,0,.5)],
        [(-.31,1,-.075),(.31,1,-.075),(.31,1,.075),(-.31,1,.075)],
    ],0xffffff)

def machiya():
    # A timber bay for canal-facing Osaka shops, assembled around a clear pane.
    global model
    model='lane.machiya'
    for side in [-1,1]:
        box(side*1.013,0,.138,.109,1.91,.198,0x452e28)
        for i in range(3):
            box(side*(.67+i*.106),0,.19,.048,1.87,.091,0x955b39)
        box(side*.875,.94,.202,.116,.134,.378,0x6a4836)
    for y in [-.9,.59,.92]:
        box(0,y,.138,2.13,.078,.18,0x573932)
    for i in range(-4,5):
        box(.14*i,.76,.127,.027,.265,.076,0xaa7952)
    # Copper-clad projecting eave with drip edge and recessed strip lamp.
    box(0,1.034,.196,2.4,.106,.426,0x2d4045)
    box(0,.981,.396,2.4,.068,.052,0x899d91)
    box(0,.957,.281,1.548,.027,.046,0xffd092)
    for i in range(-6,7):
        box(i*.18,1.096,.196,.022,.022,.426,0x54706b)

def bake(key, data):
    verts, faces, colours = data
    palette = sorted(set(colours))
    assert len(palette)<256
    me=bpy.data.meshes.new(key)
    me.from_pydata(verts, [], faces)
    for value in palette:
        if value not in materials:
            mat=bpy.data.materials.new('%06x'%value)
            mat.diffuse_color=tuple(((value>>s&255)/255)**2.2 for s in [16,8,0])+(1,)
            materials[value]=mat
        me.materials.append(materials[value])
    for poly,c in zip(me.polygons,colours):
        poly.material_index=palette.index(c)
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='FIXED',ngon_method='EAR_CLIP')
    bm.to_mesh(me)
    bm.free()
    me.update()
    ob=bpy.data.objects.new(key,me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location.x= {'arc':-16,'sky':16,'lane':0,'hatch':0}[key.split('.')[0]]
    if key.startswith('hatch.'): ob.location.y=-9
    if key=='hatch.wheel':
        for i,(x,z) in enumerate([(x,z) for x in (-.784,.784) for z in (-1.30,1.30)]):
            wheel=ob if not i else ob.copy()
            if i: bpy.context.scene.collection.objects.link(wheel)
            wheel.location=(x,-9-z,.318)
            wheel.scale.x=1 if x>0 else -1
    unit=10000 if key.startswith('hatch.') else 500
    record=bytearray(struct.pack('<HH',len(me.vertices),len(me.polygons)))
    for v in me.vertices:
        x,y,z=v.co
        record.extend(struct.pack('<hhh',*(round(a*unit) for a in (x,z,-y))))
    for p in me.polygons:
        assert len(p.vertices)==3 and p.area>0, (key,p.index)
        record.extend(struct.pack('<HHHB',*p.vertices,p.material_index))
    print(key,len(me.vertices),'vertices',len(me.polygons),'tris')
    return (unit,palette,base64.b64encode(record).decode('ascii'))

car()
for kind in range(3): architecture(kind)
machiya()
river_roof()
meshdata={key:bake(key,data) for key,data in sorted(models.items())}
output='// Blender bake; regenerate with scripts/build-tokyo-blender.py. Original Continuum meshes.\n'
output+='export const tokyoMeshes = {\n'
for key,record in meshdata.items():
    output+='  '+json.dumps(key)+': '+json.dumps(record,separators=(',',':'))+',\n'
output+='};\n'
(ROOT/'tokyo-blender-meshes.mjs').write_text(output,encoding='utf-8')
if '--save-blend' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'tokyo-inspection.blend'))
