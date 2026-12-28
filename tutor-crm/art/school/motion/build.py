from pathlib import Path
s=Path('make.py').read_text().replace('new("School")','new("Gentle")')
s=s[:s.index(' for t,h,m in [')]+s[s.index('def pencil'):]
s=s.replace('def face','eyes=[]\ndef face').replace('  shape(p,black,(j*.15','  eye=shape(p,black,(j*.15').replace('  shape(p,glint,(j*.15','  shine=shape(p,glint,(j*.15').replace('  shape(p,pink,(j*.245','  if z<.5:eyes.append((eye,shine))\n  shape(p,pink,(j*.245')
s=s.replace('def pencil','sticks=[]\ndef pencil').replace(' tube(a,m,(0,0,0)',' sticks.append((a,ang))\n tube(a,m,(0,0,0)')
s=s.replace(' face(p,-.51,.46)',''' face(p,-.51,.46)

 stem=group("Sway",(0,0,.92),p)
 p=group("Daisy",(0,0,-.92),stem)''')
s=s.replace("frame=i+1","frame=[1,2,50][i]").replace('samples=12','samples=7').replace('resolution_x=720','resolution_x=448').replace('resolution_y=496','resolution_y=308').replace('s.frame_end=3','s.frame_end=121')
s=s[:s.index('bpy.ops.wm.save_as_mainfile')]+'''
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
'''
Path('motion/make.py').write_text(s)
