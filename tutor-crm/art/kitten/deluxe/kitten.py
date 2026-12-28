import bpy, math
from math import sin,cos,pi
from mathutils import Vector
s=bpy.data.scenes.new("Finish")
bpy.context.window.scene=s
def mat(name,c):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.57
 m.diffuse_color=(*c,1)
 return m
fur=mat('Apricot',(.95,.33,.068));white=mat('Milk',(1,.85,.58));stripe=mat('Cinnamon',(.55,.103,.025));pink=mat('Peach',(1,.29,.22));black=mat('Cocoa',(.033,.011,.009));glint=mat('Light',(1,1,1));bag=mat('Spruce',(.012,.21,.17));mint=mat('Lagoon',(.035,.43,.33));gold=mat('Brass',(1,.52,.045));leather=mat('Caramel',(.52,.175,.038))
def group(name,pos,parent=None):
 o=bpy.data.objects.new(name,None);s.collection.objects.link(o);o.parent=parent;o.location=pos;return o
def shape(parent,m,pos,r,angle=0,box=0):
 if box:bpy.ops.mesh.primitive_cube_add(size=2)
 else:bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20)
 o=bpy.context.object;o.parent=parent;o.location=pos;o.name=m.name;o.data.materials.append(m)
 for v in o.data.vertices:
  for i in range(3):v.co[i]*=r[i]
 o.rotation_euler.y=angle
 if box:
  mod=o.modifiers.new('Soft seams','BEVEL');mod.width=box;mod.segments=6
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 else:
  for f in o.data.polygons:f.use_smooth=True
 return o
body=group('Bounce',(0,0,0));head=group('Look',(.69,0,1.48),body)
shape(body,fur,(-.17,0,.91),(.94,.48,.54))
shape(body,white,(.24,0,.84),(.55,.462,.46))
shape(head,fur,(0,0,0),(.72,.708,.694))
for j in [-1,1]:
 for material,x,w in [(fur,-.12,.238),(pink,-.012,.154)]:
  ear=shape(head,material,(x,j*.42,.545),(.206 if material==fur else .126,w,.36 if material==fur else .263))
  for v in ear.data.vertices:
   z=v.co.z;v.co.y=v.co.y*(1-1.6*z)+j*z*.42;v.co.x=v.co.x*(1-1.2*z)-z*.16
 shape(head,white,(.5,j*.165,-.188),(.31,.31,.234))
 shape(head,black,(.593,j*.364,.038),(.091,.091,.143))
 if j<0:shape(head,glint,(.643,j*.422,.099),(.028,)*3)
 shape(head,pink,(.48,j*.5,-.102),(.071,.058,.044))
 for i in range(2):
  shape(head,stripe,(-.165,j*.68,.065-i*.156),(.161,.029,.043),.25)
 for i in range(3):shape(head,leather,(.745-i*.024,j*(.28+i*.034),-.196+.044*(i%2)),(.017,)*3)
shape(head,black,(.803,0,-.116),(.068,.086,.057))
for y in [-.17,0,.17]:shape(head,stripe,(.28,y,.613-y*y),(.22,.049,.043),.47)
pack=group('Spring pack',(-.54,0,1.47),body)
shape(pack,bag,(0,0,0),(.476,.565,.365),0,.19)
shape(pack,mint,(0,0,.23),(.493,.576,.17),0,.15)
shape(pack,bag,(-.09,0,.423),(.155,.054,.092),0,.052)
for j in [-1,1]:
 shape(pack,mint,(0,.537*j,-.082),(.322,.11,.182),0,.082)
 shape(pack,leather,(0,.645*j,.058),(.067,.029,.152),0,.027)
 shape(pack,gold,(0,.677*j,-.026),(.043,.023,.043))
 shape(body,bag,(.004,.438*j,1.079),(.084,.053,.364),.34)
 shape(body,gold,(.068,.49*j,1.213),(.092,.029,.064),.34,.024)
def sweep(t):
 points=[];x=-.9;z=.91
 for i in range(24):
  u=i/23;a=1.99*u+.31*sin(t-2*u)*u
  x-=.059*cos(a);z+=.059*sin(a)
  for angle in ([0] if i<23 else [0,.26,.52,.78,1.04,1.30,1.56]):
   for j in range(24):
    r=.129*cos(angle);h=.129*sin(angle);v=j*pi/12
    points.append((x-h*cos(a)+r*sin(a)*cos(v),.07*sin(t-u)+r*sin(v),z+h*sin(a)+r*cos(a)*cos(v)))
 return points
mesh=bpy.data.meshes.new("Tail")
mesh.from_pydata(sweep(0),[],[(24*i+j,24*i+(j+1)%24,24*i+24+(j+1)%24,24*i+24+j) for i in range(29) for j in range(24)])
tail=bpy.data.objects.new('Tail',mesh);s.collection.objects.link(tail);tail.parent=body
for m in [fur,stripe,white]:mesh.materials.append(m)
for poly in mesh.polygons:
 i=poly.index//24;poly.material_index=2 if i>=19 else 1 if i in (9,10,11,15,16) else 0;poly.use_smooth=True
tail.shape_key_add(name="Basis")
legs=[]
for x in [-.758,.393]:
 for j in [-1,1]:
  legs.append((x,j,shape(None,fur,(0,0,0),(.182,.176,.35)),shape(None,white,(0,0,0),(.21,.173,.147))))
def cord(parent,m,coords,r):
 c=bpy.data.curves.new('Stitch','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;c.use_fill_caps=True
 spline=c.splines.new('BEZIER');spline.bezier_points.add(len(coords)-1)
 for v,p in zip(spline.bezier_points,coords):
  v.co=p;v.handle_left_type='AUTO';v.handle_right_type='AUTO'
 o=bpy.data.objects.new('Piping',c);s.collection.objects.link(o);o.parent=parent;c.materials.append(m)
def fabric(m,size,strength):
 n=m.node_tree.nodes;l=m.node_tree.links
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=size;noise.inputs['Detail'].default_value=2
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=.009
 l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],next(v for v in n if v.type=='BSDF_PRINCIPLED').inputs['Normal'])
for m in [fur,stripe,white]:fabric(m,89,.29)
for m in [bag,mint,leather]:fabric(m,53,.42)
iris=mat('Chestnut',(.22,.066,.013));cream=mat('Vanilla',(1,.64,.27));ink=mat('Dark teal',(.009,.076,.068));red=mat('Coral',(1,.09,.04))
for m in [black,iris,gold]:next(v for v in m.node_tree.nodes if v.type=='BSDF_PRINCIPLED').inputs['Roughness'].default_value=.24
for j in [-1,1]:
 shape(head,iris,(.594,j*.372,.043),(.113,.113,.163))
 shape(head,black,(.63,j*.404,.063),(.102,.097,.135))
 if j<0:shape(head,glint,(.669,j*.483,.127),(.036,)*3)
 if j<0:shape(head,glint,(.719,j*.44,.027),(.015,)*3)
 cord(head,stripe,[(.52,j*.37,.292),(.54,j*.349,.309),(.554,j*.305,.31)],.018)
 cord(head,black,[(.81,0,-.157),(.812,j*.07,-.214),(.802,j*.146,-.186)],.011)
 for i in range(3):
  z=-.169-i*.052
  if j<0:cord(head,leather,[(.714,j*.346,z),(.656,j*.55,z+.015-i*.023),(.512,j*(.82-.035*i),z+.06-i*.07)],.007)
  shape(head,leather,(.739,j*.334,z),(.014,)*3)
 for i in range(2):
  shape(head,cream,(-.027,j*(.462+.033*i),.477+i*.045),(.073,.046,.09),.3)
 # Stitched pocket and flap
 cord(pack,ink,[(-.405,j*.541,.155),(-.28,j*.58,.141),(0,j*.59,.136),(.28,j*.58,.141),(.405,j*.541,.155)],.015)
 for i in range(-5,6):
  if i:shape(pack,cream,(i*.064,j*.581,.208),(.019,.007,.006))
 cord(pack,bag,[(-.29,j*.606,-.06),(-.229,j*.645,-.19),(0,j*.652,-.201),(.229,j*.645,-.19),(.29,j*.606,-.06)],.012)
 shape(pack,ink,(0,j*.673,-.026),(.067,.017,.065))
 shape(pack,gold,(0,j*.694,-.026),(.048,.019,.048))
 for i in range(5):
  a=i*2*pi/5;shape(pack,white,(-.218+.054*sin(a),j*.655,-.045+.054*cos(a)),(.034,.017,.041),a)
 shape(pack,gold,(-.218,j*.674,-.045),(.036,.024,.036))
 for i in range(3):shape(pack,cream,(.2,j*.652,-.071+i*.037),(.048,.008,.007))
# padded handle and a school pencil
cord(pack,ink,[(-.28,0,.37),(-.23,0,.525),(-.07,0,.553),(.049,0,.388)],.037)
pencil=group('Pencil',(-.4,-.36,.349),pack);pencil.rotation_euler.y=-.44
for z,r,h,m in [(0,.049,.245,gold),(.231,.054,.04,white),(.286,.048,.045,red)]:
 shape(pencil,m,(0,0,z),(r,r,h),0,.021)
for x,j,leg,paw in legs:
 for i in [-1,0,1]:shape(paw,white,(.121,i*.078,-.027),(.103,.078,.099))
 if x<0:
  for i in range(2):shape(leg,stripe,(-.065,j*.145,.03+i*.098),(.083,.027,.027),-.23)
for i in [-1,0,1]:shape(head,fur,(.067+i*.069,-.064,.673),(.052,.055,.118-abs(i)*.02),-.83)

def key(o):
 for prop in ['location','rotation_euler','scale']:o.keyframe_insert(data_path=prop,frame=f)
for f in range(1,32):
 t=(f-1)*2*pi/30;bob=.049*cos(2*t)
 body.location.z=bob;key(body)
 head.rotation_euler=(-.04*sin(t),.042*sin(2*t-.6),-.38+.025*cos(t));head.location.z=1.48+.028*cos(2*t-.53);key(head)
 pack.location.z=1.47+.042*cos(2*t-1.15);pack.rotation_euler.y=-.095+.071*sin(2*t-.85);key(pack)
 k=tail.shape_key_add(name=str(f),from_mix=False)
 for v,p in zip(k.data,sweep(t)):v.co=p
 for offset,value in [(-1,0),(0,1),(1,0)]:
  k.value=value;k.keyframe_insert(data_path='value',frame=f+offset)
 for x,j,leg,paw in legs:
  a=(t+(pi if j==1 else 0)+(pi*.77 if x<0 else 0))%(2*pi)
  dx=.298*(1-2*a/pi) if a<pi else -.298*cos(a-pi)
  z=.146+.186*max(0,-sin(a))**1.5
  paw.location=(x+dx+.046,j*.26,z);paw.rotation_euler.y=.21*sin(2*a) if a>pi else 0;key(paw)
  h=.85+bob-z;leg.location=(x+dx*.5,j*.26,z+h*.5);leg.scale.z=(math.hypot(dx,h)+.16)/.7;leg.rotation_euler.y=-math.atan2(dx,h);key(leg)
def aim(o):o.rotation_euler=(Vector((-.15,0,1.15))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.7,-13,3.04));s.camera=bpy.context.object;aim(s.camera);s.camera.data.type='ORTHO';s.camera.data.ortho_scale=4.08
s.world=bpy.data.worlds.new('Studio');s.world.color=(.64,.59,.53)
for pos,power,size in [((3,-4,6),520,4),((-2,3,4),670,3),((-4,-3,2),150,3)]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;aim(o);o.data.energy=power;o.data.shape='DISK';o.data.size=size
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=True;s.render.film_transparent=True
s.render.resolution_x=784;s.render.resolution_y=560;s.render.resolution_percentage=100;s.render.fps=30;s.frame_end=30;s.frame_set(5)
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.filepath='//frames/cat'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=folder+'deluxe/finish.blend',copy=True)
