"""Animate the original Para portraits, preserving their neutral poses.

Open emotions.blend with Blender 5.3 and run this file with -- preview,
-- final, or -- save. Rendering requires an OptiX Tesla T4. No add-ons.
"""
from pathlib import Path
import json
import sys

import bpy
from mathutils import Vector, Matrix

HERE = Path(__file__).resolve().parent
MODE = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "save"
assert MODE in ("save", "preview", "final")
END, FPS = 56, 20
MOODS = ("offline", "curious", "happy")
STUDIES = {
    "offline": [1, 13, 24, 31, 40, 56],
    "curious": [1, 11, 24, 32, 41, 56],
    "happy": [1, 7, 14, 21, 28, 56],
}
assert set(bpy.data.scenes.keys()) == set(MOODS)
assert Path(bpy.data.filepath).name == "emotions.blend", "Use the unanimated portraits"
assert not bpy.data.actions, "Use a clean base"


def named(scene, name):
    return [o for o in scene.objects if o.name.split(".")[0] == name]


def one(scene, name):
    (o,) = named(scene, name)
    return o


def ordered(scene, name):
    return sorted(named(scene, name), key=lambda o: o.location.x)


def key(obj, attr, frame, value):
    setattr(obj, attr, value)
    obj.keyframe_insert(data_path=attr, frame=frame)


def offsets(obj, attr, path):
    rest = Vector(getattr(obj, attr))
    for f, delta in path.items():
        key(obj, attr, f, rest + Vector(delta))


def scale(obj, path):
    rest = tuple(obj.scale)
    for f, factor in path.items():
        if isinstance(factor, (float, int)):
            factor = (factor,) * 3
        key(obj, "scale", f, tuple(a*b for a, b in zip(rest, factor)))


def look(scene, poses):
    head = one(scene, "Head")
    offsets(head, "location", {f: v[:3] for f, v in poses.items()})
    offsets(head, "rotation_euler", {f: v[3:] for f, v in poses.items()})


def flick(scene, keys):
    for side, ear in zip((-1, 1), ordered(scene, "Ear")):
        offsets(ear, "rotation_euler", {
            f: (v * .19, side * v, side * v * .34)
            for f, v in keys[side].items()
        })


def blink(scene, start):
    for eye in named(scene, "Eye"):
        scale(eye, {1: 1, start: 1, start+1: (1, .95, .63),
                    start+2: (1, .82, .097), start+3: (1, .87, .18),
                    start+5: (1, .995, .94), start+7: 1, END: 1})


def breathe(scene, peaks):
    # The seated kitten's contact with the ground stays fixed.
    for o in (one(scene, "Body"), one(scene, "Bib")):
        scale(o, {f: (1+.014*v, 1+.025*v, 1+.012*v) for f,v in peaks.items()})
        offsets(o, "location", {f: (0, 0, (.007 if o.name.startswith("Body") else .016)*v)
                                for f,v in peaks.items()})
    if scene.name != "offline":
        for o in [one(scene, "School medal"), one(scene, "Scarf"),
                  min(named(scene, "Spark"), key=lambda s: s.location.z)]:
            offsets(o, "location", {f: (0, -.011*v, .022*v) for f,v in peaks.items()})


def twinkle(scene):
    for i, star in enumerate(sorted((s for s in named(scene, "Spark") if s.location.z > 1),
                                     key=lambda s: s.location.x)):
        f = (16 if scene.name == "happy" else 23) + i*5
        scale(star, {1: 1, f-8: .52, f: 1.27, f+8: .79, f+14: 1, END: 1})
        offsets(star, "rotation_euler", {
            1: ZERO, f-8: (0, -.25, 0), f: (0, .28, 0), f+14: ZERO, END: ZERO})
        offsets(star, "location", {1: ZERO, f-8: (0, 0, -.032),
                                   f: (0, 0, .06), f+14: ZERO, END: ZERO})


def move_curve(scene, name, paths):
    # Key the actual Bezier points, and the two separate round end caps.
    strand = one(scene, name)
    pts = strand.data.splines[0].bezier_points
    caps = named(scene, name + " cap")
    for idx, path in paths.items():
        p = pts[idx]
        cap = min(caps, key=lambda o: (o.location-p.co).length) if caps else None
        if cap and (cap.location - p.co).length < .001:
            offsets(cap, "location", path)
        offsets(p, "co", path)


def tail(scene, keys):
    # The base remains planted. The tip flicks through a larger arc than the stripe.
    def arc(weight):
        return {f: (weight*x, -.16*weight*z, weight*z) for f,(x,z) in keys.items()}
    move_curve(scene, "Tail", {2: arc(.32), 3: arc(1)})
    move_curve(scene, "Tail stripe", {0: arc(.23), 1: arc(.415)})
    offsets(one(scene, "Tail tip"), "location", arc(1))
    offsets(one(scene, "Tail tip"), "rotation_euler",
            {f: (0, 1.7*x, 0) for f, (x,z) in keys.items()})


ZERO = (0., 0., 0.)
REST = ZERO + ZERO


def offline(scene):
    # The soundless "where did the signal go?" beat, then a soft sigh.
    look(scene, {
        1: REST, 5: (-.009, 0, -.024, .023, -.022, -.018),
        13: (.061, -.008, .067, -.22, .155, .27),
        19: (.058, 0, .061, -.184, .14, .232),
        24: (.049, 0, .029, -.066, .068, .14),
        31: (-.032, -.021, -.088, .158, -.062, -.055),
        39: (-.029, -.013, -.066, .119, -.044, -.046),
        50: (.002, 0, .005, -.008, .008, .003), END: REST,
    })
    flick(scene, {
        -1: {1: 0, 7: .07, 15: -.29, 22: -.23, 33: .24, 43: .12, END: 0},
        1: {1: 0, 5: .06, 11: -.38, 17: -.21, 24: -.2, 31: .22, 42: .07, END: 0},
    })
    blink(scene, 22)
    breathe(scene, {1: 0, 14: 1, 21: .86, 34: -.64, 46: .21, END: 0})
    signal = one(scene, "Offline")
    offsets(signal, "rotation_euler", {1: ZERO, 5: (0, -.32, 0), 9: (0, .19, 0),
                                       14: (0, -.09, 0), 19: ZERO, END: ZERO})
    scale(signal, {1: 1, 4: .83, 8: 1.09, 14: .96, 19: 1, END: 1})
    offsets(signal, "location", {1: ZERO, 5: (0, 0, -.049),
                                  10: (0, 0, .019), 18: ZERO, END: ZERO})


def curious(scene):
    look(scene, {
        1: REST, 6: (.017, 0, .013, -.021, .04, .036),
        11: (-.058, -.055, -.047, .037, -.073, -.106),
        17: (-.062, -.06, -.036, .015, -.063, -.089),
        24: (.063, -.046, .046, -.039, .213, .128),
        29: (.052, -.028, .048, -.057, .192, .104),
        34: (.009, -.029, -.008, .02, .113, .028),
        41: (-.037, -.075, -.085, .098, .017, -.058),
        48: (.011, 0, .009, -.022, -.023, .013), END: REST,
    })
    flick(scene, {
        -1: {1: 0, 10: .13, 18: .019, 22: -.153, 26: .06, 33: 0, 43: .16, END: 0},
        1: {1: 0, 10: .043, 20: .12, 26: -.16, 29: .06, 35: 0, 43: .13, END: 0},
    })
    blink(scene, 30)
    breathe(scene, {1: 0, 11: -.45, 25: 1, 41: -.53, END: 0})
    glass = one(scene, "Magnifier")
    paw = ordered(scene, "Paw")[1]
    # The paw follows the grip, including the handle's rotation about the lens.
    grip = paw.location - glass.location
    scan = {
        1: (0, 0, 0, 0), 6: (.045, -.017, .011, -.04),
        11: (-.166, -.111, -.056, -.19), 17: (-.132, -.104, -.034, -.16),
        24: (.201, -.072, .023, .208), 29: (.182, -.07, .032, .166),
        34: (.082, -.058, .006, .052), 41: (-.086, -.147, -.146, -.096),
        48: (.024, 0, .027, .042), END: (0, 0, 0, 0),
    }
    wrist = {f: Vector(p[:3]) + Matrix.Rotation(p[3], 3, 'Y') @ grip - grip
             for f,p in scan.items()}
    offsets(glass, "location", {f:p[:3] for f,p in scan.items()})
    offsets(glass, "rotation_euler", {f:(0,p[3],0) for f,p in scan.items()})
    # A shared pivot locks the pads to the handle between Bezier keys as well.
    paw.parent = glass
    paw.location = grip
    move_curve(scene, "Right arm", {
        1: {f:d*.35 for f,d in wrist.items()}, 2: {f:d*.8 for f,d in wrist.items()}, 3:wrist})
    tail(scene, {1:(0,0), 13:(-.093,.126), 25:(.087,.041), 32:(.047,-.044),
                 42:(-.087,.075), 49:(.019,.034), END:(0,0)})
    twinkle(scene)


def happy(scene):
    look(scene, {
        1: REST, 6: (-.017, 0, -.077, .103, .052, -.019),
        14: (-.071, 0, .079, -.123, -.193, -.131),
        21: (.025, -.021, -.026, .016, .058, .043),
        28: (-.055, -.012, .061, -.09, -.196, -.107),
        35: (.009, -.013, -.019, .025, .017, .029),
        42: (-.037, 0, .019, -.027, -.111, -.033),
        50: (.003, 0, -.004, .009, .017, .012), END: REST,
    })
    flick(scene, {
        -1: {1: 0, 8: .17, 15: -.099, 22: .096, 29: -.085, 36: .093, 45: 0, END: 0},
        1: {1: 0, 9: .09, 16: -.068, 23: .17, 30: -.086, 37: .083, 46: 0, END: 0},
    })
    breathe(scene, {1: 0, 6: -.55, 14: 1, 21: -.3, 28: .84, 36: -.17, 44: .13, END: 0})
    paw = ordered(scene, "Paw")[1]
    # X, depth, height, paw roll. Each follow-through is slightly smaller.
    wave = {
        1: (0,0,0,0), 7: (.068,-.041,-.137,.45),
        14: (-.192,-.387,.302,-.76), 21: (.212,-.161,.153,.52),
        28: (-.16,-.401,.291,-.72), 35: (.168,-.16,.124,.445),
        41: (-.08,-.212,.177,-.49), 48: (.025,-.026,-.036,.094), END: (0,0,0,0),
    }
    offsets(paw, "location", {f:v[:3] for f,v in wave.items()})
    offsets(paw, "rotation_euler", {f:(-.17*v[2], v[3], -.34*v[1]) for f,v in wave.items()})
    move_curve(scene, "Wave", {
        1: {f:(.45*x+.13*z,.38*y,.69*z) for f,(x,y,z,_) in wave.items()},
        2: {f:(x-.033*r,y,z) for f,(x,y,z,r) in wave.items()},
    })
    tail(scene, {1:(0,0), 7:(-.08,-.035), 16:(.088,.141), 23:(-.104,.026),
                 30:(.09,.137), 37:(-.082,.012), 45:(.045,.082), END:(0,0)})
    twinkle(scene)


def inspect(scene):
    """Check all contacts in scene units. The book, standing paws and root stay still."""
    bpy.context.window.scene = scene
    scene.frame_set(1)
    paws = ordered(scene, "Paw")
    fixed = [one(scene, "Para • " + scene.name), *paws[:1]]
    if scene.name == "offline":
        fixed += [*paws[1:], *named(scene, "Closed exercise book")]
    targets = [o for o in scene.objects if o.type == 'EMPTY'] + fixed
    rest = {o: o.matrix_world.copy() for o in targets}
    head = one(scene, "Head")
    max_slide = max_joint = max_grip = max_step = turn = 0.
    positions = {}
    if scene.name == "curious":
        lens = one(scene, "Magnifier")
        local_grip = lens.matrix_world.inverted() @ paws[1].matrix_world.translation
    if scene.name != "offline":
        arm = one(scene, "Wave" if scene.name == "happy" else "Right arm")
    prev = None
    for f in range(1, END+1):
        scene.frame_set(f)
        max_slide = max(max_slide, *((o.matrix_world.translation-rest[o].translation).length for o in fixed))
        if scene.name != "offline":
            end = arm.matrix_world @ arm.data.splines[0].bezier_points[-1].co
            max_joint = max(max_joint, (end-paws[1].matrix_world.translation).length)
        if scene.name == "curious":
            max_grip = max(max_grip, (lens.matrix_world @ local_grip-paws[1].matrix_world.translation).length)
        rot = head.matrix_world.to_quaternion()
        if prev is not None:
            max_step = max(max_step, prev.rotation_difference(rot).angle)
        turn = max(turn, rest[head].to_quaternion().rotation_difference(rot).angle)
        prev = rot
        if f in STUDIES[scene.name]:
            positions[f] = {o.name: [round(v, 4) for v in o.matrix_world.translation]
                            for o in [head, *paws]}
    drift = max(abs(a-b) for o in targets for row, other in zip(rest[o], o.matrix_world)
                for a,b in zip(row, other))
    stats = dict(planted=max_slide, wrist=max_joint, grip=max_grip, end_error=drift,
                 head_step_rad=max_step, head_travel_rad=turn)
    print("POSE", scene.name, {k:round(v,5) for k,v in stats.items()}, flush=True)
    assert max_slide < .0001 and max_joint < .15 and max_grip < .0001
    assert drift < .0001 and max_step < .14 and turn > .15
    scene.frame_set(1)
    return dict(**stats, poses=positions)


def t4():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == 'OPTIX' and 'T4' in device.name
    devices = [d.name for d in prefs.devices if d.use]
    assert devices, "Select a Tesla T4 in Colab"
    print("CYCLES OPTIX", devices, flush=True)
    return devices


def build():
    report = dict(blender=bpy.app.version_string, frames=END, fps=FPS, scenes={})
    for name, animate in zip(MOODS, [offline, curious, happy]):
        s = bpy.data.scenes[name]
        bpy.context.window.scene = s
        s.render.fps, s.render.fps_base = FPS, 1
        s.frame_start, s.frame_end = 1, END
        s.frame_set(1)
        s.render.resolution_percentage = 50
        s.cycles.samples = 32
        s.cycles.use_animated_seed = False
        s.cycles.denoiser = 'OPENIMAGEDENOISE'
        s.cycles.denoising_use_gpu = False
        s.render.filepath = '//motion/' + name + '/frame-'
        animate(s)
        report["scenes"][name] = inspect(s)

    bpy.context.window.scene = bpy.data.scenes["happy"]
    bpy.context.preferences.filepaths.save_version = 0
    if MODE != "preview":
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'emotions-motion.blend'),compress=True)
    if MODE == "save":
        return

    report["optix"] = t4()
    out = HERE / MODE
    out.mkdir(exist_ok=True)
    (out/"pose-checks.json").write_text(json.dumps(report, indent=2)+"\n")
    for name in MOODS:
        s = bpy.data.scenes[name]
        bpy.context.window.scene = s
        s.cycles.device = 'GPU'
        s.render.use_persistent_data = True
        s.render.image_settings.color_depth = '8'
        s.render.image_settings.compression = 12
        if MODE == "preview":
            s.render.resolution_percentage = 25
            s.cycles.samples = 10
        frames = STUDIES[name] if MODE == "preview" else range(1, END+1)
        for f in frames:
            s.frame_set(f)
            s.render.filepath = str(out / f'{name}-{f:02d}.png')
            bpy.ops.render.render(write_still=True)
            print("FRAME", name, f, flush=True)
    print("PARA RENDER COMPLETE", MODE, flush=True)


build()
