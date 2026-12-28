import bpy, math
from math import sin,cos,pi
from mathutils import Vector
s=bpy.data.scenes.new("Gentle")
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
def tube(p,m,pos,r,h,ang=0):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h)
 o=bpy.context.object;o.parent=p;o.location=pos;o.rotation_euler.y=ang;o.data.materials.append(m)
 d=o.modifiers.new("Round",'BEVEL');d.width=min(.053,h*.24,r*.32);d.segments=5
 o.modifiers.new("Smooth",'WEIGHTED_NORMAL')
 return o
eyes=[]
def face(p,y,z):
 for j in [-1,1]:
  eye=shape(p,black,(j*.15,y,z),(.041,.045,.068))
  shine=shape(p,glint,(j*.15+.008,y-.038,z+.022),(.013,)*3)
  if z<.5:eyes.append((eye,shine))
  shape(p,pink,(j*.245,y+.03,z-.075),(.057,.041,.028))
 for k in range(-5,6):shape(p,black,(k*.012,y-.02,z-.071+.0013*k*k),(.014,)*3)
def flower(p,x,y,z):
 for i in range(6):
  a=i*pi/3;shape(p,white,(x+.092*sin(a),y,z+.092*cos(a)),(.06,.046,.09),a)
 shape(p,gold,(x,y-.041,z),(.073,.05,.073))
def books(p):
 for i,m in enumerate([bag,fur]):
  a=group("Book",(-.08*i,0,.14+i*.28),p);a.rotation_euler.z=.12-.29*i
  for j in [-1,1]:shape(a,m,(0,0,.108*j),(1.02,.58,.033),0,.031)
  shape(a,white,(0,0,0),(.97,.54,.088),0,.04)
  shape(a,m,(-.97,0,0),(.09,.58,.134),0,.075)
  shape(a,[gold,bag][i],(.44-i*.8,-.52,.04),(.09,.2,.018),0,.016)
def clock(p):
 a=group("Bell",(.08,0,1.31),p);a.rotation_euler.z=.13
 for r,y,m,h in [(.69,0,mint,.44),(.619,-.219,bag,.06),(.571,-.25,white,.05)]:
  tube(a,m,(0,y,0),r,h).rotation_euler.x=pi/2
 for j in [-1,1]:
  shape(a,bag,(j*.39,0,-.6),(.073,.106,.19),-j*.52)
  shape(a,gold,(j*.476,0,.604),(.32,.213,.185),j*.57)
  shape(a,fur,(j*.545,0,.734),(.07,)*3)
 for i in range(12):
  t=i*pi/6;shape(a,bag,(.476*sin(t),-.284,.476*cos(t)),(.023,.018,.052 if i%3==0 else .025),t)
sticks=[]
def pencil(p,x,y,ang,m):
 a=group("Pencil",(x,y,1.04),p);a.rotation_euler.y=ang
 sticks.append((a,ang))
 tube(a,m,(0,0,0),.108,1.41)
 bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.107,depth=.32)
 o=bpy.context.object;o.parent=a;o.location.z=.865;o.data.materials.append(white)
 shape(a,m,(0,0,.972),(.041,.041,.08))
def tools(p):
 for x,y,t,m in [(-.28,0,-.35,fur),(.02,.13,-.06,pink),(.24,0,.37,bag)]:pencil(p,x,y,t,m)
 shape(p,gold,(.1,-.21,1.01),(.155,.049,.865),.17,.036)
 for i in range(8):shape(p,leather,(.105+.016*i,-.26,1.13+.095*i),(.069 if i%2 else .036,.01,.012),.17)
 tube(p,mint,(0,0,.51),.52,1.02);tube(p,bag,(0,0,1),.555,.11)
 face(p,-.51,.59);flower(p,-.31,-.42,.26)
 for i,m in enumerate([pink,white]):shape(p,m,(.57+i*.25,-.46,.153),(.2,.15,.135),0,.062)
def plant(p):
 tube(p,fur,(0,0,.44),.52,.85);tube(p,cream,(0,0,.856),.584,.151);tube(p,leather,(0,0,.93),.49,.044)
 face(p,-.51,.46)

 stem=group("Sway",(0,0,.92),p)
 p=group("Daisy",(0,0,-.92),stem)
 for j in [-1,1]:
  shape(p,mint,(j*.343,0,1.253),(.244,.114,.473),j*.944)
  shape(p,bag,(j*.272,-.106,1.206),(.024,.016,.354),j*.944)
 tube(p,bag,(0,0,1.31),.04,.79)
 for i in range(8):
  t=i*pi/4;shape(p,white,(.24*sin(t),0,1.758+.24*cos(t)),(.134,.116,.237),t)
 shape(p,gold,(0,-.132,1.758),(.226,.129,.222))
cream=mat("Vanilla",(1,.61,.201))
for i in range(3):
 a=group("Study",(i*6,0,0))
 if i==0:books(a)
 if i==0:clock(a)
 if i==1:tools(a)
 if i==2:plant(a)
 for j in [-1,1]:
  x=j*1.03;z=1.63 if j==1 else 1.21
  for t in [0,pi/2]:shape(a,gold,(x,0,z),(.038,.038,.144),t)
  shape(a,white,(x-.15*j,0,z+.268),(.05,)*3)
s.world=bpy.data.worlds.new("Light");s.world.color=(.67,.63,.57)
bpy.ops.object.camera_add(location=(0,0,0));s.camera=bpy.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=3.63
for i in range(3):
 x=i*6;s.camera.location=(x+2.6,-12,4.2);s.camera.rotation_euler=(Vector((x,0,1.07))-s.camera.location).to_track_quat('-Z','Y').to_euler()
 s.camera.keyframe_insert(data_path='location',frame=[1,2,50][i])
 for pos,power in [((-3,-4,6),520),((2,2,4),410),((3,-3,3),160)]:
  bpy.ops.object.light_add(type='AREA',location=(pos[0]+x,pos[1],pos[2]));o=bpy.context.object;o.rotation_euler=(Vector((x,0,1))-o.location).to_track_quat('-Z','Y').to_euler();o.data.energy=power;o.data.size=4
s.render.engine='CYCLES';s.cycles.samples=7;s.cycles.use_denoising=True;s.render.film_transparent=True;s.render.resolution_x=448;s.render.resolution_y=308;s.render.resolution_percentage=100;s.render.image_settings.color_mode='RGBA';s.frame_end=121;s.frame_set(1)
s.view_settings.look='AgX - Medium High Contrast'

for f in range(1,122):
 s.frame_set(f)
 s.camera.location.x=2.6+(0 if f==1 else 6 if f<50 else 12)
 s.camera.keyframe_insert(data_path="location",frame=f)
 if f<50:
  t=(f-2)*pi/24
  for i,(stick,base) in enumerate(sticks):
   stick.rotation_euler.y=base+(.058 if i!=1 else .043)*sin(t-i*.69)*(.75+.25*cos(t))
   stick.keyframe_insert(data_path='rotation_euler',frame=f)
 else:
  t=(f-50)*pi/36
  stem=bpy.data.objects["Sway"]
  stem.rotation_euler.y=.108*sin(t)+.018*sin(2*t-.44)
  stem.keyframe_insert(data_path='rotation_euler',frame=f)
  for eye,shine in eyes:
   k={28:.65,29:.14,30:.43,31:.92}.get(f-50,1)
   eye.scale.z=k;shine.scale=(k,k,k);shine.location.z=.46+.022*k
   eye.keyframe_insert(data_path='scale',frame=f);shine.keyframe_insert(data_path='scale',frame=f);shine.keyframe_insert(data_path='location',frame=f)
s.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=folder+'motion/gentle.blend',copy=True)
