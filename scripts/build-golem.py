"""Draws the boss fight: Mossbeard the stone golem, the ring of old stones he guards, the dice and the spell pictures.

  blender -b --factory-startup -P scripts/build-golem.py -- [--out assets/game/boss] [--still] [golem | arena | dice | icons ...]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-golem.py -- ...`).
The golem is one sheet of six frames across; its rows are in src/data/bossArt.ts. Uses the parts of build-monsters.py,
whose points are (right in the picture, toward the viewer, up).
"""
import importlib.util
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy  # before bmesh, which comes with it
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets/game"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = sys.argv[:1]
OUT = ASSETS / "boss"
if "--out" in args:
    i = args.index("--out")
    OUT = Path(args[i + 1]).resolve()
    del args[i:i + 2]
STILL = "--still" in args
args = [a for a in args if a != "--still"]

spec = importlib.util.spec_from_file_location("monsters", HERE / "build-monsters.py")
mon = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mon)
art = mon.art
art.C.update(
    rock="#8F9BAA", rockwarm="#A39C94", rockdeep="#66717F", slab="#A89F92", socket="#2C333D", moss="#5A8F30", mossdark="#416F27", mosspale="#7FAE40",
    cap="#D8452F", capspot="#FFF1DC", stem="#F3E2C0", needle="#3F8F3A", trunk="#7A4A2A", bone="#FFF4DC", bonepip="#3A2A22",
    red="#C8392E", redpip="#FFF4DC", steel="#D5DEE8", grip="#8A4E25", gold="#FFC93A", heart="#F0506A", heartpale="#FF9DAE",
    shield="#4AA3E8", shieldpale="#A9DBFF", blaze="#F0561C", firepale="#FFC02E", firehot="#FFF3B8", turf="#8FA24A", path="#8E7B52",
)

plain = art.mat


def mat(name):
    """Rock is speckled, cracked, and green where rain lies on it. Runes glow."""
    if name in art.MATS or name not in ("rock", "rockwarm", "rockdeep", "slab", "turf"):
        return plain(name)
    m = plain(name)
    nt = m.node_tree
    new, link = nt.nodes.new, nt.links.new
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.85
    base = b.inputs["Base Color"].links[0].from_socket
    coord = new("ShaderNodeTexCoord").outputs["Object"]
    grain = new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = (22, 6) if name != "turf" else (5, 8)
    link(coord, grain.inputs["Vector"])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.03
    link(grain.outputs[0], bump.inputs["Height"])
    link(bump.outputs[0], b.inputs["Normal"])
    shade = new("ShaderNodeMixRGB")
    shade.blend_type = "MULTIPLY"
    shade.inputs[0].default_value = 0.55
    dirt = new("ShaderNodeValToRGB")
    dirt.color_ramp.elements[0].position, dirt.color_ramp.elements[1].position = 0.36, 0.62
    dirt.color_ramp.elements[0].color = (0.45, 0.45, 0.5, 1)
    link(grain.outputs[0], dirt.inputs[0])
    link(base, shade.inputs[1])
    link(dirt.outputs[0], shade.inputs[2])
    if name in ("slab", "turf"):
        link(shade.outputs[0], b.inputs["Base Color"])
        return m
    # Moss on whatever faces up.
    up = new("ShaderNodeSeparateXYZ")
    link(new("ShaderNodeNewGeometry").outputs["Normal"], up.inputs[0])
    patch = new("ShaderNodeTexNoise")
    patch.inputs["Scale"].default_value, patch.inputs["Detail"].default_value = 3.2, 5
    link(coord, patch.inputs["Vector"])
    total = new("ShaderNodeMath")
    total.operation = "MULTIPLY_ADD"
    total.inputs[1].default_value = 1.5
    link(patch.outputs[0], total.inputs[0])
    link(up.outputs["Z"], total.inputs[2])
    edge = new("ShaderNodeValToRGB")
    edge.color_ramp.elements[0].position, edge.color_ramp.elements[1].position = 0.74, 0.79
    half = new("ShaderNodeMath")
    half.operation = "MULTIPLY"
    half.inputs[1].default_value = 0.5
    link(total.outputs[0], half.inputs[0])
    link(half.outputs[0], edge.inputs[0])
    green = new("ShaderNodeMixRGB")
    green.inputs[1].default_value, green.inputs[2].default_value = art.rgb(art.C["mossdark"]), art.rgb(art.C["mosspale"])
    link(grain.outputs[0], green.inputs[0])
    both = new("ShaderNodeMixRGB")
    link(edge.outputs[0], both.inputs[0])
    link(shade.outputs[0], both.inputs[1])
    link(green.outputs[0], both.inputs[2])
    link(both.outputs[0], b.inputs["Base Color"])
    return m


art.mat = mat


def boulder(seed, r, faces=15, detail=4):
    """A lump of stone: a ball cut flat from many sides, with worn edges."""
    rnd = random.Random(seed)
    cuts = []
    for i in range(faces):
        z = 1 - 2 * (i + 0.5) / faces
        a = i * 2.39996 + rnd.uniform(-0.45, 0.45)
        k = math.sqrt(1 - z * z)
        cuts.append((Vector((k * math.cos(a), k * math.sin(a), z)), rnd.uniform(0.8, 0.97)))
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    for v in bm.verts:
        n = v.co.normalized()
        near = sum(max(0.0, n.dot(c) / d) ** 16 for c, d in cuts) ** (-1 / 16)
        near = min(near, 1.12)
        near *= 1 + 0.018 * math.sin(n.x * 9 + seed) * math.cos(n.z * 11 + seed * 2)
        v.co = Vector((n.x * r[0], n.y * r[1], n.z * r[2])) * near
    return bm


class Stone(mon.Body):
    def rock(self, m, p, r, frame=None, tilt=None, seed=1, line=None):
        r = (r,) * 3 if isinstance(r, (int, float)) else r
        o = art.add(boulder(seed, r), m, bevel=0, line=self.line if line is None else line)
        o.matrix_world = Matrix.Translation((p[0], -p[1], p[2])) @ (tilt or Matrix())
        return self.keep(o, frame or self.root)

    def along(self, m, a, b, r, seed, frame=None, reach=1.0):
        """A stone that lies from a to b."""
        a, b = Vector((a[0], -a[1], a[2])), Vector((b[0], -b[1], b[2]))
        way = b - a
        mid = (a + b) / 2
        return self.rock(m, (mid.x, -mid.y, mid.z), (r, r, way.length / 2 * reach), frame, way.to_track_quat("Z", "X").to_matrix().to_4x4(), seed)


CALM = dict(up=0.0, lean=0.04, roll=0.0, nod=0.0, look=0.0, left=(-1.22, 0.3, 0.55), right=(1.2, 0.3, 0.6), eyes=1.0, mouth=0.0, sway=0.0, cross=0.3, glow=1.0, sit=0.0)


def golem(p):
    b = Stone(0.026)
    b.root = Matrix.Rotation(-0.42, 4, "Z")
    up = p["up"] - 0.6 * p["sit"]
    body = Matrix.Translation((0, 0, up)) @ mon.tip(b.root, (0, 0, 0.7), p["lean"], p["roll"])
    head = mon.tip(body, (0, 0.2, 1.95), p["nod"], -p["roll"] * 0.6, p["look"])

    # Legs like two stumps of a wall.
    for s in (-1, 1):
        out = 0.42 + 0.14 * p["sit"]
        fwd = 0.34 * p["sit"]
        b.along("rockdeep", (s * 0.34, 0, 0.98 + up), (s * out, 0.02 + fwd, 0.3), 0.27, 31 + s, b.root, 1.15)
        b.rock("rock", (s * (out + 0.02), 0.12 + fwd, 0.17), (0.36, 0.42, 0.21), b.root, seed=41 + s)
        for t in (-1, 0, 1):
            b.rock("rockdeep", (s * (out + 0.02) + t * 0.2, 0.47 + fwd, 0.11), (0.115, 0.13, 0.11), b.root, seed=50 + t + 3 * s, line=0.016)

    # Body: a belly boulder under a great slab of shoulders.
    b.rock("rockdeep", (0, 0.02, 1.0), (0.62, 0.5, 0.42), body, seed=3)
    b.rock("rock", (0, 0.0, 1.52), (0.92, 0.6, 0.62), body, seed=8)
    b.rock("rockwarm", (-0.42, 0.42, 1.28), (0.27, 0.16, 0.24), body, seed=12, line=0.018)
    b.rock("rockwarm", (0.46, 0.4, 1.3), (0.25, 0.16, 0.22), body, seed=13, line=0.018)
    # Glowing cracks in the chest, one on each side of the beard.
    if p["glow"] > 0:
        for s in (-1, 1):
            b.tube("runeblue", [(s * 0.62, 0.42, 1.72), (s * 0.55, 0.49, 1.62), (s * 0.66, 0.42, 1.54), (s * 0.57, 0.46, 1.42)], [0.01, 0.03, 0.028, 0.008], body, line=0.012)
    # What grows on him: a little pine on one shoulder and toadstools on the other.
    for i, (z, r) in enumerate(((2.32, 0.2), (2.47, 0.16), (2.61, 0.115))):
        b.lathe("needle", [(z - 0.09, r, r, 0), (z + 0.02, r * 0.62, r * 0.62, 0), (z + 0.17, 0.012, 0.012, 0)], body @ Matrix.Translation((0.74, 0.12, 0)), line=0.018)
    b.tube("trunk", [(0.74, -0.12, 1.98), (0.74, -0.12, 2.28)], [0.05, 0.04], body, line=0.016)
    for x, y, z, r in ((-0.8, 0.12, 2.06, 0.12), (-0.62, -0.04, 2.1, 0.085), (-0.95, 0.02, 1.98, 0.075)):
        b.tube("stem", [(x, y, z - 0.14), (x, y, z)], [r * 0.45, r * 0.36], body, line=0.014)
        b.lathe("cap", [(z - 0.02, r, r, 0), (z + r * 0.35, r * 0.86, r * 0.86, 0), (z + r * 0.75, r * 0.3, r * 0.3, 0)], body @ Matrix.Translation((x, -y, 0)), line=0.016)
        for a, h in ((0.3, 0.3), (1.6, 0.42), (2.7, 0.28)):
            b.lump("capspot", (x + r * 0.78 * math.cos(a), y + r * 0.78 * math.sin(a), z + r * h), r * 0.17, body, line=0)

    # ---- head, sunk between the shoulders
    b.rock("rock", (0, 0.36, 2.02), (0.5, 0.42, 0.43), head, seed=21)
    b.rock("rockwarm", (0, 0.62, 2.2), (0.46, 0.2, 0.13), head, Matrix.Rotation(0.12, 4, "X"), seed=23, line=0.02)
    b.rock("rockwarm", (0.0, 0.83, 1.98), (0.125, 0.15, 0.15), head, seed=26, line=0.02)
    for s in (-1, 1):
        b.lump("socket", (s * 0.2, 0.7, 2.045), (0.125, 0.07, 0.095), head, line=0)
        if p["eyes"] > 0.15:
            b.lump("runeblue", (s * 0.2, 0.755, 2.045), (0.08, 0.035, 0.07 * p["eyes"]), head, line=0)
            b.lump("white", (s * 0.2 - 0.025, 0.785, 2.045 + 0.022 * p["eyes"]), (0.022, 0.01, 0.022 * p["eyes"]), head, line=0)
        else:
            b.tube("runeblue", [(s * 0.13, 0.76, 2.045), (s * 0.2, 0.77, 2.02), (s * 0.27, 0.75, 2.045)], [0.008, 0.016, 0.008], head, line=0)
        # Eyebrows of moss, lower in the middle when he is cross.
        c = p["cross"]
        for i in range(5):
            t = i / 4
            b.lump("moss" if i % 2 else "mossdark", (s * (0.07 + 0.33 * t), 0.79 - 0.12 * t * t, 2.2 - 0.075 * c * (1 - t) + 0.05 * c * t + 0.03 * math.sin(t * 3)),
                   (0.082 - 0.02 * t, 0.07, 0.07 - 0.02 * t), head, line=0.016)
    if p["mouth"]:
        b.lump("socket", (0, 0.76, 1.77), (0.17, 0.09, 0.03 + 0.1 * p["mouth"]), head, line=0.014)
        for s in (-1, 1):
            b.rock("rockwarm", (s * 0.08, 0.84, 1.74 - 0.05 * p["mouth"]), (0.045, 0.03, 0.05), head, seed=60 + s, line=0.01)
    # The beard: locks of moss that swing after him.
    sway = p["sway"]
    drop = 0.12 * p["mouth"]
    locks = ((-0.42, 0.5, 1.9, 0.1, 0.42), (0.42, 0.5, 1.9, 0.1, 0.42), (-0.31, 0.62, 1.82, 0.12, 0.62), (0.31, 0.62, 1.82, 0.12, 0.62),
             (-0.17, 0.72, 1.74, 0.125, 0.84), (0.17, 0.72, 1.74, 0.125, 0.8), (0.0, 0.77, 1.7, 0.14, 1.0))
    for i, (x, y, z, w, long) in enumerate(locks):
        lock = [(x * (1 - 0.3 * t) + sway * 0.2 * t * t + 0.02 * math.sin(t * 7 + i), y + 0.13 * math.sin(t * 2.6), z - drop - long * t) for t in (k / 8 for k in range(9))]
        b.tube(("moss", "moss", "mossdark", "mossdark", "moss", "moss", "mosspale")[i], lock, [w * k for k in (0.7, 0.95, 1.02, 1.0, 0.95, 0.85, 0.68, 0.42, 0.05)], head, line=0.02)
    for s in (-1, 1):
        b.tube("mosspale", [(s * 0.02, 0.92, 1.87), (s * 0.14, 0.88, 1.86 - drop * 0.3), (s * 0.29, 0.77, 1.8 - drop * 0.6), (s * 0.4, 0.68, 1.83 - drop * 0.6)], [0.06, 0.08, 0.055, 0.01], head, line=0.018)
    for x, y, z in ((-0.12, 0.95, 1.42), (0.13, 0.95, 1.22), (0.02, 0.98, 1.0)):
        x += sway * 0.08
        for k in range(5):
            a = k / 5 * math.tau
            b.lump("white", (x + 0.036 * math.cos(a), y, z + 0.036 * math.sin(a)), (0.026, 0.014, 0.026), head, line=0.007)
        b.lump("gold", (x, y + 0.014, z), (0.022, 0.014, 0.022), head, line=0)

    # ---- arms of three stones each, with fists as big as his head
    for s, hand in ((-1, p["left"]), (1, p["right"])):
        top = mon.seen(body, b.root, (s * 0.92, 0.04, 1.72))
        hand = (hand[0], hand[1], hand[2] - 0.12 * p["sit"])
        a, c = Vector(top), Vector(hand)
        elbow = a.lerp(c, 0.46) + Vector((s * 0.16, -0.1, 0.02))
        b.rock("rock", top, (0.33, 0.33, 0.31), b.root, seed=71 + s)
        b.along("rockdeep", top, elbow, 0.2, 75 + s, b.root, 1.2)
        b.along("rock", elbow, a.lerp(c, 1.0), 0.27, 81 + s, b.root, 1.15)
        way = (c - Vector(elbow)).normalized()
        fist = c + way * 0.12
        b.rock("rockwarm", fist, (0.31, 0.3, 0.28), b.root, seed=91 + s)
        toward = Vector((0, 1, 0))
        side = way.cross(toward)
        side = side.normalized() if side.length > 0.1 else Vector((1, 0, 0))
        front = side.cross(way).normalized()
        front = front if front.y > 0 else -front
        for k in (-1.5, -0.5, 0.5, 1.5):
            b.rock("rockdeep", fist + side * 0.135 * k + front * 0.22 + way * 0.1, (0.085, 0.11, 0.13), b.root, seed=int(100 + k * 2 + s * 9), line=0.016)


def pose(row, i):
    if row == "idle":
        s, t = math.sin(i / 6 * math.tau), i / 6 * math.tau
        return dict(CALM, up=0.022 * s, nod=0.03 * s, look=0.1 * math.sin(t - 1), sway=0.45 * math.sin(t - 0.8), eyes=0.1 if i == 4 else 1,
                    left=(-1.22, 0.3, 0.55 + 0.05 * s), right=(1.2, 0.3, 0.6 + 0.05 * math.sin(t - 0.5)))
    if row == "smash":
        # One fist, thrown at the heroes in front of him.
        return dict(CALM, cross=1, **[
            dict(lean=-0.06, roll=0.06, right=(1.25, 0.0, 1.3), left=(-1.2, 0.35, 0.7), mouth=0.2),
            dict(lean=-0.14, roll=0.13, right=(1.2, -0.25, 2.1), left=(-1.15, 0.5, 0.8), mouth=0.7, sway=0.5, up=0.03),
            dict(lean=-0.16, roll=0.15, right=(1.0, -0.2, 2.5), left=(-1.12, 0.55, 0.85), mouth=1.0, sway=0.7, up=0.05),
            dict(lean=0.18, roll=-0.08, right=(0.75, 1.0, 1.7), left=(-1.25, 0.0, 0.8), mouth=1.0, sway=-0.4),
            dict(lean=0.42, roll=-0.16, right=(0.25, 1.35, 0.6), left=(-1.3, -0.2, 0.9), mouth=0.8, sway=-1.0, up=-0.05),
            dict(lean=0.22, roll=-0.08, right=(0.7, 0.9, 0.55), left=(-1.25, 0.1, 0.7), mouth=0.2, sway=-0.3),
        ][i])
    if row == "quake":
        return dict(CALM, cross=1, **[
            dict(lean=-0.04, right=(1.2, 0.2, 1.3), left=(-1.2, 0.2, 1.3), mouth=0.3),
            dict(lean=-0.14, right=(0.95, 0.0, 2.35), left=(-0.95, 0.0, 2.35), mouth=0.8, up=0.05),
            dict(lean=-0.17, right=(0.6, 0.05, 2.75), left=(-0.6, 0.05, 2.75), mouth=1.0, up=0.08),
            dict(lean=0.2, right=(0.55, 1.05, 1.8), left=(-0.55, 1.05, 1.8), mouth=1.0, up=0.02),
            dict(lean=0.45, right=(0.5, 1.4, 0.42), left=(-0.5, 1.4, 0.42), mouth=0.9, up=-0.1),
            dict(lean=0.24, right=(0.9, 0.9, 0.5), left=(-0.9, 0.9, 0.5), mouth=0.2, up=-0.04),
        ][i])
    return dict(CALM, **[
        # Hit, hands before his chest as hard as a wall, tired, sitting down, asleep, and a friendly wave.
        dict(lean=-0.24, roll=0.12, nod=-0.2, eyes=0.45, mouth=0.6, cross=-0.6, sway=1.0, left=(-1.35, 0.0, 1.0), right=(1.35, -0.1, 1.05)),
        dict(lean=0.12, nod=0.16, cross=1.2, left=(-0.34, 1.02, 1.05), right=(0.34, 1.02, 1.3), up=-0.05),
        dict(lean=0.26, nod=0.2, eyes=0.45, cross=-0.8, left=(-1.05, 0.6, 0.38), right=(1.05, 0.6, 0.38), up=-0.08),
        dict(sit=0.6, lean=0.16, nod=0.22, eyes=0.3, cross=-0.8, left=(-1.1, 0.5, 0.42), right=(1.1, 0.5, 0.42)),
        dict(sit=1.0, lean=0.14, nod=0.34, eyes=0.0, cross=-0.9, mouth=0.15, left=(-0.98, 0.72, 0.5), right=(0.98, 0.72, 0.5), glow=0),
        dict(lean=-0.02, roll=0.05, nod=-0.05, cross=-1.0, mouth=0.4, left=(-1.2, 0.3, 0.55), right=(1.2, 0.35, 2.4)),
    ][i])


CELL, COLS = 400, 6
ROWS = ("idle", "smash", "quake", "pose")
# How much of the world one cell shows, and how high its middle is.
WIDE, FLOOR = 3.6, 1.4


def camera(sc, view, wide, at=(0, 0, 0)):
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = wide
    cam.rotation_euler = Vector(view).normalized().to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = cam.rotation_euler.to_matrix() @ Vector((at[0], at[1], 10))
    return cam


def picture(sc, size, tmp, samples=24, over=2):
    sc.cycles.samples = samples
    w, h = size if isinstance(size, tuple) else (size, size)
    sc.render.resolution_x, sc.render.resolution_y = w * over, h * over
    art.snap(sc, Path(tmp) / "f.png")
    return Image.open(Path(tmp) / "f.png").convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")


def draw_golem(tmp):
    sheet = Image.new("RGBA", (CELL * COLS, CELL * len(ROWS)))
    for r, row in enumerate(ROWS):
        for i in range(COLS):
            if STILL and (r, i) not in ((0, 0), (1, 2), (1, 4), (2, 2), (3, 1), (3, 4)):
                continue
            sc = art.stage()
            golem(pose(row, i))
            camera(sc, (0, -1, 0.3), WIDE, (0, FLOOR))
            sheet.paste(picture(sc, CELL, tmp), (i * CELL, r * CELL))
        print(row, flush=True)
    sheet.save(OUT / "golem.webp", quality=86, method=6)


def pines(sc, spots):
    """Painted pines of the autumn woods, standing up toward the camera."""
    for k, (x, y, tall, kind) in enumerate(spots):
        im = bpy.data.images.load(str(ASSETS / f"pines/{kind}.webp"))
        w = tall * im.size[0] / im.size[1]
        me = bpy.data.meshes.new("pine")
        me.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, tall), (-w / 2, 0, tall)], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new()
        for loop, at in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop.uv = at
        m = bpy.data.materials.new(f"pine-{k}")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        tex, see, glow, mix, out = (nt.nodes.new(f"ShaderNode{n}") for n in ("TexImage", "BsdfTransparent", "Emission", "MixShader", "OutputMaterial"))
        tex.image = im
        # Further ones are paler, and all of them darker than in the daylight they were painted for.
        far = min(1, max(0, (y - 4) / 7))
        dim = nt.nodes.new("ShaderNodeMixRGB")
        dim.inputs[0].default_value = 0.2 + 0.45 * far
        dim.inputs[2].default_value = (0.25, 0.27, 0.38, 1)
        nt.links.new(tex.outputs[0], dim.inputs[1])
        nt.links.new(dim.outputs[0], glow.inputs[0])
        glow.inputs[1].default_value = 0.72
        nt.links.new(tex.outputs[1], mix.inputs[0])
        nt.links.new(see.outputs[0], mix.inputs[1])
        nt.links.new(glow.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs[0])
        me.materials.append(m)
        o = bpy.data.objects.new("pine", me)
        o.location = (x, y, -0.05)
        sc.collection.objects.link(o)


def draw_arena(tmp):
    """The ring of old stones in the evening, with room for the golem at the back and the heroes in front."""
    sc = art.stage()
    rnd = random.Random(4)
    ground = bmesh.new()
    bmesh.ops.create_grid(ground, x_segments=90, y_segments=90, size=16)
    for v in ground.verts:
        far = math.hypot(v.co.x, v.co.y)
        v.co.z = 0.05 * math.sin(v.co.x * 1.3) * math.cos(v.co.y * 1.1) + max(0, far - 7) * 0.06
    art.add(ground, "turf", bevel=0, line=0)
    # The trodden middle, flagstones, and grass between them.
    b = Stone(0.022)
    b.root = Matrix()
    b.lump("path", (0, 0, -0.13), (3.75, 3.3, 0.2), line=0)
    for ring, n in ((0.9, 5), (1.95, 10), (3.0, 15)):
        for i in range(n):
            a = (i + ring) / n * math.tau + rnd.uniform(-0.08, 0.08)
            r = ring + rnd.uniform(-0.1, 0.1)
            size = rnd.uniform(0.38, 0.52)
            b.rock("slab", (r * math.cos(a), r * 0.88 * math.sin(a), 0.03), (size, size * 0.85, 0.09), seed=int(ring * 100) + i, line=0.016)
    for _ in range(230):
        a, r = rnd.uniform(0, math.tau), rnd.uniform(3.6, 8)
        art.tuft(r * math.cos(a), r * math.sin(a), rnd.choice(("moss", "mossdark", "wheat")), rnd.uniform(1.0, 2.0))
    # Standing stones, some whole, some broken, with old runes on them.
    for k, (x, y, h, lean) in enumerate(((-4.3, 1.4, 2.5, 0.06), (-3.1, 3.5, 3.1, -0.05), (-1.2, 4.6, 1.5, 0.12), (1.0, 4.7, 3.2, 0.03), (3.1, 3.7, 2.2, -0.08), (4.35, 1.5, 3.0, -0.06))):
        tilt = Matrix.Rotation(lean, 4, "Y")
        b.rock("rock", (x, -y, h * 0.45), (0.52, 0.34, h * 0.6), tilt=tilt, seed=200 + k)
        if h > 2:
            for j in range(3):
                z = h * 0.62 - j * 0.42
                for dx, dz, turn in (((0, 0, 0.0), (0.09, 0.06, 0.8)), ((0, 0, 0.7), (0, 0, -0.7)), ((-0.05, 0, 0.0), (0.07, -0.04, -0.9)))[(j + k) % 3]:
                    art.box("runeblue", x + dx + lean * z, y - 0.4, z + dz - 0.12, 0.045, 0.1, 0.26, rot=(0, turn, 0), bevel=0.01, line=0.01)
        b.rock("rockdeep", (x + 0.55, -y + 0.35, 0.1), (0.3, 0.25, 0.2), seed=230 + k)
    kinds = [f"autumn-{i}" for i in range(len(list((ASSETS / "pines").glob("autumn-*.webp"))))]
    spots = [(-10 + i * 1.55 + rnd.uniform(-0.4, 0.4), 11 + rnd.uniform(-0.8, 0.8), rnd.uniform(4.2, 5.4)) for i in range(14)]
    spots += [(s * (4.7 + i * 0.9), 6.4 - i * 1.3 + rnd.uniform(-0.3, 0.3), rnd.uniform(5.0, 6.2)) for i in range(4) for s in (-1, 1)]
    pines(sc, [(*s, kinds[k % len(kinds)]) for k, s in enumerate(sorted(spots, key=lambda s: -s[1]))])
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.62, 0.66, 1.0, 1)
    sun = sc.objects["sun"].data
    sun.color, sun.energy = (1.0, 0.72, 0.46), 3.3
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens_unit, cam.data.angle = "FOV", math.radians(50)
    cam.location = (0, -9.2, 4.7)
    cam.rotation_euler = (Vector((0, 0.4, 1.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    w, h = 1000, 1100
    land = picture(sc, (w, h), tmp, 40, 1)
    sky = Image.new("RGB", (w, h))
    top, low = np.array([70, 74, 128]), np.array([255, 178, 120])
    fade = np.clip(np.linspace(0, 2.6, h), 0, 1)[:, None, None] ** 1.2
    sky = Image.fromarray(np.broadcast_to(top + (low - top) * fade, (h, w, 3)).astype(np.uint8)).convert("RGBA")
    peak = Image.open(ASSETS / "run/sky.webp").convert("RGB").crop((250, 0, 1200, 420)).resize((w, 442))
    peak = Image.blend(peak, Image.new("RGB", peak.size, (232, 140, 130)), 0.42)
    veil = Image.fromarray((np.clip(np.linspace(-0.35, 1.6, 442), 0, 1)[:, None] * np.ones((1, w)) * 255).astype(np.uint8))
    sky.paste(peak, (0, 0), veil)
    sky.alpha_composite(land)
    sky.convert("RGB").save(OUT / "arena.webp", quality=84, method=6)


# The pips of each side, and which sides show above and to the right of it.
PIPS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)],
        5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}
BESIDE = {1: (2, 3), 2: (6, 3), 3: (1, 2), 4: (1, 5), 5: (1, 3), 6: (2, 4)}


def draw_dice(tmp):
    """One sheet: a row of bone dice for the heroes and a row of red ones for the golem, 1 to 6."""
    cell = 150
    sheet = Image.new("RGBA", (cell * 6, cell * 2))
    for r, (m, pip) in enumerate((("bone", "bonepip"), ("red", "redpip"))):
        for n in range(1, 7):
            sc = art.stage()
            art.box(m, 0, 0, -1, 2, 2, 2, bevel=0.34, line=0.07)
            top, right = BESIDE[n]
            for x, z in PIPS[n]:
                art.cyl(pip, x * 0.52, -1.0, z * 0.52, 0.24 if n > 1 else 0.36, 0.03, rot=art.YROT, seg=28, line=0)
            for x, y in PIPS[top]:
                art.cyl(pip, x * 0.52, y * 0.52, 0.985, 0.24 if top > 1 else 0.36, 0.03, seg=28, line=0)
            for y, z in PIPS[right]:
                art.cyl(pip, 1.0, y * 0.52, z * 0.52, 0.24 if right > 1 else 0.36, 0.03, rot=art.XROT, seg=28, line=0)
            camera(sc, (0.34, -1, 0.42), 3.1)
            sheet.paste(picture(sc, cell, tmp), ((n - 1) * cell, r * cell))
    sheet.save(OUT / "dice.webp", quality=90, method=6)


def flame(b, x, z, s):
    b.tube("blaze", [(x, 0, z), (x - 0.05 * s, 0, z + 0.3 * s), (x + 0.12 * s, 0, z + 0.8 * s), (x, 0, z + 1.35 * s)], [0.2 * s, 0.46 * s, 0.3 * s, 0.01], line=0.04)
    b.tube("firepale", [(x, 0.32 * s, z + 0.02), (x + 0.02, 0.42 * s, z + 0.3 * s), (x + 0.06 * s, 0.3 * s, z + 0.85 * s)], [0.14 * s, 0.27 * s, 0.01], line=0)
    b.tube("firehot", [(x, 0.6 * s, z + 0.08), (x + 0.02, 0.66 * s, z + 0.24 * s), (x + 0.03, 0.6 * s, z + 0.52 * s)], [0.08 * s, 0.14 * s, 0.01], line=0)


def heart(m, s):
    pts = []
    for i in range(48):
        t = i / 48 * math.tau
        pts.append((s * 0.062 * 16 * math.sin(t) ** 3, s * 0.062 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
    return art.prism(m, pts[::-1], 0.3 * s, (0, -0.15 * s, 0), bevel=0.09)


def fist(b, x, z, s=1.0):
    b.rock("rockwarm", (x, 0, z), (0.7 * s, 0.5 * s, 0.62 * s), seed=91, line=0.05)
    for k in (-1.5, -0.5, 0.5, 1.5):
        b.rock("rockdeep", (x + k * 0.33 * s, 0.42 * s, z - 0.2 * s), (0.19 * s, 0.24 * s, 0.32 * s), seed=int(110 + k * 2), line=0.035)


def icon(name):
    b = Stone(0.05)
    b.root = Matrix()
    if name == "sword":
        lean = Matrix.Rotation(0.7, 4, "Y")
        for o in (art.cyl("steel", 0, 0, -0.35, 0.21, 1.5, 0.17, seg=4, line=0.045), art.cyl("steel", 0, 0, 1.15, 0.17, 0.3, 0.0, seg=4, line=0.045),
                  art.box("gold", 0, 0, -0.5, 0.95, 0.26, 0.18, line=0.045), art.cyl("grip", 0, 0, -0.98, 0.1, 0.5, line=0.045), art.ball("gold", 0, 0, -1.05, 0.17, line=0.045)):
            o.matrix_world = Matrix.Translation((-0.12, 0, -0.1)) @ lean @ o.matrix_basis
    elif name == "fire":
        flame(b, -0.02, -0.8, 1.15)
        flame(b, -0.62, -0.75, 0.6)
        flame(b, 0.6, -0.75, 0.66)
    elif name == "heart":
        heart("heart", 1.0)
        b.lump("heartpale", (-0.42, 0.3, 0.42), (0.2, 0.05, 0.15), line=0)
        for w, h, out in ((0.2, 0.7, 0.3), (0.7, 0.2, 0.31)):
            art.box("white", 0, -out, -0.05 - h / 2, w, 0.16, h, line=0)
    elif name == "shield":
        pts = [(-0.85, 0.75), (-0.4, 0.8), (0, 1.0), (0.4, 0.8), (0.85, 0.75), (0.82, 0.0), (0.55, -0.6), (0, -1.05), (-0.55, -0.6), (-0.82, 0.0)]
        art.prism("shield", pts, 0.2, (0, 0, 0), bevel=0.05)
        art.prism("shieldpale", [(x * 0.74, z * 0.74) for x, z in pts], 0.1, (0, -0.08, 0), bevel=0.03)
        art.prism("shield", [(0, 0.5), (0.13, 0.13), (0.5, 0), (0.13, -0.13), (0, -0.55), (-0.13, -0.13), (-0.5, 0), (-0.13, 0.13)], 0.06, (0, -0.15, 0), bevel=0.02)
    elif name == "spark":
        pts = []
        for i in range(8):
            r = 1.05 if i % 2 == 0 else 0.36
            pts.append((r * math.sin(i * math.tau / 8), r * math.cos(i * math.tau / 8)))
        art.prism("shield", pts, 0.2, (0, 0, 0), bevel=0.06)
        art.prism("shieldpale", [(x * 0.6, z * 0.6) for x, z in pts], 0.1, (0, -0.08, 0), bevel=0.02)
    elif name == "fist":
        fist(b, 0, 0, 1.25)
    elif name == "rocks":
        b.rock("rock", (0, 0, 0.42), (0.55, 0.5, 0.5), seed=5)
        b.rock("rockwarm", (-0.5, 0.2, -0.45), (0.5, 0.45, 0.45), seed=6)
        b.rock("rockdeep", (0.52, 0.2, -0.45), (0.48, 0.45, 0.46), seed=9)
    elif name == "armour":
        for r in range(3):
            for c in range(3 if r % 2 else 2):
                x = (c - (1 if r % 2 else 0.5)) * 0.72
                b.rock(("rock", "rockdeep", "rockwarm")[(r + c) % 3], (x, 0, 0.62 - r * 0.6), (0.38, 0.3, 0.31), seed=300 + r * 4 + c)
    elif name == "quake":
        fist(b, -0.52, 0.42, 0.8)
        fist(b, 0.52, 0.42, 0.8)
        for s in (-1, 0, 1):
            b.tube("ember", [(s * 0.3, 0.3, -0.35), (s * 0.55 + 0.14, 0.3, -0.6), (s * 0.62 - 0.1, 0.3, -0.78), (s * 0.95, 0.3, -1.05)], [0.07, 0.09, 0.07, 0.01], line=0.035)


def draw_icons(tmp):
    for name in ("sword", "fire", "shield", "heart", "spark", "fist", "rocks", "armour", "quake"):
        sc = art.stage()
        icon(name)
        camera(sc, (0, -1, 0.12), 2.5)
        picture(sc, 160, tmp).save(OUT / f"{name}.webp", quality=88, method=6)


ALL = {"golem": draw_golem, "arena": draw_arena, "dice": draw_dice, "icons": draw_icons}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name in args or ALL:
            ALL[name](tmp)
            print(name, "done", flush=True)


if __name__ == "__main__":
    main()
