"""MateMoku asset renderer.

Builds a stylized fox mascot from primitives and renders:
  public/fox/<pose>/frame_XXX.png  -> converted to public/fox/<pose>.webp by blender/build-assets.sh
  public/logo/frame.png            -> trimmed into public/logo.png
Run: blender -b --factory-startup -P blender/render.py -- [pose ...]
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "blender", "out")
FONT = os.path.join(ROOT, "node_modules/@fontsource/baloo-2/files/baloo-2-latin-800-normal.woff")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def lin(hexstr):
    """sRGB hex -> linear RGBA (Principled BSDF expects linear)."""
    out = []
    for i in (0, 2, 4):
        c = int(hexstr[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


MATS = {}


def mat(name, hexstr, rough=0.55, emit=0.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = lin(hexstr)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = lin(hexstr)
        bsdf.inputs["Emission Strength"].default_value = emit
    MATS[name] = m
    return m


def empty(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = parent
    e.location = loc
    return e


def finish(obj, name, parent, loc, scale, rot, material):
    obj.name = name
    obj.parent = parent
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = [math.radians(r) for r in rot]
    obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


SEG = 48  # sphere resolution; lowered for the real-time GLB export


def sphere(name, parent, loc, scale, material, rot=(0, 0, 0), seg=None):
    seg = min(seg or SEG, SEG)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1)
    return finish(bpy.context.active_object, name, parent, loc, scale, rot, material)


def cone(name, parent, loc, scale, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=1, radius2=0.08, depth=2)
    o = finish(bpy.context.active_object, name, parent, loc, scale, rot, material)
    bev = o.modifiers.new("bevel", "BEVEL")
    bev.width = 0.15
    bev.segments = 4
    return o


def arc(name, parent, loc, scale, material, upper=True, rot=(90, 0, 0)):
    """Half torus: '∩' (upper) for happy closed eyes, '∪' for a smile."""
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.22, major_segments=48, minor_segments=12)
    o = bpy.context.active_object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.y < -0.05 if upper else v.co.y > 0.05)], context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    return finish(o, name, parent, loc, scale, rot, material)


def build_fox():
    orange = mat("orange", "F2782A")
    cream = mat("cream", "FFF4E6")
    dark = mat("dark", "4A2C1D")
    black = mat("black", "1C1410", rough=0.25)
    shine = mat("shine", "FFFFFF", emit=3.0)
    pink = mat("pink", "E8707A")
    inner = mat("inner", "F7B98C")

    rig = {}
    root = empty("fox")
    rig["root"] = root
    body = empty("body", root)
    rig["body"] = body

    sphere("torso", body, (0, 0, 1.0), (0.78, 0.7, 0.82), orange)
    sphere("belly", body, (0, -0.42, 0.92), (0.5, 0.32, 0.6), cream)
    for side, x in (("L", -0.38), ("R", 0.38)):
        hip = empty("leg" + side, body, (x, -0.05, 0.62))  # pivot so the 3D game can swing legs
        rig["leg" + side] = hip
        sphere("legFur" + side, hip, (0, 0, -0.24), (0.24, 0.24, 0.3), orange)
        sphere("foot" + side, hip, (0, -0.17, -0.48), (0.26, 0.32, 0.15), dark)

    tail = empty("tail", body, (0.5, 0.45, 0.55))
    rig["tail"] = tail
    sphere("tailFur", tail, (0.45, 0.1, 0.65), (0.36, 0.34, 0.8), orange, rot=(0, 35, 0))
    sphere("tailTip", tail, (0.88, 0.16, 1.22), (0.25, 0.24, 0.3), cream, rot=(0, 35, 0))

    for side, x, sign in (("L", -0.66, 1), ("R", 0.66, -1)):
        arm = empty("arm" + side, body, (x, -0.1, 1.35))
        rig["arm" + side] = arm
        sphere("armFur" + side, arm, (0, 0, -0.36), (0.17, 0.17, 0.44), orange)
        sphere("paw" + side, arm, (0, -0.02, -0.78), (0.19, 0.19, 0.17), dark)

    head = empty("head", body, (0, 0, 1.65))
    rig["head"] = head
    sphere("skull", head, (0, 0, 0.65), (1.0, 0.86, 0.82), orange)
    for side, x in (("L", -1), ("R", 1)):
        sphere("cheek" + side, head, (x * 0.42, -0.5, 0.4), (0.4, 0.3, 0.3), cream, rot=(0, x * 20, 0))
    sphere("snout", head, (0, -0.72, 0.47), (0.3, 0.3, 0.24), cream)
    sphere("nose", head, (0, -1.0, 0.55), (0.11, 0.08, 0.08), black)

    face = {}
    for side, x in (("L", -1), ("R", 1)):
        ear = empty("ear" + side, head, (x * 0.5, 0.05, 1.2))
        rig["ear" + side] = ear
        cone("earFur" + side, ear, (0, 0, 0.32), (0.3, 0.14, 0.38), orange)
        cone("earIn" + side, ear, (0, -0.1, 0.27), (0.18, 0.06, 0.28), inner)
        cone("earTip" + side, ear, (0, 0, 0.62), (0.09, 0.05, 0.1), dark)

        eye = empty("eye" + side, head, (x * 0.33, -0.8, 0.82))
        face["eye" + side] = eye
        sphere("pupil" + side, eye, (0, 0, 0), (0.13, 0.07, 0.17), black)
        sphere("glint" + side, eye, (0.045, -0.06, 0.07), (0.045, 0.02, 0.05), shine, seg=16)
        face["happy" + side] = arc("happyEye" + side, head, (x * 0.33, -0.84, 0.8), (0.12, 0.12, 0.12), black, upper=True)
        sphere("blush" + side, head, (x * 0.62, -0.62, 0.55), (0.12, 0.04, 0.07), pink, rot=(0, 0, x * -30))
        face["brow" + side] = sphere("brow" + side, head, (x * 0.33, -0.8, 1.06), (0.11, 0.03, 0.03), dark, rot=(0, x * -12, 0))

    face["smile"] = arc("smile", head, (0, -0.95, 0.38), (0.09, 0.09, 0.09), black, upper=False)
    face["open"] = sphere("mouthOpen", head, (0, -0.9, 0.33), (0.1, 0.05, 0.08), dark)
    face["tongue"] = sphere("tongue", head, (0, -0.93, 0.29), (0.06, 0.03, 0.035), pink)
    face["o"] = sphere("mouthO", head, (0, -0.94, 0.34), (0.05, 0.03, 0.05), dark)
    face["frown"] = arc("frown", head, (0, -0.98, 0.33), (0.1, 0.1, 0.1), black, upper=True)
    rig["face"] = face
    return rig


def show(obj, visible):
    obj.hide_render = not visible
    for c in obj.children:
        show(c, visible)


def pose(rig, head=0, nod=0, armL=10, armR=10, armLfwd=0, armRfwd=0, ears=0, eyes="open",
         mouth="smile", bob=0.0, lean=0, tail=0, brows=False, look=(0, 0), armRaim=None):
    r = math.radians
    rig["body"].location.z = bob
    rig["body"].rotation_euler = (0, r(lean), 0)
    rig["head"].rotation_euler = (r(nod), r(head), 0)
    rig["armL"].rotation_euler = (r(-armLfwd), r(armL), 0)
    rig["armR"].rotation_euler = (r(-armRfwd), r(-armR), 0)
    if armRaim:  # point the arm at a direction instead of using angles
        rig["armR"].rotation_euler = Vector((0, 0, -1)).rotation_difference(Vector(armRaim)).to_euler()
    rig["earL"].rotation_euler = (0, r(-15 - ears), 0)
    rig["earR"].rotation_euler = (0, r(15 + ears), 0)
    rig["tail"].rotation_euler = (0, r(tail), 0)
    f = rig["face"]
    for side in "LR":
        show(f["eye" + side], eyes in ("open", "closed"))
        f["eye" + side].scale = (1, 1, 0.12 if eyes == "closed" else 1)
        f["eye" + side].location.x = (-0.33 if side == "L" else 0.33) + look[0]
        f["eye" + side].location.z = 0.82 + look[1]
        f["eye" + side].location.y = -0.8
        show(f["happy" + side], eyes == "happy")
        show(f["brow" + side], brows)
    show(f["smile"], mouth == "smile")
    show(f["open"], mouth == "open")
    show(f["tongue"], mouth == "open")
    show(f["o"], mouth == "o")
    show(f["frown"], mouth == "frown")


def setup_scene(size, transparent=True):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    try:
        sc.eevee.taa_render_samples = 32
    except AttributeError:
        pass
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = "ABSOLUTE"
    sc.render.line_thickness = 2.2 * size[1] / 512
    fs = sc.view_layers[0].freestyle_settings
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("lines")
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("line")
    ls.select_by_visibility = True
    ls.select_by_edge_types = True
    ls.select_silhouette = False
    ls.select_crease = False
    ls.select_border = False
    ls.select_external_contour = True
    ls.linestyle.color = lin("3A2216")[:3]

    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = lin("FFF1E0")
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9

    def light(name, kind, loc, energy, size_=3, rot=(0, 0, 0)):
        d = bpy.data.lights.new(name, kind)
        d.energy = energy
        if kind == "AREA":
            d.size = size_
        o = bpy.data.objects.new(name, d)
        sc.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = [math.radians(a) for a in rot]
        return o

    light("key", "AREA", (-4, -6, 6), 900, 5, (50, 0, -35))
    light("fill", "AREA", (5, -5, 2), 300, 5, (75, 0, 45))
    light("rim", "AREA", (2, 6, 5), 600, 4, (-50, 0, 160))


def camera(target, loc, lens=50, ortho=None):
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.location = loc
    cam.data.lens = lens
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = ortho
    aim = empty("aim", None, target)
    c = cam.constraints.new("TRACK_TO")
    c.target = aim
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"
    sc.camera = cam
    return cam


def wave(t):
    return math.sin(t * 2 * math.pi)


# Each pose is a loop: frame count + function(t in [0,1)) -> pose kwargs.
POSES = {
    "idle": (36, lambda t: dict(bob=0.03 * wave(t), tail=8 * wave(t), head=3 * wave(t),
                                eyes="closed" if 0.45 < t < 0.52 else "open")),
    "happy": (24, lambda t: dict(bob=0.35 * abs(math.sin(t * math.pi)), armL=150, armR=150,
                                 armLfwd=10, armRfwd=10, eyes="happy", mouth="open", tail=20 * wave(t * 2),
                                 ears=-8)),
    "think": (36, lambda t: dict(head=-12 + 3 * wave(t), nod=-5, armRaim=(-0.5, -0.75, 0.55), armL=10, eyes="open",
                                 mouth="o", look=(0.05, 0.06), brows=True, tail=6 * wave(t), bob=0.02 * wave(t))),
    "sad": (36, lambda t: dict(head=6, nod=8, ears=35, eyes="open", mouth="frown", armL=5, armR=5,
                               look=(0, -0.05), bob=0.02 * wave(t), tail=-15)),
    "wave": (24, lambda t: dict(armRaim=(0.6 + 0.3 * wave(t), -0.4, 0.85), armL=10, eyes="happy", mouth="open",
                                head=6 + 4 * wave(t), tail=15 * wave(t), bob=0.03 * wave(t))),
    "cheer": (24, lambda t: dict(bob=0.12 * abs(math.sin(t * math.pi)), armL=130 + 20 * wave(t),
                                 armR=130 - 20 * wave(t), eyes="happy", mouth="open", tail=25 * wave(t))),
}


def render_poses(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_scene((512, 512))
    rig = build_fox()
    camera((0.1, 0, 1.8), (2.0, -9.5, 2.9), lens=68)
    sc = bpy.context.scene
    for name in names:
        frames, fn = POSES[name]
        d = os.path.join(OUT, "fox", name)
        os.makedirs(d, exist_ok=True)
        idx = [frames // 4] if os.environ.get("PREVIEW") else range(frames)
        for i in idx:
            pose(rig, **fn(i / frames))
            sc.render.filepath = os.path.join(d, f"frame_{i:03d}.png")
            bpy.ops.render.render(write_still=True)


def render_logo():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_scene((1600, 520))
    sc = bpy.context.scene
    rig = build_fox()
    pose(rig, head=-8, eyes="happy", mouth="open", ears=-5)
    for n in ("torso", "belly", "legFurL", "legFurR", "footL", "footR", "tailFur", "tailTip", "armFurL", "armFurR",
              "pawL", "pawR"):
        show(bpy.data.objects[n], False)
    rig["root"].location = (-4.3, 0, -2.25)
    rig["root"].scale = (1.25, 1.25, 1.25)

    font = bpy.data.fonts.load(FONT) if os.path.exists(FONT) else None
    x = -2.9
    for word, color in (("Mate", "F2782A"), ("Moku", "1F8A8A")):
        bpy.ops.object.text_add(location=(x, 0, -0.2), rotation=(math.radians(90), 0, 0))
        t = bpy.context.active_object
        t.data.body = word
        if font:
            t.data.font = font
        t.data.size = 2.4
        t.data.extrude = 0.12
        t.data.bevel_depth = 0.04
        t.data.materials.append(mat("logo" + word, color, rough=0.35))
        bpy.context.view_layer.update()
        x += t.dimensions.x + 0.08
    camera((0.4, 0, 0.1), (0.4, -30, 0.6), ortho=13.5)
    d = os.path.join(OUT, "logo")
    os.makedirs(d, exist_ok=True)
    sc.render.filepath = os.path.join(d, "logo.png")
    bpy.ops.render.render(write_still=True)

    # head only, for the favicon / app icon
    for o in bpy.data.objects:
        if o.type == "FONT":
            o.hide_render = True
    sc.render.resolution_x = sc.render.resolution_y = 512
    sc.camera.data.ortho_scale = 6
    bpy.data.objects["aim"].location = (-4.3, 0, 0.1)
    sc.camera.location = (-4.3, -30, 0.6)
    sc.render.line_thickness = 4
    sc.render.filepath = os.path.join(d, "head.png")
    bpy.ops.render.render(write_still=True)


def export_glb():
    """Real-time model for the 3D adventure: same fox, lower poly, named pivots (head, armL/R, legL/R, tail, earL/R)."""
    global SEG
    SEG = 20
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_fox()
    out = os.path.join(ROOT, "public", "models")
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, "fox.glb"), export_format="GLB", export_apply=True, export_yup=True)


if __name__ == "__main__":
    targets = ARGS or list(POSES) + ["logo", "glb"]
    if "glb" in targets:
        export_glb()
        MATS.clear()
    poses = [p for p in targets if p in POSES]
    if poses:
        render_poses(poses)
    if "logo" in targets:
        MATS.clear()
        render_logo()
