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
