"""Para's little investigator. Run in a new empty Blender 5.2 scene.
Shot 1–72: inspect. Shot 73–108: pet. Orthographic 5:4, straight RGBA PNG.
Self contained, no images, add-ons, fonts, linked libraries or drivers required.
"""
import bpy
from mathutils import Vector
from math import pi, sin, cos, radians as rad, sqrt

s = bpy.context.scene
# Run only in a clean, unsaved scene. Never overwrite an edited model.
if bpy.data.filepath or set(s.objects.keys()) - {'Cube','Light','Camera'}:
    raise RuntimeError('Start a new factory scene before building the kitten.')
for obj in list(s.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for c in list(s.collection.children):
    bpy.data.collections.remove(c)
for m in list(s.timeline_markers):
    s.timeline_markers.remove(m)
bpy.ops.outliner.orphans_purge(do_recursive=True)
s.name='Para • Loupe'
s.render.engine='CYCLES'
s.render.resolution_x=1200
s.render.resolution_y=960
s.render.resolution_percentage=100
s.render.fps=24
s.frame_start=1
s.frame_end=108
s.frame_set(1)
s.render.film_transparent=True
s.cycles.film_transparent_glass=True
s.cycles.film_transparent_roughness=.22
s.cycles.samples=32
s.cycles.max_bounces=6
s.cycles.transmission_bounces=4
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=2
s.cycles.use_denoising=True
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.02
s.cycles.sample_clamp_indirect=3
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.color_depth='16'
s.render.image_settings.compression=20
s.render.filepath='//frames/frame_'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.065
s.world=bpy.data.worlds.new('Warm softbox')
s.world.color=(.58,.54,.49)
s.unit_settings.system='NONE'
for n,k in [('Inspect',1),('Blink',18),('Peek',42),('Return',72),('Meow',73),('Open',83),('Rest',108)]:
    s.timeline_markers.new(n,frame=k)

def collection(name):
    c=bpy.data.collections.new(name)
    s.collection.children.link(c)
    return c
def mat(name, rgb, rough=.44, metal=0, sheen=0, glow=0, spec=.35):
    m=bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    for key,val in [('Base Color',(*rgb,1)),('Roughness',rough),('Metallic',metal),
                    ('Specular IOR Level',spec),('Sheen Weight',sheen),
                    ('Emission Color',(*rgb,1)),('Emission Strength',glow)]:
        b.inputs[key].default_value=val
    m.diffuse_color=(*rgb,1)
    return m
def lens_material():
    m=bpy.data.materials.new('Optical glass • clear crown')
    if not m.node_tree: m.use_nodes=True
    tree=m.node_tree
    tree.nodes.clear()
    out=tree.nodes.new('ShaderNodeOutputMaterial')
    out.location=(270,0)
    refract=tree.nodes.new('ShaderNodeBsdfRefraction')
    refract.inputs['IOR'].default_value=1.34
    refract.inputs['Roughness'].default_value=0
    refract.inputs['Color'].default_value=(.989,1,.999,1)
    tree.links.new(refract.outputs[0],out.inputs[0])
    m.diffuse_color=(.73,.96,1,.12)
    return m
fur=mat('Mandarin • velvet',(.91,.314,.082),.55,sheen=.14)
face=mat('Apricot • velvet',(.925,.36,.121),.53,sheen=.13)
cream=mat('Vanilla', (1,.835,.60),.48,sheen=.14)
milk=mat('Ivory', (1,.90,.72),.45,sheen=.11)
mark=mat('Cinnamon',(.491,.105,.028),.48,sheen=.055)
earpink=mat('Peach', (1,.32,.21),.59,sheen=.22)
rouge=mat('Coral',(.99,.224,.145),.44)
brow=mat('Honey',(.49,.137,.039),.46)
brown=mat('Iris • amber',(.164,.051,.013),.28)
black=mat('Pupil • dark cacao',(.012,.004,.005),.235,spec=.24)
nose=mat('Nose • plum',(.061,.014,.016),.28)
rose=mat('Mouth',(.086,.008,.016),.4)
tongue=mat('Tongue',(.89,.131,.136),.42)
lashes=mat('Lashes',(.066,.017,.009),.50)
glint=mat('Catchlights',(1,.96,.83),.2,glow=1.8)
gold=mat('Satin gold',(1,.50,.058),.26,.62)
star=mat('Golden light',(1,.58,.064),.27,.37,glow=.42)
brass=mat('Brass • shadow',(.25,.063,.007),.37,.45)
teal=mat('Evergreen',(.006,.214,.157),.39)
jade=mat('Jade enamel',(.007,.364,.254),.26,.22)
mint=mat('Seafoam',(.048,.633,.462),.24,.2)
deep=mat('Petrol',(.005,.08,.063),.31,.15)
thread=mat('Whiskers',(.469,.154,.034),.39,glow=.27)
glass=lens_material()

# A soft apricot gradient follows the cheeks as the head turns.
def coat(material, base, top):
    tree=material.node_tree
    b=tree.nodes.get('Principled BSDF')
    tex=tree.nodes.new('ShaderNodeTexCoord')
    tex.location=(-960,190)
    xyz=tree.nodes.new('ShaderNodeSeparateXYZ')
    xyz.location=(-765,270)
    ramp=tree.nodes.new('ShaderNodeValToRGB')
    ramp.location=(-545,310)
    ramp.color_ramp.elements[0].color=(*base,1)
    ramp.color_ramp.elements[1].color=(*top,1)
    tree.links.new(tex.outputs['Generated'],xyz.inputs['Vector'])
    tree.links.new(xyz.outputs['Z'],ramp.inputs['Fac'])
    tree.links.new(ramp.outputs[0],b.inputs['Base Color'])
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.location=(-750,-70)
    noise.inputs['Scale'].default_value=214
    noise.inputs['Detail'].default_value=2
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-493,-80)
    bump.inputs['Distance'].default_value=.00075
    bump.inputs['Strength'].default_value=.22
    tree.links.new(tex.outputs['Object'],noise.inputs['Vector'])
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs[0],b.inputs['Normal'])
coat(face,(.52,.112,.024),(1,.413,.142))
coat(fur,(.61,.137,.029),(.981,.345,.077))
coat(milk,(.79,.623,.417),(1,.911,.738))


def put(name, data, base, pos, material=None):
    o=bpy.data.objects.new(name,data)
    col.objects.link(o)
    o.parent=base
    o.location=pos
    if material: data.materials.append(material)
    if not data: o.empty_display_size=.075
    return o
def ctrl(name,base=None,pos=(0,0,0)):
    return put(name,None,base,pos)
def mesh(name,base,material,pos,vs,fs):
    d=bpy.data.meshes.new(name)
    d.from_pydata(vs,[],fs)
    d.update()
    for f in d.polygons: f.use_smooth=True
    return put(name,d,base,pos,material)
def egg(name,b,m,pos,size,angle=0,shape=None,n=48):
    rx,ry,rz=(size,)*3 if isinstance(size,(float,int)) else size
    vs=[]; fs=[]; rings=n//2
    for j in range(rings+1):
        t=pi*(j/rings-.5)
        for i in range(n if j not in (0,rings) else 1):
            a=2*pi*i/n
            x,y,z=cos(t)*cos(a),cos(t)*sin(a),sin(t)
            if shape: x,y,z=shape(x,y,z)
            vs.append((rx*x,ry*y,rz*z))
    for i in range(n):
        k=(i+1)%n
        fs.append((0,1+k,1+i))
        for j in range(rings-2):
            r=1+n*j
            fs.append((r+i,r+k,r+n+k,r+n+i))
        r=1+n*(rings-2)
        fs.append((r+i,r+k,len(vs)-1))
    o=mesh(name,b,m,pos,vs,fs)
    o.rotation_euler.y=rad(angle)
    return o
def stroke(name,b,m,points,r,radii=None):
    d=bpy.data.curves.new(name,'CURVE')
    d.dimensions='3D'
    d.resolution_u=16
    d.bevel_depth=r
    d.bevel_resolution=5
    d.use_fill_caps=True
    sp=d.splines.new('BEZIER')
    sp.bezier_points.add(len(points)-1)
    for i,(v,pt) in enumerate(zip(sp.bezier_points,points)):
        v.co=pt
        v.handle_left_type=v.handle_right_type='AUTO'
        if radii: v.radius=radii[i]
    return put(name,d,b,(0,0,0),m)
def hoop(name,b,m,at,r,w):
    n=128; h=20
    vs=[]; fs=[]
    for i in range(n):
        a=i*2*pi/n
        for j in range(h):
            t=j*2*pi/h
            vs.append(((r+w*cos(t))*cos(a),-w*sin(t),(r+w*cos(t))*sin(a)))
            l=i*h; k=(i+1)%n*h
            fs.append((l+j,k+j,k+(j+1)%h,l+(j+1)%h))
    return mesh(name,b,m,at,vs,fs)
def spark(name,b,at,r,m):
    return egg(name,b,m,at,(r,r*.23,r*1.24),shape=lambda x,y,z:
               (x*(1-.97*abs(z)**.61),y,z*(1-.97*abs(x)**.61)),n=64)
def key(o,prop,frames):
    for f,value in frames:
        setattr(o,prop,value)
        o.keyframe_insert(data_path=prop,frame=f)
def rotate(o,frames):
    key(o,'rotation_euler',[(f,tuple(rad(x) for x in r)) for f,r in frames])
def scalar(o,frames):
    key(o,'scale',[(f,(k,)*3) for f,k in frames])

col=collection('01 • Silhouette')
root=ctrl('PARA • Kitten')
chest=ctrl('Breath',root,(0,0,.03))
egg('Round body',chest,fur,(0,.03,.547),(.678,.53,.57),shape=lambda x,y,z:(x*(1-.07*z),y,z))
egg('Cream bib',chest,cream,(0,-.328,.462),(.473,.242,.429))
for j in (-1,1):
    egg('Satchel strap',chest,teal,(j*.46,-.342,.477),(.094,.068,.292),j*11)
    egg('Golden slider',chest,gold,(j*.477,-.414,.488),(.102,.028,.054),j*10,
        shape=lambda x,y,z:
        (x*(1+.7*z*z),y,z*(1+.60*x*x)))
egg('Silk collar',chest,jade,(0,-.091,.748),(.633,.535,.131))
bell=ctrl('Bell swing',chest,(0,-.606,.706))
hoop('Charm link',bell,gold,(0,0,-.02),.041,.012)
egg('Bell',bell,gold,(0,-.018,-.124),(.112,.091,.11))
egg('Bell keyhole',bell,brass,(0,-.109,-.14),.018)
stroke('Bell slit',bell,brass,[(-.105,-.044,-.131),(0,-.109,-.136),(.105,-.044,-.131)],.007,[.28,1,.28])
spark('Bell shine',bell,(-.031,-.11,-.085),.041,glint)
def paw(name,b,pos):
    p=ctrl(name,b,pos)
    egg('Mittens',p,milk,(0,0,0),(.217,.177,.185))
    for j in (-1,0,1):
        egg('Toe',p,milk,(j*.113,-.094,-.051+.014*abs(j)),(.097,.127,.122),j*5)
    return p
egg('Resting arm',root,fur,(-.504,-.079,.345),(.21,.26,.31),10)
paw('Paw • resting',root,(-.558,-.333,.195))
tail=ctrl('Tail • swish',root,(-.378,.13,.226))
# Sweep a continuous ring mesh along a smooth tail, assigning the bands to
# its own faces. Separate overlapping tubes would flicker at grazing angles.
def curled_tail():
    p0,p1,p2,p3=[Vector(v) for v in [(0,0,0),(-.545,-.019,-.066),(-.879,-.057,-.057),(-.837,-.075,.389)]]
    def section(t):
        u=1-t
        pos=u**3*p0+3*u*u*t*p1+3*u*t*t*p2+t**3*p3
        axis=(u*u*(p1-p0)+2*u*t*(p2-p1)+t*t*(p3-p2)).normalized()
        return pos,axis
    n=56
    rings=[]
    for i in range(101):
        t=i*.01
        pos,axis=section(t)
        rings.append((pos,axis,.146+.022*(1-t)**3))
    for i in range(1,16):
        angle=i*pi/32
        rings.append((p3+.146*sin(angle)*axis,axis,.146*cos(angle)))
    vs=[]; fs=[]; materials=[]
    for i,(pos,axis,radius) in enumerate(rings):
        u=axis.cross(Vector((0,1,0))).normalized()
        v=axis.cross(u)
        for k in range(n):
            t=2*pi*k/n
            ripple=.007*cos(5*t)*max(0,1-abs(i-90)/6)
            vs.append(tuple(pos+radius*(u*cos(t)+v*sin(t))+axis*ripple))
            if i:
                a=(i-1)*n+k
                b=(i-1)*n+(k+1)%n
                fs.append((a,b,b+n,a+n))
                materials.append(2 if i>90 else int(43<i<=51 or 68<i<=77))
    vs.append(tuple(p3+.146*axis))
    for k in range(n):
        fs.append(((len(rings)-1)*n+k,(len(rings)-1)*n+(k+1)%n,len(vs)-1))
        materials.append(2)
    o=mesh('Tail • tabby',tail,fur,(0,0,0),vs,fs)
    o.data.materials.append(mark)
    o.data.materials.append(milk)
    for poly,index in zip(o.data.polygons,materials):
        poly.material_index=index
curled_tail()
stroke('Arm • reaches forward',root,fur,[(.475,-.05,.44),(.638,-.455,.372),(.857,-.855,.56),(.968,-1.021,.771)],.183,[1.15,1.02,.95,.84])

col=collection('02 • Head')
head=ctrl('Head • tilt',root,(0,0,1.536))
egg('Ginger • sculpt',head,face,(0,0,0),(1,.755,.788),
    shape=lambda x,y,z:(x*(1-.15*z-.07*z*z),y*(1-.065*z),z*(1+.09*(1-z*z) if z<0 else 1)),n=96)
ears=[]; eyes=[]; lids=[]; pupils=[]
for j,side in [(-1,'Left'),(1,'Right')]:
    ear=ctrl('Ear • '+side,head,(j*.575,.018,.465))
    ears.append(ear)
    for inner in (False,True):
        egg('Ear • inside' if inner else 'Ear • shell',ear,earpink if inner else fur,
            (0,-.139 if inner else .008,.156),(.221,.118,.298) if inner else (.338,.236,.413),
            shape=lambda x,y,z:(x*(1-.65*z)+j*.095*z,y*(1-.41*z),z),n=64)
    for i in range(2):
        egg('Soft tuft',ear,cream,(j*(.236-.06*i),-.149,-.008+i*.038),(.044,.045,.09),j*49)
    eye=ctrl('Eye • '+side,head,(j*.416,-.669,.023))
    eye.rotation_euler.z=rad(j*18)
    blink=ctrl('Blink • '+side,eye)
    eyes.append(blink)
    egg('Iris',blink,brown,(0,0,0),(.151,.092,.182),n=64)
    gaze=ctrl('Look • '+side,blink)
    pupils.append(gaze)
    egg('Dark pupil',gaze,black,(0,-.038,.009),(.136,.081,.161),n=64)
    egg('Key catchlight',gaze,glint,(-.043-j*.014,-.106,.073),(.039,.023,.042),n=32)
    egg('Bounce catchlight',gaze,glint,(.049-j*.011,-.110,-.028),.017,n=24)
    lid=ctrl('Closed lid • '+side,eye)
    lids.append(lid)
    stroke('Lid curve',lid,lashes,[(-.142,-.028,.01),(0,-.048,-.036),(.142,-.028,.01)],.023,[.34,1,.34])
    stroke('Eyebrow',head,brow,[(j*.293,-.643,.286),(j*.394,-.601,.316),(j*.522,-.577,.249)],.023,[.25,1,.17])
    egg('Velvet muzzle',head,milk,(.182*j,-.692,-.237),(.317,.163,.224),-j*5)
    cheek=egg('Blush',head,rouge,(j*.619,-.592,-.206),(.098,.028,.05),-j*3)
    cheek.rotation_euler.z=.55*j
    for i in range(2):
        o=egg('Cheek marking',head,mark,(j*(.913-.018*i),-.296,.017-i*.15),(.129,.04,.04),-j*17)
        o.rotation_euler.z=j*1.02
    for i in range(3):
        egg('Freckle',head,brow,(j*(.278+.047*i),-.846+.012*i,-.207-.046*(i%2)),.013,n=20)
        z=-.211-i*.06
        stroke('Whisker',head,thread,[(j*.386,-.811,z),(j*.713,-.78,z+.047-.053*i),
               (j*(1.09-.024*i),-.646,z+.174-.138*i)],.0115,[1,.77,.14])
for j in (-1,0,1):
    egg('Crown fluff',head,face,(j*.071,-.056,.769),(.062,.107,.095-.018*abs(j)),-38)
    def stripe(x,y,z):
        dx=j*.151+.054*x*(1+.47*y)
        dy=-.298+.166*y+.045*abs(j)
        dz=.788*sqrt(1-(dx/.847)**2-(dy/.729)**2)
        return (dx,dy,dz+.017*z+.005)
    egg('Forehead marking',head,mark,(0,0,0),1,shape=stripe)
egg('Button nose',head,nose,(0,-.854,-.138),(.095,.066,.07),shape=lambda x,y,z:(x*(1+.35*z),y,z))
jaw=ctrl('Meow • mouth',head,(0,-.852,-.301))
egg('Open mouth',jaw,rose,(0,0,0),(.062,.03,.071),shape=lambda x,y,z:(x*(1+.22*z),y,z))
egg('Tiny tongue',jaw,tongue,(0,-.021,-.036),(.039,.011,.027))

col=collection('03 • Paw and optics')
grip=ctrl('Wrist • independent from head',root,(.973,-1.147,.798))
arm_length=.994
rod=ctrl('Loupe • axis',grip)
rod.rotation_euler.y=rad(-34)
lens=ctrl('Lens • optical centre',rod,(0,0,arm_length))
stroke('Handle',rod,jade,[(0,0,-.335),(0,0,.594)],.078)
egg('Rounded end',rod,jade,(0,0,-.334),(.078,.078,.079))
stroke('Socket',rod,deep,[(0,0,.503),(0,0,.636)],.089)
stroke('Ferrule',rod,gold,[(0,0,.474),(0,0,.544)],.095)
hoop('Enamel frame',lens,jade,(0,0,0),.373,.043)
hoop('Inner bezel',lens,gold,(0,-.023,0),.337,.017)
hoop('Polished edge',lens,mint,(0,.002,0),.409,.009)
# Closed, biconvex lens. Each surface follows a paraboloid except at its bevel.
def optical_surface(x,y,z):
    return (x, .052*y*abs(y)+.009*max(-1,min(1,16*y)), z)
optic=egg('Crown glass • biconvex',lens,glass,(0,0,0),(.35,1,.35),shape=optical_surface,n=128)
optic.visible_shadow=False
for i,(a,b,r) in enumerate([(3,32,.012),(39,44,.012),(182,212,.006)]):
    stroke('Glass • glint',lens,glint,[(.289*cos(rad(t)),-.036,.289*sin(rad(t))) for t in [a,(a+b)*.5,b]],r,[.64,1,.55])
mitten=paw('Paw • grip',grip,(0,-.107,0))
mitten.rotation_euler.y=rad(9)

col=collection('04 • Constellation')
bright=spark('North star',root,(-1.174,-.27,1.965),.128,star)
small=spark('Little star',root,(-1.309,-.22,1.762),.06,star)
col=collection('05 • Studio')
target=Vector((0,0,1.34))
def aim(obj):
    obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
cam=put('Portrait • 5 × 4',bpy.data.cameras.new('Portrait'),None,(0,-12,1.34))
s.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=3.61
aim(cam)
for name,pos,power,size,color in [
    ('Strip • top left',(-3.9,-4.5,6.36),505,4.3,(1,.90,.82)),
    ('Bounce • pearl',(4,-3.5,3.86),265,3.6,(.88,.95,1)),
    ('Edge • gold',(2.35,1.84,4.92),640,2.8,(1,.81,.59)),
    ('Rim • mint',(-3.46,1.86,2.64),192,2.5,(.71,.96,1)),
    ('Fill • low',(0,-3.9,.19),65,3.8,(1,.84,.7))]:
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.size=size
    data.color=color
    o=put(name,data,None,pos)
    aim(o)

# Keyframes remain editable. Each clip starts and ends at the same pose.
rotate(head,[(1,(-2,-8,-1)),(12,(-1,-5,1)),(25,(-2,-10,-2)),(43,(1,-3,3)),
             (50,(0,-4,3)),(65,(-2,-9,-1)),(72,(-2,-8,-1)),(73,(-2,-8,-1)),
             (77,(2,-7,0)),(84,(-6,-2,1)),(92,(-4,-4,2)),(102,(-1,-9,-1)),(108,(-2,-8,-1))])
key(head,'location',[(f,(0,0,1.536+z)) for f,z in [(1,0),(13,.026),(27,-.012),(44,.041),(55,.018),(66,-.005),(72,0),(73,0),(77,-.028),(84,.062),(91,.036),(100,-.012),(108,0)]])
rotate(grip,[(f,(0,y,0)) for f,y in [(1,0),(12,3),(25,-3),(42,44),(50,43),(65,-1.4),(72,0),(73,0),(76,-2),(86,46),(93,45),(105,-1),(108,0)]])
for j,ear,eye,lid,gaze in zip((-1,1),ears,eyes,lids,pupils):
    k=3 if j>0 else 0
    rotate(ear,[(f,(0,j*y,0)) for f,y in [(1,23),(21+k,23),(25+k,33),(29+k,20),(35+k,23),(72,23),(73,23),(82+k,16),(91+k,27),(100,23),(108,23)]])
    blink=[(1,1),(15,1),(18,.012),(19,.012),(22,1),(51,1),(54,.012),(55,.012),(58,1),(72,1),(73,1),(80,1),(83,.012),(86,.012),(90,1),(108,1)]
    key(eye,'scale',[(f,(1,max(.01,h),h)) for f,h in blink])
    scalar(lid,[(f,max(.001,1-h)) for f,h in blink])
    key(gaze,'location',[(f,(x,-.001,z)) for f,x,z in [(1,0,0),(15,0,0),(20,-.014,.004),(30,-.014,.004),(38,.014,.009),(49,.014,.009),(55,0,0),(72,0,0),(73,0,0),(80,-.006,.002),(90,0,0),(108,0,0)]])
key(chest,'scale',[(f,(1,1,h)) for f,h in [(1,1),(18,1.026),(33,1),(50,1.026),(72,1),(73,1),(77,.975),(84,1.048),(100,.994),(108,1)]])
rotate(tail,[(f,(0,y,0)) for f,y in [(1,0),(16,7),(32,-1),(48,9),(61,1),(72,0),(73,0),(81,10),(96,1),(102,3),(108,0)]])
rotate(bell,[(f,(0,y,0)) for f,y in [(1,0),(15,6),(24,-4),(35,2),(45,-9),(55,4),(65,-2),(72,0),(73,0),(81,-10),(88,6),(98,-3),(108,0)]])
key(jaw,'scale',[(f,(x,1,z)) for f,x,z in [(1,1,1),(72,1,1),(73,1,1),(75,1.28,1.09),(79,2.15,1.67),(83,2.04,1.48),(89,1.26,1.16),(93,1.22,1.2),(96,1,.89),(100,1,.92),(108,1,1)]])
for obj,off in [(bright,0),(small,5)]:
    scalar(obj,[(1,1),(11+off,1.16),(22+off,.52),(41+off,1.07),(55+off,.81),(72,1),(73,1),(80+off,1.21),(94+off,.66),(108,1)])
    rotate(obj,[(f,(0,y,0)) for f,y in [(1,0),(17+off,14),(42+off,-9),(72,0),(73,0),(84+off,22),(108,0)]])
for obj in s.objects:
    if obj.animation_data and obj.animation_data.action:
        action=obj.animation_data.action
        for fc in action.layers[0].strips[0].channelbag(obj.animation_data.action_slot).fcurves:
            for pt in fc.keyframe_points:
                pt.handle_left_type=pt.handle_right_type='AUTO_CLAMPED'
for obj in (grip,head,rod,lens,optic):
    obj['role']=obj.name
s.frame_set(1)
bpy.context.view_layer.update()
print('Kitten built',len(s.objects),'objects. Scene',s.name)
