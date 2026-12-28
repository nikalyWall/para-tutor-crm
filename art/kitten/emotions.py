"""Rebuild three editable portraits using the original Para kitten's materials.

Run from the root with blender -b --factory-startup --python-exit-code 1
--python art/kitten/emotions.py [-- preview]. The preview stays under .tools.
"""
import bpy
import math
import sys
from pathlib import Path
from math import cos, sin, pi
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / ".tools/launch/cats"
OUT.mkdir(exist_ok=True, parents=True)
preview = "preview" in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
names = ["Apricot", "Milk", "Cinnamon", "Peach", "Cocoa", "Light", "Spruce", "Lagoon",
         "Brass", "Caramel", "Chestnut", "Vanilla", "Dark teal", "Coral"]
with bpy.data.libraries.load(str(HERE / "deluxe/finish.blend"), link=False) as (source, dest):
    dest.materials = [n + ".001" for n in names]
fur, milk, cinnamon, pink, cocoa, sun, spruce, mint, gold, honey, iris, cream, ink, coral = dest.materials
for m, name in zip(dest.materials, names):
    m.name = name

def pigment(name, rgb, roughness=.5):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = roughness
    m.diffuse_color = (*rgb, 1)
    return m

mouth = pigment("Smile", (.14, .016, .017))
blush = pigment("Blush", (1, .22, .13))
paper = pigment("Paper", (1, .88, .61))
shine = pigment("Catchlight", (1,1,1), .2)
bsdf = shine.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Emission Color'].default_value = (1, .93, .78, 1)
bsdf.inputs['Emission Strength'].default_value = .72

def parent(name, at=(0,0,0), base=None):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.empty_display_size = .08
    o.parent = base
    o.location = at
    return o

def attach(o, name, base, at, mat):
    o.name = name
    o.parent = base
    o.location = at
    o.data.materials.append(mat)
    return o

def orb(b, name, m, at, size, angle=0, box=0):
    if box:
        bpy.ops.mesh.primitive_cube_add(size=2)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32)
    o = attach(bpy.context.object, name, b, at, m)
    if isinstance(size, (int, float)):
        size = (size,)*3
    for v in o.data.vertices:
        for i in range(3):
            v.co[i] *= size[i]
    o.rotation_euler.y = angle
    if box:
        mod = o.modifiers.new("Round edges",'BEVEL')
        mod.width, mod.segments = box, 7
        mod.harden_normals = True
        o.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    else:
        for f in o.data.polygons:
            f.use_smooth = True
    return o

def line(b, name, m, pts, width, caps=True):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', width, 5
    c.use_fill_caps = True
    spl = c.splines.new('BEZIER')
    spl.bezier_points.add(len(pts)-1)
    for p, coord in zip(spl.bezier_points, pts):
        p.co = coord
        p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name,c)
    scene.collection.objects.link(o)
    attach(o,name,b,(0,0,0),m)
    if caps:
        for p in (pts[0],pts[-1]):
            orb(b,name + " cap",m,p,width)
    return o

def ring(b,name,m,at,r,d):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=d, major_segments=80, minor_segments=20)
    o = attach(bpy.context.object,name,b,at,m)
    o.rotation_euler.x=pi/2
    for p in o.data.polygons:
        p.use_smooth=True

def sparkle(b,at,r,m=gold,tilt=0):
    o=orb(b,'Spark',m,at,(r,.45*r,r*1.14),tilt)
    for v in o.data.vertices:
        x,z=v.co.x/r,v.co.z/(1.14*r)
        v.co.x*=1-.96*abs(z)**.64
        v.co.z*=1-.96*abs(x)**.64

def ear(h,j,down):
    e=parent('Ear',(.57*j,.012,.51),h)
    e.rotation_euler.y=j*(1.09 if down else .39)
    for inside in [False, True]:
        m = pink if inside else fur
        o=orb(e,'Inner ear' if inside else 'Ear shell',m,
              (0,-.123 if inside else .018,.115),
              (.239,.119,.306) if inside else (.35,.25,.414))
        for v in o.data.vertices:
            z = v.co.z
            v.co.x*=1-1.6*z
            v.co.y*=1-.95*z
            v.co.x+=j*z*.08
    for k in range(2):
        orb(e,'Ear fluff',cream,(j*(.204-.06*k),-.154,-.035+k*.052),(.044,.045,.086),j*.8)

def eye(h,j,mood):
    x=j*.386
    if mood=='happy':
        line(h,'Closed smiling eye',cocoa,
             [(x-j*.136,-.722,-.018),(x,-.69,.097),(x+j*.135,-.607,.008)],.038)
        return
    factor=1.19 if j>0 and mood=='curious' else 1
    z=.025
    y=-.661
    pivot=parent('Eye',(x,y,z),h)
    pivot.rotation_euler.z=j*.32
    pivot.scale=(factor,1,factor)
    orb(pivot,'Warm rim',iris,(0,0,0),(.154,.085,.189))
    orb(pivot,'Pupil',cocoa,(-j*.009,-.039,.014),(.14,.08,.165))
    orb(pivot,'Studio reflection',shine,(-.05,-.115,.084),.039)
    orb(pivot,'Little reflection',sun,(.049,-.117,-.027),.017)
    if mood=='offline':
        line(h,'Worried brow',cinnamon,[(j*.25,-.65,.32),(j*.345,-.65,.262),(j*.461,-.601,.242)],.026)
    elif j<0:
        line(h,'Curious brow',cinnamon,[(-.513,-.55,.269),(-.42,-.57,.344),(-.324,-.602,.338)],.024)

def face(base,mood):
    sad=mood=='offline'
    h=parent('Head',(0,0,1.29 if sad else 1.414),base)
    h.rotation_euler=(.048 if sad else -.066,
                      -.095 if sad else (.138 if mood=='happy' else -.19),
                      .047 if sad else -.048)
    o=orb(h,'Ginger cheeks',fur,(0,0,0),(1,.744,.813))
    for v in o.data.vertices:
        v.co.x*=1-.15*v.co.z-.08*v.co.z**2
    for j in [-1,1]:
        ear(h,j,sad)
        eye(h,j,mood)
        orb(h,'Soft muzzle',milk,(.182*j,-.674,-.222),(.319,.161,.236))
        orb(h,'Rosy cheek',pink,(.622*j,-.56,-.181),(.099,.041,.054),-j*.05).rotation_euler.z=.4*j
        for i in range(2):
            orb(h,'Side marking',cinnamon,(j*(.92-.013*i),-.274,.061-i*.153),
                (.145,.046,.043),-j*.24).rotation_euler.z=j*1.03
        for i in range(3):
            orb(h,'Freckle',honey,(j*(.29+.047*i),-.831+.012*i,-.202-.038*(i%2)),.014)
            z=-.21-i*.064
            line(h,'Whisker',honey,[(j*.41,-.8,z),(j*.71,-.747,z+.028-.043*i),
                    (j*(1.06-.025*i),-.59,z+.12-.111*i)],.009,False)
    for j in [-1,0,1]:
        orb(h,'Ginger fringe',fur,(j*.069,-.041,.792),(.065,.086,.117-.025*abs(j)),-.8)
        # Conform each tapered marking to the scalp.
        stripe=orb(h,'Tabby stripe',cinnamon,(0,0,0),(.056,.196,.016))
        for v in stripe.data.vertices:
            dx,dy,dz=v.co
            x=j*.164+dx*(1+1.6*dy)
            y=-.303+dy+.042*abs(j)
            z=.813*math.sqrt(1-(x/.86)**2-(y/.744)**2)
            v.co=(x,y,z+dz+.004)
    nose=orb(h,'Button nose',cocoa,(0,-.841,-.154),(.095,.064,.065))
    for v in nose.data.vertices:
        v.co.x*=1+4*v.co.z
    if sad:
        line(h,'Frown',cocoa,[(-.116,-.853,-.318),(0,-.854,-.258),(.116,-.853,-.318)],.021)
    elif mood=='happy':
        o=orb(h,'Open smile',mouth,(0,-.836,-.32),(.151,.043,.125))
        for v in o.data.vertices:
            v.co.x*=1+3*v.co.z
        orb(h,'Tongue',pink,(0,-.863,-.382),(.09,.018,.047))
        for j in [-1,1]:
            line(h,'Smile corner',cocoa,[(0,-.86,-.20),(j*.106,-.861,-.253),(j*.175,-.843,-.219)],.015)
    else:
        orb(h,'Oh!',mouth,(0,-.846,-.311),(.057,.025,.066))

def paw(base,at,up=False):
    p=parent('Paw',at,base)
    if up:
        p.rotation_euler.y=.25
        orb(p,'Raised paw',milk,(0,0,0),(.212,.146,.204))
        orb(p,'Heart pad',pink,(0,-.142,-.021),(.102,.032,.076))
        for i in [-1,0,1]:
            x,z=.133*i,.195-.057*abs(i)
            orb(p,'Toe',milk,(x,0,z),(.096,.117,.112),i*.36)
            orb(p,'Pink pad',pink,(x,-.111,z),(.047,.021,.057),i*.36)
    else:
        orb(p,'Mitten',milk,(0,0,0),(.224,.219,.176))
        for i in [-1,0,1]:
            orb(p,'Toe',milk,(i*.116,-.122,-.032),(.092,.12,.124))

def pose(mood):
    sad=mood=='offline'
    b=parent('Para • '+mood)
    orb(b,'Body',fur,(0,.02,.548),(.674,.53,.601))
    orb(b,'Bib',milk,(0,-.378,.464),(.455,.174,.412))
    for j in [-1,1]:
        orb(b,'School bag strap',spruce,(j*.459,-.338,.572),(.096,.066,.379),j*.19)
        orb(b,'Brass buckle',gold,(j*.479,-.413,.483),(.098,.02,.053),j*.19,.018)
    face(b,mood)
    if sad:
        for z,r,m in [(.071,.064,spruce),(.157,.071,paper),(.245,.039,mint)]:
            orb(b,'Closed exercise book',m,(0,-.44,z),(1.05 if m!=paper else .998,.446,r),0,min(.037,r*.85))
        orb(b,'Ribbon',gold,(.171,-.914,.143),(.081,.022,.129),0,.017)
        for j in [-1,1]:
            paw(b,(j*.572,-.706,.453))
        wifi=parent('Offline',(1.115,-.166,2.117),b)
        wifi.rotation_euler.y=.17
        for r in [.17,.316]:
            line(wifi,'Signal',spruce,[(r*sin(a),0,r*cos(a)) for a in [-.91,-.45,0,.45,.91]],.04)
        orb(wifi,'Dot',spruce,(0,0,0),.052)
        line(wifi,'Disconnected',coral,[(-.202,-.081,.383),(.18,-.081,-.033)],.037)
    else:
        orb(b,'Scarf',mint,(0,-.128,.712),(.619,.502,.135))
        orb(b,'School medal',gold,(0,-.61,.585),(.108,.047,.108))
        sparkle(b,(0,-.656,.585),.066,milk)
        orb(b,'Left arm',fur,(-.518,-.079,.35),(.207,.256,.32),.15)
        paw(b,(-.553,-.301,.182))
        if mood=='happy':
            line(b,'Wave',fur,[(.487,-.02,.399),(.87,-.104,.373),(1.076,-.286,.748)],.182)
            paw(b,(1.107,-.362,.802),True)
            sparkle(b,(-1.144,-.149,1.918),.167,gold,-.15)
            sparkle(b,(-1.303,-.146,1.707),.075,mint)
            sparkle(b,(1.12,-.137,2.16),.132,gold,.12)
        else:
            glass=parent('Magnifier',(.408,-1,1.463),b)
            ring(glass,'Magnifier frame',spruce,(0,0,0),.364,.051)
            ring(glass,'Brass rim',gold,(0,-.038,0),.326,.017)
            line(glass,'Glass reflection',shine,[(.079,-.04,.265),(.176,-.04,.222),(.232,-.04,.158)],.015)
            line(glass,'Handle',spruce,[(.216,0,-.292),(.736,0,-.986)],.077)
            line(glass,'Handle ferrule',gold,[(.249,0,-.335),(.303,0,-.41)],.086,False)
            line(b,'Right arm',fur,[(.433,-.034,.414),(.672,-.456,.359),(.874,-.81,.61),(.922,-.92,.721)],.18)
            paw(b,(.937,-1.03,.754))
            sparkle(b,(-1.18,0,1.89),.132,gold,-.12)
            sparkle(b,(-1.302,0,1.663),.056,cream)
        # A soft, striped tail curves around the seated kitten.
        line(b,'Tail',fur,[(-.285,.086,.255),(-.896,.051,.184),(-1.135,.015,.32),(-1.209,.027,.56)],.138)
        line(b,'Tail stripe',cinnamon,[(-1.114,.011,.28),(-1.16,.011,.356)],.142,False)
        orb(b,'Tail tip',milk,(-1.207,.024,.549),(.143,.142,.159),-.186)

def setup(mood):
    def aim(o):
        o.rotation_euler=(Vector((0,0,1.256))-o.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(0,-12,2.36))
    scene.camera=bpy.context.object
    aim(scene.camera)
    scene.camera.data.type='ORTHO'
    scene.camera.data.ortho_scale=3.53
    scene.world=bpy.data.worlds.new("Soft studio")
    scene.world.color=(.61,.59,.56)
    for pos,power,size in [((-3.6,-4.1,6.37),470,4),((2.38,1.78,4.35),640,3),((4,-3.6,2.92),190,3)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        o=bpy.context.object
        aim(o)
        o.data.energy,o.data.shape,o.data.size=power,'DISK',size
    scene.render.engine='CYCLES'
    scene.cycles.samples=6 if preview else 32
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.render.resolution_x=960
    scene.render.resolution_y=768
    scene.render.resolution_percentage=50 if preview else 100
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.filepath=str(OUT / ('cat-'+mood+'.png'))
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'

scenes=[]
for name in ['offline','curious','happy']:
    scene=bpy.data.scenes.new(name) if scenes else bpy.context.scene
    bpy.context.window.scene=scene
    scene.name=name
    scene.unit_settings.system='NONE'
    pose(name)
    setup(name)
    scenes.append(scene)
    bpy.ops.render.render(write_still=True,scene=scene.name)
if not preview:
    for s in scenes:
        s.render.filepath='//renders/cat-'+s.name+'.png'
    bpy.context.window.scene=scenes[0]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.overlay.show_overlays=False
                space.shading.color_type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'emotions.blend'),compress=True)
