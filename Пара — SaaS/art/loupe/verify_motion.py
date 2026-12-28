import bpy, json
from mathutils import Vector
sc=bpy.context.scene
def at(n): return sc.objects[n]
def pos(o): return o.matrix_world.translation
def rounded(vec): return [round(x,4) for x in vec]
def scan():
    prev=sc.frame_current
    wrist=at('Wrist • independent from head')
    glass=at('Lens • optical centre')
    grip=at('Paw • grip')
    head=at('Head • tilt')
    eye=at('Eye • Right')
    allbounds=[]
    samples=[]
    offsets=[]
    endpoints=[]
    for f in range(1,109):
        sc.frame_set(f)
        q=sc.camera.matrix_world.inverted()
        visible=[o for o in sc.objects if o.type in {'MESH','CURVE'} and not o.hide_render]
        coords=[q@(o.matrix_world@Vector(v)) for o in visible for v in o.bound_box]
        bounds=[min(v.x for v in coords),max(v.x for v in coords),min(v.y for v in coords),max(v.y for v in coords)]
        allbounds.append(bounds)
        offsets.append((head.matrix_world.inverted()@pos(eye),wrist.matrix_world.inverted()@pos(grip)))
        if f in (1,72,73,108): endpoints.append([o.matrix_world.copy() for o in visible])
        if f in [1,18,33,42,54,72,73,83,90,108]:
            samples.append([f,rounded(pos(eye)),rounded(pos(glass)),round((pos(eye)-pos(glass)).xz.length,3),rounded(pos(grip))])
    sc.frame_set(prev)
    drift=lambda i:max((pair[i]-offsets[0][i]).length for pair in offsets)
    loop=max(abs(a[row][j]-b[row][j]) for end in endpoints[1:] for a,b in zip(end,endpoints[0]) for row in range(4) for j in range(4))
    return {'frames':len(offsets),'bbox':[round((min if i%2==0 else max)(v[i] for v in allbounds),4) for i in range(4)],'object_count':len(sc.objects),'meshes':sum(o.type=='MESH' for o in sc.objects),'eye_drift':drift(0),'grip_drift':drift(1),'seam_delta':loop,'samples_eye_lens_distance_paw':samples}
report=scan()
print(json.dumps(report))
