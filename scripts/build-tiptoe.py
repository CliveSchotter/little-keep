"""Draws "Tiptoe for the Scale": a sleeping troll, the woods at night, stepping stones, and the bush to hide behind.

  blender -b --factory-startup -P scripts/build-tiptoe.py -- [--out assets/game/tiptoe] [troll | woods | things ...]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-tiptoe.py -- ...`).
The troll is one row of six frames, named in src/data/tiptoeArt.ts. Uses the parts of build-monsters.py and
build-golem.py, whose points are (right in the picture, toward the viewer, up).
"""
import importlib.util
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy  # before bmesh, which comes with it
import bmesh
from mathutils import Matrix, Vector
from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "assets/game"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = sys.argv[:1]
OUT = ASSETS / "tiptoe"
if "--out" in args:
    i = args.index("--out")
    OUT = Path(args[i + 1]).resolve()
    del args[i:i + 2]

spec = importlib.util.spec_from_file_location("golem", HERE / "build-golem.py")
gol = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gol)
mon, art = gol.mon, gol.art
art.C.update(
    troll="#6C8440", trolldark="#50662C", trollpale="#93A75C", nose="#B58A5E", vest="#7A4A2C", vestdark="#5A331D", shorts="#7E57A6",
    horn="#C9CDB4", drool="#BFE6FF", bush="#4C9440", bushdark="#35702F", bushpale="#74B553", berry="#E2484A", twig="#8A5A34",
)

ASLEEP = dict(up=0.0, nod=0.34, tilt=0.12, eyes=(0.0, 0.0), mouth=0.12, bubble=0.0, left=(-0.36, 0.62, 0.52), right=(0.36, 0.62, 0.5), brow=0.0)
POSES = [
    dict(ASLEEP, up=0.0, bubble=0.07),
    dict(ASLEEP, up=0.02, bubble=0.12),
    dict(ASLEEP, up=0.045, bubble=0.17, mouth=0.2),
    dict(ASLEEP, up=0.02, bubble=0.1, mouth=0.16),
    # One eye opens.
    dict(ASLEEP, up=0.03, nod=0.12, tilt=-0.1, eyes=(0.75, 0.0), mouth=0.05, brow=0.5),
    # Wide awake.
    dict(ASLEEP, up=0.06, nod=-0.06, tilt=0.0, eyes=(1.0, 1.0), mouth=0.9, brow=1.0, left=(-0.98, 0.3, 1.45), right=(0.98, 0.3, 1.5)),
]


def troll(p):
    """The raiding troll, sitting on the grass with his chin on his chest."""
    b = mon.Body(0.024)
    b.root = Matrix.Rotation(0.0, 4, "Z")
    body = Matrix.Translation((0, 0, p["up"] * 0.5)) @ mon.tip(b.root, (0, 0, 0.1), 0.05)
    head = mon.tip(body, (0, 0.05, 1.2), p["nod"], p["tilt"])
    swell = 1 + p["up"]

    # Shorts, legs that lie forward, and soles toward the viewer.
    b.lump("shorts", (0, 0.05, 0.27), (0.66, 0.52, 0.29))
    for s in (-1, 1):
        b.tube("shorts", [(s * 0.3, 0.12, 0.25), (s * 0.48, 0.5, 0.22)], [0.27, 0.25])
        b.tube("troll", [(s * 0.48, 0.48, 0.2), (s * 0.56, 0.78, 0.17)], [0.19, 0.16])
        b.lump("troll", (s * 0.58, 0.92, 0.22), (0.2, 0.12, 0.23))
        b.lump("trollpale", (s * 0.58, 1.02, 0.18), (0.13, 0.04, 0.14), line=0)
        for t in range(4):
            b.lump("troll", (s * (0.45 + t * 0.09), 0.96, 0.43 - 0.018 * abs(t - 1.2)), (0.058, 0.07, 0.065), line=0.014)

    # The belly goes up and down.
    b.lump("troll", (0, 0.02, 0.86), (0.6 * swell, 0.5 * swell, 0.56), body)
    b.lump("trollpale", (0, 0.27, 0.72), (0.4 * swell, 0.29 * swell, 0.32), body, line=0)
    b.lump("trolldark", (0, 0.57 * swell, 0.62), (0.035, 0.02, 0.025), body, line=0)
    for s in (-1, 1):
        b.tube("vest", [(s * 0.36, 0.25, 1.3), (s * 0.48, 0.33, 1.0), (s * 0.52, 0.28, 0.62)], [0.13, 0.2, 0.16], body)
        for z in (1.05, 0.8):
            b.lump("vestdark", (s * 0.44, 0.52, z), (0.035, 0.02, 0.035), body, line=0)
        b.lump("moss", (s * 0.6, 0.02, 1.2), (0.19, 0.2, 0.13), body)

    # ---- head
    b.lump("troll", (0, 0.1, 1.55), (0.5, 0.42, 0.42), head)
    b.lump("troll", (0, 0.22, 1.38), (0.44, 0.34, 0.25), head)
    for s in (-1, 1):
        b.lump("troll", (s * 0.55, 0.05, 1.52), (0.16, 0.09, 0.2), head)
        b.lump("nose", (s * 0.56, 0.11, 1.52), (0.09, 0.05, 0.12), head, line=0)
        b.tube("horn", [(s * 0.3, 0.02, 1.85), (s * 0.42, 0.02, 2.0), (s * 0.4, 0.02, 2.17)], [0.11, 0.085, 0.01], head)
        e = p["eyes"][0 if s < 0 else 1]
        x = s * 0.18
        if e > 0.1:
            b.lump("eyewhite", (x, 0.46, 1.59), (0.12, 0.06, 0.12 * e), head, line=0.012)
            b.lump("black", (x + 0.01, 0.52, 1.585), (0.045, 0.02, 0.05 * e), head, line=0)
            b.lump("eyewhite", (x - 0.012, 0.54, 1.61), (0.014, 0.008, 0.015), head, line=0)
        else:
            b.lump("trolldark", (x, 0.45, 1.58), (0.125, 0.07, 0.1), head, line=0.01)
            b.tube("black", [(x - 0.11, 0.49, 1.55), (x, 0.535, 1.515), (x + 0.11, 0.49, 1.55)], [0.012, 0.02, 0.012], head, line=0)
        w = p["brow"]
        b.tube("black", [(s * 0.06, 0.5, 1.72 + 0.05 * w), (s * 0.19, 0.49, 1.77 + 0.07 * w), (s * 0.33, 0.4, 1.73 + 0.04 * w)], [0.03, 0.045, 0.02], head, line=0)
        b.tube("mossdark", [(s * 0.1, 0.1, 1.9), (s * 0.18, 0.2, 2.02), (s * 0.26, 0.24, 2.05)], [0.13, 0.08, 0.01], head)
    for x, y in ((0, 0.12), (-0.2, 0.05), (0.2, 0.05), (0, -0.1)):
        b.lump("moss", (x, y, 1.9), (0.19, 0.2, 0.12), head)
    b.tube("moss", [(0, 0.16, 1.94), (0.05, 0.2, 2.08), (0.13, 0.2, 2.13)], [0.12, 0.07, 0.01], head)
    b.lump("nose", (0, 0.58, 1.45), (0.16, 0.14, 0.115), head)
    b.lump("nose", (-0.12, 0.53, 1.42), (0.075, 0.08, 0.065), head, line=0.012)
    b.lump("nose", (0.12, 0.53, 1.42), (0.075, 0.08, 0.065), head, line=0.012)
    m = p["mouth"]
    b.lump("mouth", (0, 0.53, 1.25), (0.1 + 0.1 * m, 0.05, 0.02 + 0.13 * m), head, line=0.012)
    for s in (-1, 1):
        b.tube("tooth", [(s * 0.1, 0.57, 1.21 - 0.08 * m), (s * 0.11, 0.6, 1.31 - 0.06 * m)], [0.035, 0.008], head, line=0.01)
    if p["bubble"]:
        r = p["bubble"]
        b.lump("drool", (0.13 + r, 0.68, 1.4 - r * 0.3), r, head, line=0.012)
        b.lump("white", (0.13 + r * 0.65, 0.68 + r * 0.8, 1.4 + r * 0.25), r * 0.2, head, line=0)

    # ---- arms, hands on the belly
    for s, hand in ((-1, p["left"]), (1, p["right"])):
        top = mon.seen(body, b.root, (s * 0.6, 0.08, 1.12))
        b.limb("troll", top, hand, (s * 0.24, 0.1, -0.06), 0.18, 0.13)
        b.lump("troll", hand, (0.16, 0.13, 0.14))


CELL = 280


def draw_troll(tmp):
    sheet = Image.new("RGBA", (CELL * len(POSES), CELL))
    for i, pose in enumerate(POSES):
        sc = art.stage()
        troll(pose)
        gol.camera(sc, (0, -1, 0.3), 2.64, (0, 1.0))
        sheet.paste(gol.picture(sc, CELL, tmp), (i * CELL, 0))
    sheet.save(OUT / "troll.webp", quality=88, method=6)


def draw_woods(tmp):
    """Grass seen from above in the moonlight, dark at the sides. It is stretched to the screen, so nothing on it is round."""
    sc = art.stage()
    rnd = random.Random(6)
    ground = bmesh.new()
    bmesh.ops.create_grid(ground, x_segments=80, y_segments=80, size=12)
    for v in ground.verts:
        v.co.z = 0.1 * math.sin(v.co.x * 1.1) * math.cos(v.co.y * 0.9)
    art.add(ground, "turf", bevel=0, line=0)
    for _ in range(420):
        x, y = rnd.uniform(-5, 5), rnd.uniform(-7, 7)
        art.tuft(x, y, rnd.choice(("moss", "mossdark", "bush")), rnd.uniform(0.8, 1.7))
    b = gol.Stone(0.02)
    b.root = Matrix()
    for k in range(26):
        r = rnd.uniform(0.08, 0.17)
        b.rock("rockdeep", (rnd.uniform(-4, 4), rnd.uniform(-6, 6), 0.05), (r, r * 0.8, r * 0.7), seed=400 + k)
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.3, 0.42, 1.0, 1)
    sun = sc.objects["sun"].data
    sun.color, sun.energy = (0.6, 0.75, 1.0), 1.7
    gol.camera(sc, (0, -1, 1.6), 11)
    land = gol.picture(sc, (700, 1000), tmp, 32, 1).convert("RGB")
    land = ImageChops.multiply(land, Image.new("RGB", land.size, (150, 185, 255)))
    shade = Image.new("L", (70, 100))
    shade.putdata([int(175 * min(1, max(0, abs(x - 34.5) / 35 - 0.45) * 1.5 + max(0, abs(y - 50) / 50 - 0.75))) for y in range(100) for x in range(70)])
    land.paste((14, 20, 52), (0, 0), shade.resize(land.size, Image.BICUBIC))
    land.save(OUT / "woods.webp", quality=80, method=6)


def bush(b, berries=True):
    rnd = random.Random(3)
    spots = [(-0.72, 0.0, 0.34, 0.4), (0.74, 0.0, 0.34, 0.4), (-0.4, -0.1, 0.62, 0.42), (0.42, -0.1, 0.62, 0.42), (0, -0.12, 0.78, 0.44), (-0.34, 0.28, 0.34, 0.42), (0.34, 0.28, 0.34, 0.42)]
    for i, (x, y, z, r) in enumerate(spots):
        b.lump(("bushdark", "bushdark", "bush", "bush", "bushpale", "bush", "bushpale")[i], (x, y, z), (r, r * 0.8, r * 0.85))
        for k in range(9):
            a, h = rnd.uniform(0, math.tau), rnd.uniform(-0.2, 0.9)
            w = math.sqrt(max(0, 1 - h * h))
            way = Vector((w * math.cos(a), abs(w * math.sin(a)), h))
            at = Vector((x, y, z)) + Vector((way.x * r, way.y * r * 0.8, way.z * r * 0.85))
            # Leaves lie along the bush and point up and out, so none is seen end on.
            up = Vector((way.x * 0.9 + rnd.uniform(-0.3, 0.3), 0.12, 0.8)).normalized()
            b.tube(rnd.choice(("bush", "bushpale", "bushdark")), [tuple(at - up * 0.1), tuple(at), tuple(at + up * 0.18)], [0.02, 0.075, 0.006], line=0.012, seg=8)
    if berries:
        for x, y, z in ((-0.5, 0.62, 0.45), (-0.38, 0.68, 0.3), (0.2, 0.66, 0.5), (0.52, 0.6, 0.24), (0.05, 0.36, 1.0)):
            b.lump("berry", (x, y, z), 0.065, line=0.012)


def draw_things(tmp):
    for name in ("bush", "stone", "twig"):
        sc = art.stage()
        b = gol.Stone(0.03)
        b.root = Matrix()
        if name == "bush":
            bush(b)
            gol.camera(sc, (0, -1, 0.3), 2.5, (0, 0.55))
        elif name == "stone":
            b.rock("slab", (0, 0, 0), (1.0, 0.92, 0.3), seed=14, line=0.06)
            gol.camera(sc, (0, -1, 0.9), 2.4)
        else:
            b.line = 0.05
            b.tube("twig", [(-1.0, 0, -0.5), (-0.55, 0, -0.3), (-0.12, 0, 0.12)], [0.11, 0.12, 0.09])
            b.tube("twig", [(0.12, 0, 0.18), (0.5, 0, -0.2), (1.0, 0, -0.34)], [0.1, 0.12, 0.1])
            b.tube("twig", [(-0.6, 0, -0.32), (-0.72, 0, 0.1)], [0.07, 0.035])
            b.tube("bush", [(-0.72, 0, 0.08), (-0.82, 0, 0.26), (-0.8, 0, 0.48)], [0.03, 0.12, 0.01])
            for x, z, tx, tz in ((0, 0.45, 0, 0.85), (-0.32, 0.42, -0.55, 0.74), (0.32, 0.42, 0.55, 0.74)):
                b.tube("gold", [(x, 0, z), (tx, 0, tz)], [0.045, 0.075])
            gol.camera(sc, (0, -1, 0.1), 2.4, (0, 0.12))
        size = {"bush": 260, "stone": 140, "twig": 160}[name]
        gol.picture(sc, size, tmp).save(OUT / f"{name}.webp", quality=88, method=6)


ALL = {"troll": draw_troll, "woods": draw_woods, "things": draw_things}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name in args or ALL:
            ALL[name](tmp)
            print(name, "done", flush=True)


if __name__ == "__main__":
    main()
