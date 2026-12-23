"""Draws Old Quill, the bard who tells the side quests, frame by frame.

  blender -b --factory-startup -P scripts/build-quill.py -- [--out assets/game/quests] [--still] [camp] [face]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-quill.py -- ...`).
`quill.webp` is the whole camp: two rows of playing the lute, then two rows of telling a tale. `quill-face.webp`
is the same tale from close by, for the cards, and `quill-still.webp` one frame of it, for the goal strip. Both sheets are eight frames across. `--still` draws every fourth frame.

Points are (right in the picture, toward the viewer, up), before Quill is turned to the fire.
"""
import importlib.util
import math
import sys
import tempfile
from pathlib import Path

import bpy  # before bmesh, which comes with it
import bmesh
from mathutils import Matrix, Vector
from PIL import Image

HERE = Path(__file__).resolve().parent
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location("monsters", HERE / "build-monsters.py")
monsters = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monsters)
art, Body, tip, seen = monsters.art, monsters.Body, monsters.tip, monsters.seen

OUT = HERE.parent / "assets/game/quests"
if "--out" in args:
    i = args.index("--out")
    OUT = Path(args[i + 1]).resolve()
    del args[i:i + 2]
STEP = 4 if "--still" in args else 1
args = [a for a in args if a != "--still"]

COLS = 8
FRAMES = 16
VIEW = Vector((0, -1, 0.42)).normalized()
TURN = 0.22
# Width and height of a frame, the middle of the view (right, up) and how much of the scene its width shows.
CAMERAS = {
    "camp": dict(size=(280, 312), at=(0.15, 0.9), wide=2.2),
    "face": dict(size=(400, 340), at=(0.0, 1.27), wide=1.72),
}

art.C.update(
    teal="#1C8C93", tealdark="#12606B", wine="#A32645", winedark="#6E1733", linen="#FFF1D2", hose="#4A3A63", boots="#7A4526",
    face="#F3BC92", cheek="#EE8E7C", beard="#F7F4EE", bearddark="#D5D3DC", gilt="#FFC636", plume="#FFFDF6", plumetip="#F2A93B",
    lute="#D98A35", lutedark="#7E431F", spruce="#F8D492", eyewhite="#FFFFFF", iris="#2B7C86", mouth="#6B1E22", rug="#B23A48",
    rugpale="#F3CF84", page="#FFF6DD", flag="#E2342F",
)


def at_frame(frame, p, roll=0.0, lean=0.0, turn=0.0, scale=1.0):
    """A frame with its zero at a point."""
    return (frame @ Matrix.Translation((p[0], -p[1], p[2])) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(roll, 4, "Y")
            @ Matrix.Rotation(lean, 4, "X") @ Matrix.Scale(scale, 4))


def slab(b, m, frame, size, line=0.014, bevel=0.01):
    return b.keep(art.box(m, 0, 0, -size[2] / 2, *size, bevel=bevel, line=line), frame)


def flat_shade(o):
    for f in o.data.polygons:
        f.use_smooth = False


def sheet_of(b, bm, m, frame):
    """A thin thing, such as a feather or a flag, with the same outline as the solid parts."""
    o = b.keep(art.add(bm, m, bevel=0, line=0), frame)
    thick = o.modifiers.new("thick", "SOLIDIFY")
    thick.thickness, thick.offset = 0.018, 0
    edge = o.modifiers.new("ink", "SOLIDIFY")
    edge.thickness, edge.offset, edge.use_flip_normals, edge.material_offset, edge.use_rim = 0.014, 1, True, 1, False


def camp(b, p):
    """The rug, the log, the fire and the big book."""
    world = Matrix()
    b.lathe("rugpale", [(0.0, 1.0, 0.66, 0.16), (0.022, 1.0, 0.66, 0.16)], world, line=0.016, seg=44)
    b.lathe("rug", [(0.02, 0.92, 0.59, 0.16), (0.03, 0.92, 0.59, 0.16)], world, line=0, seg=44)
    b.lathe("rugpale", [(0.03, 0.77, 0.47, 0.16), (0.034, 0.77, 0.47, 0.16)], world, line=0, seg=44)
    b.lathe("tealdark", [(0.034, 0.735, 0.445, 0.16), (0.038, 0.735, 0.445, 0.16)], world, line=0, seg=44)
    # The log, with cut ends.
    b.tube("log", [(-0.62, -0.06, 0.24), (0.5, -0.06, 0.24)], [0.23, 0.22], line=0.018, seg=22)
    for x, s in ((-0.625, -1), (0.505, 1)):
        for r, m in ((0.19, "logend"), (0.12, "plank"), (0.09, "logend"), (0.035, "plank")):
            b.tube(m, [(x, -0.06, 0.24), (x + s * (0.03 - r * 0.1), -0.06, 0.24)], [r, r], line=0, seg=20)
    b.tube("log", [(-0.42, 0.05, 0.36), (-0.5, 0.12, 0.47)], [0.06, 0.045], line=0.014)

    # ---- the fire: stones, crossed logs and tongues that never stand still
    fx, fy = 0.8, 0.34
    for i in range(9):
        a = i / 9 * math.tau
        b.lump("stone" if i % 2 else "stonedark", (fx + 0.25 * math.cos(a), fy + 0.2 * math.sin(a), 0.07), (0.085, 0.075, 0.07), world, line=0.013)
    for dx, dy in ((-0.17, 0.05), (0.17, 0.04), (0.02, -0.14)):
        b.tube("dark", [(fx + dx, fy + dy, 0.06), (fx - dx * 0.35, fy - dy * 0.3, 0.27)], [0.045, 0.035], world, line=0.012, seg=10)
    t = p["t"] * math.tau
    for m, dx, dy, wide, tall, k, off in (("ember", 0, -0.03, 0.15, 0.62, 3, 0), ("flame", -0.07, 0.03, 0.1, 0.42, 4, 1.7), ("flame", 0.08, 0.03, 0.09, 0.36, 5, 3.1),
                                         ("glass", 0.0, 0.08, 0.075, 0.27, 4, 4.4)):
        h = tall * (1 + 0.16 * math.sin(k * t + off))
        s = 0.05 * math.sin((k - 1) * t + off * 2)
        b.tube(m, [(fx + dx, fy + dy, 0.08), (fx + dx - s * 0.4, fy + dy, 0.08 + h * 0.3), (fx + dx + s, fy + dy, 0.08 + h * 0.65), (fx + dx + s * 2.2, fy + dy, 0.08 + h)],
               [wide * 0.6, wide, wide * 0.55, 0.004], world, line=0.012 if m == "ember" else 0)
    for i in range(3):
        k = (p["t"] * 2 + i / 3) % 1
        b.lump("glass", (fx + 0.1 * math.sin(i * 2.4 + k * 5), fy, 0.5 + 0.55 * k), 0.022 * math.sin(math.pi * k) + 0.001, world, line=0)

    # ---- the red flag that shows the way from everywhere in the camp
    b.tube("lutedark", [(0.6, -0.34, 0.0), (0.6, -0.34, 1.98)], [0.026, 0.022], world, line=0.012, seg=10)
    b.lump("gilt", (0.6, -0.34, 2.0), 0.042, world, line=0.01)
    bm = bmesh.new()
    rows = []
    for i in range(15):
        k = i / 14
        half = 0.19 - 0.075 * k
        y = -0.34 + 0.07 * math.sin(math.tau * (k * 0.9) - 2 * t) * k ** 0.6
        z = 1.74 + 0.03 * math.sin(math.tau * k * 0.8 - 2 * t + 1) * k
        rows.append([bm.verts.new((0.61 + 0.5 * k - (0.1 * k ** 6 if j == 0 else 0), -y, z + j * half)) for j in (-1, 0, 1)])
    for c, d in zip(rows, rows[1:]):
        for j in (0, 1):
            bm.faces.new((c[j], d[j], d[j + 1], c[j + 1]))
    sheet_of(b, bm, "flag", world)

    # ---- the book of tales, open on the rug
    book = at_frame(world, (-0.53, 0.5, 0.06), lean=0.32, turn=0.3, scale=0.86)
    for s in (-1, 1):
        half = book @ Matrix.Translation((s * 0.155, 0, 0.02)) @ Matrix.Rotation(-s * 0.14, 4, "Y")
        slab(b, "winedark", half, (0.33, 0.42, 0.03))
        slab(b, "page", half @ Matrix.Translation((-s * 0.008, 0, 0.034)), (0.29, 0.38, 0.045), 0.008)
        for k in range(4):
            slab(b, "lutedark", half @ Matrix.Translation((-s * 0.01, 0.12 - 0.075 * k, 0.059)), (0.2 - 0.05 * (k == 3), 0.016, 0.004), 0, 0)
    slab(b, "gilt", book @ Matrix.Translation((-0.24, 0.11, 0.09)) @ Matrix.Rotation(0.14, 4, "Y"), (0.07, 0.08, 0.006), 0, 0)


def lute(b, frame):
    """Upright in its own frame: the bowl at zero and the neck going up."""
    b.lathe("lute", [(-0.25, 0.03, 0.03, -0.02), (-0.22, 0.13, 0.07, -0.03), (-0.1, 0.215, 0.115, -0.045), (0.05, 0.19, 0.1, -0.04), (0.18, 0.1, 0.06, -0.02), (0.26, 0.045, 0.035, 0)], frame, line=0.016)
    b.lathe("spruce", [(-0.225, 0.03, 0.02, 0.045), (-0.2, 0.115, 0.022, 0.05), (-0.1, 0.19, 0.025, 0.052), (0.04, 0.168, 0.025, 0.052), (0.17, 0.083, 0.022, 0.05), (0.24, 0.03, 0.02, 0.045)], frame, line=0.008)
    disc = lambda m, z, r, y: b.tube(m, [(0, y, z), (0, y + 0.01, z)], [r, r], frame, line=0, seg=22)
    disc("lutedark", 0.02, 0.072, 0.074)
    disc("gilt", 0.02, 0.055, 0.079)
    disc("mouth", 0.02, 0.042, 0.084)
    b.tube("lutedark", [(-0.075, 0.08, -0.135), (0.075, 0.08, -0.135)], [0.016, 0.016], frame, line=0.005)
    b.tube("lutedark", [(0, 0.03, 0.2), (0, 0.03, 0.45), (0, 0.03, 0.7)], [0.036, 0.033, 0.031], frame, line=0.014)
    for z in (0.34, 0.42, 0.5, 0.58, 0.65):
        b.tube("gilt", [(-0.034, 0.058, z), (0.034, 0.058, z)], [0.006, 0.006], frame, line=0)
    # The peg box bends back.
    b.tube("lute", [(0, 0.03, 0.7), (0, -0.02, 0.78), (0, -0.1, 0.86)], [0.045, 0.045, 0.034], frame, line=0.014)
    for z, y in ((0.75, 0.0), (0.81, -0.05)):
        for s in (-1, 1):
            b.tube("spruce", [(s * 0.03, y, z), (s * 0.095, y, z + 0.01)], [0.012, 0.018], frame, line=0.008, seg=8)
    for x in (-0.021, 0, 0.021):
        b.tube("plume", [(x * 1.4, 0.1, -0.135), (x, 0.068, 0.7)], [0.0035, 0.0035], frame, line=0, seg=6)


def note(b, p, size, two):
    """A golden note that floats off the strings."""
    if size < 0.05:
        return
    f = at_frame(Matrix(), p, roll=0.2, scale=size)
    for x in ((-0.5, 0.5) if two else (0,)):
        b.lump("glass", (x, 0, 0), (0.34, 0.12, 0.25), f, Matrix.Rotation(-0.4, 4, "Y"), line=0.1)
        b.tube("glass", [(x + 0.27, 0, 0.05), (x + 0.27, 0, 1.2)], [0.07, 0.07], f, line=0.08, seg=8)
    if two:
        b.tube("glass", [(-0.25, 0, 1.17), (0.8, 0, 1.24)], [0.13, 0.13], f, line=0.08, seg=8)
    else:
        b.tube("glass", [(0.27, 0, 1.2), (0.5, 0, 0.95), (0.62, 0, 0.62)], [0.1, 0.09, 0.02], f, line=0.08, seg=8)


def die(b, p, spin):
    """The twenty-sided die of the side quests, hanging in the air over the hand."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.125)
    o = b.keep(art.add(bm, "amethyst", bevel=0.008, line=0.014), at_frame(Matrix(), p, 0.35, 0.2, spin))
    flat_shade(o)


def quill(p):
    b = Body(0.016)
    b.root = Matrix.Rotation(TURN, 4, "Z")
    camp(b, p)
    up = p["up"]
    body = tip(b.root, (0, 0, 0.45), p["lean"], p["roll"])
    head = Matrix.Translation((0, 0, up)) @ tip(body, (0, 0.06, 1.04), p["nod"], p["tilt"], p["look"])

    # ---- legs in striped hose, and turned-down boots
    for s in (-1, 1):
        tap = p["tap"] if s > 0 else 0
        knee, foot = (s * 0.25, 0.42, 0.53 + 0.03 * tap), (s * 0.27, 0.5, 0.1)
        b.tube("hose", [(s * 0.13, 0.0, 0.5), (s * 0.2, 0.24, 0.55), knee, (s * 0.265, 0.47, 0.32), (s * 0.27, 0.46, 0.18)], [0.13, 0.125, 0.115, 0.09, 0.08])
        b.tube("boots", [(s * 0.266, 0.468, 0.34), (s * 0.27, 0.465, 0.2), (s * 0.27, 0.46, 0.1)], [0.115, 0.1, 0.095])
        b.tube("lutedark", [(s * 0.266, 0.468, 0.37), (s * 0.266, 0.468, 0.31)], [0.13, 0.125])
        shoe = tip(b.root, (s * 0.27, 0.42, 0.06), -0.35 * tap)
        b.lump("boots", (foot[0] + s * 0.01, foot[1] + 0.09, 0.09), (0.1, 0.18, 0.075), shoe)
        b.lump("gilt", (foot[0] + s * 0.01, foot[1] + 0.12, 0.155), (0.04, 0.03, 0.02), shoe, line=0.008)

    # ---- the cloak falls behind over the log, and the doublet
    b.lathe("tealdark", [(0.12, 0.45, 0.2, -0.24), (0.4, 0.42, 0.25, -0.16), (0.75, 0.35, 0.22, -0.09), (0.98, 0.22, 0.15, -0.03)], body, ragged=0.02)
    b.lathe("wine", [(0.4, 0.3, 0.24, 0.02), (0.55, 0.29, 0.245, 0.04), (0.72, 0.275, 0.225, 0.03), (0.9, 0.245, 0.185, 0.0), (1.0, 0.14, 0.13, 0.0)], body)
    b.lathe("lutedark", [(0.52, 0.298, 0.255, 0.04), (0.58, 0.294, 0.252, 0.04)], body, line=0.01)
    for z, y in ((0.66, 0.27), (0.75, 0.25), (0.84, 0.215)):
        b.lump("gilt", (0, y, z), 0.026, body, line=0.007)
    b.lathe("teal", [(0.84, 0.35, 0.25, -0.02), (0.93, 0.29, 0.21, -0.01), (1.02, 0.17, 0.15, 0.0), (1.06, 0.12, 0.12, 0.0)], body)
    b.lathe("gilt", [(0.83, 0.362, 0.262, -0.02), (0.86, 0.352, 0.254, -0.02)], body, line=0.009)
    b.lathe("linen", [(1.02, 0.2, 0.175, 0.01), (1.07, 0.17, 0.155, 0.01)], body, line=0.01, ragged=0.02)

    # ---- the lute, on the lap
    lap = at_frame(b.root, (-0.1, 0.36, 0.7 + up * 0.5), roll=1.08 + p["sway"] * 0.3, lean=-0.12)
    lute(b, lap)

    # ---- arms: slashed puffs at the shoulder, linen to the wrist
    neck = seen(lap, b.root, (0, 0.07, 0.52 + 0.05 * p["fret"]))
    for s, hand, hint in ((-1, p["hand"], p["elbow"]), (1, neck, (0.14, -0.02, -0.16))):
        a = seen(body, b.root, (s * 0.29, 0.0, 0.88))
        arm = b.limb("linen", a, hand, hint, 0.095, 0.062)
        b.lump("wine", arm[1], (0.145, 0.14, 0.14))
        for k in (-1, 0, 1):
            b.lump("gilt", (arm[1][0] + s * 0.02 + 0.062 * k, arm[1][1] + 0.098, arm[1][2] + 0.005), (0.017, 0.045, 0.1), line=0.005)
        b.tube("wine", [arm[5], arm[7]], [0.086, 0.082])
        b.tube("gilt", [arm[7], arm[7].lerp(arm[8], 0.35)], [0.09, 0.088], line=0.009)
        b.lump("face", hand, (0.068, 0.062, 0.062), line=0.013)
        if s > 0:
            # Fingers over the strings.
            for k in range(4):
                q = seen(lap, b.root, (0.0, 0.1, 0.455 + 0.05 * p["fret"] + 0.04 * k))
                b.lump("face", q, (0.02, 0.03, 0.03), line=0.007)
        else:
            # An open palm, or fingers that pluck.
            way = Vector(p["fingers"]).normalized()
            across = way.cross(Vector((0, 1, 0))).normalized()
            for k in range(4):
                off = across * (0.036 * (k - 1.5))
                f0 = Vector(hand) + off + way * 0.03
                b.tube("face", [f0, f0 + way * 0.05 + off * 0.3, f0 + way * (0.095 - 0.012 * abs(k - 1.5)) + off * 0.7 + Vector((0, 0.02, 0))], [0.023, 0.022, 0.017], line=0.008, seg=9)
            thumb = Vector(hand) + across * 0.055
            b.tube("face", [thumb, thumb + across * 0.05 + way * 0.035], [0.024, 0.018], line=0.008, seg=9)

    # ---- head
    b.lump("face", (0, 0.04, 1.24), (0.235, 0.22, 0.23), head)
    for s in (-1, 1):
        b.lump("face", (s * 0.235, 0.03, 1.22), (0.045, 0.04, 0.065), head, line=0.012)
        b.lump("cheek", (s * 0.135, 0.2, 1.155), (0.06, 0.04, 0.045), head, line=0)
        # Long white hair over the ears.
        b.tube("beard", [(s * 0.2, -0.02, 1.36), (s * 0.25, -0.03, 1.2), (s * 0.27 + p["sway"] * 0.03, -0.02, 1.05), (s * 0.24 + p["sway"] * 0.06, 0.02, 0.92)], [0.075, 0.09, 0.075, 0.012], head, line=0.014)
        open_ = p["eyes"]
        b.lump("eyewhite", (s * 0.09, 0.228, 1.262), (0.054, 0.03, 0.06 * open_ + 0.004), head, line=0.009)
        if open_ > 0.4:
            b.lump("iris", (s * 0.086 + 0.006, 0.249, 1.26), (0.033, 0.014, 0.04 * open_), head, line=0)
            b.lump("black", (s * 0.086 + 0.007, 0.257, 1.26), (0.019, 0.011, 0.026 * open_), head, line=0)
            b.lump("eyewhite", (s * 0.086 - 0.006, 0.267, 1.275), (0.009, 0.004, 0.01), head, line=0)
        # Half-moon glasses, low on the nose, and brows like two more moustaches.
        rim = [(s * 0.092 + 0.068 * math.cos(a), 0.275 - 0.02 * abs(math.cos(a)), 1.225 + 0.058 * math.sin(a)) for a in (math.pi * (1 + k / 8) for k in range(9))]
        b.tube("gilt", rim + [rim[0]], [0.0075] * 10, head, line=0.004, seg=8)
        lift = p["brow"] * 0.035
        b.tube("beard", [(s * 0.035, 0.258, 1.358 + lift), (s * 0.1, 0.262, 1.37 + lift), (s * 0.17, 0.225, 1.335 + lift * 0.7), (s * 0.235, 0.18, 1.275 + lift * 0.4)], [0.024, 0.036, 0.03, 0.006], head, line=0.01)
    b.tube("gilt", [(-0.028, 0.285, 1.222), (0, 0.295, 1.23), (0.028, 0.285, 1.222)], [0.0075] * 3, head, line=0.004, seg=8)
    b.tube("face", [(0, 0.24, 1.27), (0, 0.285, 1.225), (0, 0.29, 1.19)], [0.026, 0.042, 0.05], head, line=0.01)
    b.lump("cheek", (0, 0.31, 1.183), (0.05, 0.036, 0.042), head, line=0)
    # The beard, in locks that swing after the head, and gathered in a ring.
    talk = p["talk"]
    b.lump("beard", (0, 0.1, 1.08 - 0.03 * talk), (0.2, 0.15, 0.13), head)
    for x, y, z, w, long in ((-0.16, 0.13, 1.14, 0.075, 0.3), (0.16, 0.13, 1.14, 0.075, 0.3), (-0.085, 0.19, 1.07, 0.085, 0.42), (0.085, 0.19, 1.07, 0.085, 0.42), (0, 0.21, 1.05, 0.095, 0.53)):
        z -= 0.035 * talk
        lock = [(x * (1 - 0.5 * t) + p["sway"] * 0.12 * t * t, y + 0.12 * math.sin(t * 2.2), z - long * t) for t in (i / 7 for i in range(8))]
        b.tube("beard", lock, [w * k for k in (0.7, 1.0, 1.05, 1.0, 0.86, 0.66, 0.42, 0.06)], head, line=0.013)
    for dx in (-0.05, 0.045):
        b.tube("bearddark", [(dx, 0.3, 1.0), (dx * 0.9 + p["sway"] * 0.02, 0.335, 0.86), (dx * 0.5 + p["sway"] * 0.05, 0.345, 0.74)], [0.006, 0.01, 0.003], head, line=0, seg=8)
    b.tube("gilt", [(p["sway"] * 0.06, 0.315, 0.7), (p["sway"] * 0.068, 0.312, 0.655)], [0.072, 0.066], head, line=0.01)
    if talk > 0.05:
        b.lump("mouth", (0, 0.285, 1.1 - 0.018 * talk), (0.062, 0.03, 0.012 + 0.04 * talk), head, line=0.009)
        b.lump("cheek", (0, 0.302, 1.075 - 0.03 * talk), (0.034, 0.016, 0.012 + 0.008 * talk), head, line=0)
    else:
        b.tube("mouth", [(-0.055, 0.292, 1.107), (0, 0.302, 1.09), (0.055, 0.292, 1.107)], [0.005, 0.011, 0.005], head, line=0)
    for s in (-1, 1):
        b.tube("beard", [(s * 0.008, 0.31, 1.148), (s * 0.085, 0.3, 1.135), (s * 0.165, 0.235, 1.115), (s * 0.235, 0.18, 1.17 + 0.02 * talk)], [0.03, 0.05, 0.034, 0.006], head, line=0.011)

    # ---- a bard's hat: a broad brim, a soft crown and the feather that gave Quill the name
    hat = tip(head, (0, 0, 1.4), -0.2, -0.13)
    b.lathe("tealdark", [(1.385, 0.24, 0.22, 0.0), (1.4, 0.4, 0.36, 0.0), (1.425, 0.425, 0.385, 0.0), (1.44, 0.41, 0.37, 0.0), (1.42, 0.24, 0.22, 0.0)], hat, seg=36)
    b.lathe("teal", [(1.436, 0.4, 0.36, 0.0), (1.45, 0.3, 0.27, 0.0), (1.455, 0.2, 0.18, 0.0)], hat, line=0, seg=36)
    b.lathe("teal", [(1.42, 0.25, 0.235, 0.0), (1.53, 0.265, 0.25, 0.0), (1.63, 0.235, 0.22, -0.02), (1.69, 0.13, 0.12, -0.05), (1.705, 0.03, 0.03, -0.06)], hat)
    b.lathe("wine", [(1.435, 0.264, 0.248, 0.0), (1.5, 0.272, 0.256, 0.0)], hat, line=0.009)
    b.tube("gilt", [(-0.17, 0.2, 1.47), (-0.175, 0.225, 1.47)], [0.055, 0.05], hat, line=0.009, seg=18)
    b.lump("ruby", (-0.177, 0.232, 1.47), (0.03, 0.016, 0.03), hat, line=0.005)
    # The feather is a broad flat blade with nicks in it, bending with the head.
    wave = p["sway"] * 0.09
    spine = [Vector((-0.19 - 0.34 * t - 0.16 * t * t - wave * t * t, 0.13 - 0.2 * t, 1.47 + 0.62 * t - 0.33 * t ** 3)) for t in (i / 24 for i in range(25))]
    bm = bmesh.new()
    left, right = [], []
    for i, q in enumerate(spine):
        t = i / 24
        d = (spine[min(i + 1, 24)] - spine[max(i - 1, 0)]).normalized()
        n = Vector((-d.z, 0, d.x)).normalized()
        w = 0.105 * math.sin(math.pi * min(1, 0.06 + t * 0.94) ** 0.8) ** 0.7 + 0.004
        nick = lambda k: 0.7 if i in k else 1
        for side, k, out in ((1, (9, 16), left), (-1, (12, 19), right)):
            e = q + n * (side * w * nick(k)) - d * 0.03
            out.append((bm.verts.new((e.x, -(e.y - 0.02), e.z)), bm.verts.new((q.x, -(q.y + 0.015), q.z))))
    for out in (left, right):
        for (a, c), (e, g) in zip(out, out[1:]):
            bm.faces.new((a, c, g, e))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    sheet_of(b, bm, "plume", hat)
    b.tube("plumetip", [tuple(q + Vector((0, 0.03, 0))) for q in spine[::4]], [0.014, 0.013, 0.012, 0.01, 0.008, 0.006, 0.003], hat, line=0.004, seg=8)

    # ---- what floats in the air
    for k, (x, y, z, size) in enumerate(p["notes"]):
        note(b, (x, y, z), size, k % 2 == 0)
    if p["die"]:
        x, y, z = p["hand"]
        at = b.root @ Vector((x - 0.02, -(y + 0.04), z + 0.3 + 0.03 * math.sin(p["t"] * 2 * math.tau)))
        die(b, (at.x, -at.y, at.z), p["t"] * math.tau)
        for i in range(5):
            a = p["t"] * math.tau * 2 + i / 5 * math.tau
            size = 0.02 + 0.008 * math.sin(3 * a)
            b.lump("glass", (at.x + 0.21 * math.cos(a), -at.y + 0.1 * math.sin(a), at.z + 0.07 * math.sin(a + i)), size, Matrix(), line=0)


# How far the mouth is open while the tale is told, and where Quill looks: at you, at the fire, at you.
TALK = (0.2, 0.9, 0.4, 0.8, 0.1, 0, 0.7, 1, 0.5, 0.9, 0.3, 0, 0.6, 1, 0.4, 0)


def play_pose(i):
    t = i / FRAMES
    a = t * math.tau
    strum = math.sin(4 * a)
    notes = []
    for k in range(3):
        f = (t + k / 3) % 1
        notes.append((-0.52 - 0.1 * math.sin(f * 7 + k), 0.4, 0.95 + 0.75 * f, 0.105 * math.sin(math.pi * f) ** 0.6))
    return dict(t=t, up=0.01 * math.sin(2 * a), lean=0.05, roll=0.025 * math.sin(a), nod=0.1 + 0.03 * math.sin(2 * a), tilt=0.075 * math.sin(a), look=0.1 * math.sin(a + 0.6),
                sway=math.sin(a - 0.8), tap=max(0, math.sin(2 * a)), eyes={5: 0.4, 6: 0, 7: 0, 8: 0, 9: 0.4}.get(i, 1), brow=0.3 + 0.3 * math.sin(a), talk=0,
                fret=(-1, -1, 0.4, 0.4)[i // 4], hand=(-0.18 + 0.03 * strum, 0.53, 0.68 + 0.07 * strum), elbow=(-0.2, -0.05, -0.1), fingers=(0.75, 0.1, -0.7), notes=notes, die=False)


def tell_pose(i):
    t = i / FRAMES
    a = t * math.tau
    return dict(t=t, up=0.008 * math.sin(2 * a), lean=0.1 + 0.04 * math.sin(a), roll=-0.03 * math.cos(a), nod=0.02 + 0.05 * math.sin(2 * a), tilt=-0.06 + 0.06 * math.sin(a),
                look=-0.2 - 0.22 * math.cos(a), sway=math.sin(2 * a - 0.8) * 0.7, tap=0, eyes={11: 0.4, 12: 0, 13: 0.5}.get(i, 1.08), brow=0.6 + 0.6 * math.sin(a), talk=TALK[i],
                fret=0, hand=(-0.6 + 0.05 * math.cos(a), 0.34, 1.02 + 0.05 * math.sin(a)), elbow=(-0.1, 0.02, -0.18), fingers=(-0.45, 0.25, 0.85), notes=[], die=True)


def shot(view, pose, tmp):
    sc = art.stage()
    sc.cycles.samples = 24
    quill(pose)
    # A warm light from the fire.
    lamp = bpy.data.objects.new("fire", bpy.data.lights.new("fire", "POINT"))
    lamp.data.energy, lamp.data.color, lamp.data.shadow_soft_size = 14 + 3 * math.sin(pose["t"] * 4 * math.tau), (1, 0.55, 0.2), 0.2
    lamp.location = (0.8, -0.58, 0.55)
    sc.collection.objects.link(lamp)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.rotation_euler = VIEW.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    c = CAMERAS[view]
    turned = cam.rotation_euler.to_matrix()
    cam.location = turned @ Vector((c["at"][0], (turned.transposed() @ Vector((0, 0, c["at"][1]))).y, 8))
    w, h = c["size"]
    # Blender measures the longer side.
    cam.data.ortho_scale = c["wide"] * max(1, h / w)
    sc.render.resolution_x, sc.render.resolution_y = w * 2, h * 2
    art.snap(sc, Path(tmp) / "f.png")
    # Shrunk with the colour weighed by how solid it is, so the edges stay clean.
    return Image.open(Path(tmp) / "f.png").convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")


SHEETS = {"camp": ("quill", (play_pose, tell_pose)), "face": ("quill-face", (tell_pose,))}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for view in args or SHEETS:
            name, poses = SHEETS[view]
            w, h = CAMERAS[view]["size"]
            sheet = Image.new("RGBA", (w * COLS, h * len(poses) * FRAMES // COLS))
            for p, pose in enumerate(poses):
                for i in range(0, FRAMES, STEP):
                    n = p * FRAMES + i
                    sheet.paste(shot(view, pose(i), tmp), (n % COLS * w, n // COLS * h))
            sheet.save(OUT / f"{name}.webp", quality=88, method=6)
            if view == "face":
                # The hat, the face and the beard only: the strip shows it very small.
                sheet.crop((60, 40, 320, 300)).resize((160, 160), Image.LANCZOS).save(OUT / "quill-still.webp", quality=90, method=6)
            print(name, sheet.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
