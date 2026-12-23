"""Draws the goblin and the giant, frame by frame, into sheets like those of scripts/animate-characters.py.

  blender -b --factory-startup -P scripts/build-monsters.py -- [--out assets/game/anim] [--still] [name ...]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-monsters.py -- ...`).
A sheet has the rows idle, walk, chop and attack; monsters never chop, so that row is empty. Each monster also
gets a small picture of its face, `<name>-face.webp`, for the red markers. `--still` draws one frame of each row.

Points are (right in the picture, toward the viewer, up) with the feet at zero, before the monster is turned.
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
spec = importlib.util.spec_from_file_location("art", HERE / "build-art.py")
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)

OUT = HERE.parent / "assets/game/anim"
if "--out" in args:
    i = args.index("--out")
    OUT = Path(args[i + 1]).resolve()
    del args[i:i + 2]
STILL = "--still" in args
args = [a for a in args if a != "--still"]

FRAME = 256
COLS = 8
# In a frame of 512, the feet stand on this line and a painting is this tall. The same as the painted characters.
FEET, TALL = 478, 356
VIEW = Vector((0, -1, 0.3)).normalized()
TURN = 0.5

art.C.update(
    gob="#8CC63F", gobdark="#5F9A2C", gobear="#D98A6A", tunic="#C8452F", tunicdark="#8E2C22", pot="#7F8DA0", potdark="#566274",
    spoon="#D9A05B", eyewhite="#FFFDF2", eyegold="#FFD23A", tooth="#FFF6DC", mouth="#5A1F1C", patch="#3E8FB8",
    giant="#E3A071", giantdark="#C47C50", beard="#D9591F", bearddark="#A83E14", hide="#8A5E3A", hidespot="#5E3D25", hidefur="#E8D3A6",
    bronze="#D79A32", trunk="#7A4A2A", ring="#E3B97C", needle="#3F8F3A", boot="#5B3A24", eyeblue="#2F6FB0",
)


def smooth(rows, steps=4):
    """Rows of numbers with a soft curve through them, so few points still make a round outline."""
    out = []
    for i in range(len(rows) - 1):
        a, b, c, d = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(len(rows) - 1, i + 2)]
        for k in range(steps):
            t = k / steps
            out.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)
                             for p, q, r, s in zip(a, b, c, d)))
    return out + [tuple(rows[-1])]


class Body:
    """Keeps the parts of a monster, each hung on a frame that can lean and turn."""

    def __init__(self, line):
        self.line = line
        self.root = Matrix.Rotation(TURN, 4, "Z")
        self.count = 0

    def keep(self, o, frame):
        # The paint follows the name, so a part keeps its shade from frame to frame.
        self.count += 1
        o.name = f"part-{self.count}"
        for p in o.data.polygons:
            p.use_smooth = True
        o.matrix_world = frame @ o.matrix_world
        return o

    def lump(self, m, p, r, frame=None, tilt=None, line=None):
        r = (r,) * 3 if isinstance(r, (int, float)) else r
        line = self.line if line is None else line
        o = art.ball(m, 0, 0, 0, 1, line=line / max(r))
        o.matrix_world = Matrix.Translation((p[0], -p[1], p[2])) @ (tilt or Matrix()) @ Matrix.Diagonal((r[0], r[1], r[2], 1))
        return self.keep(o, frame or self.root)

    def tube(self, m, points, radii, frame=None, line=None, seg=14):
        """One smooth tapering piece through the points."""
        rows = [(*p, r) for p, r in zip(points, radii)]
        if len(rows) > 2:
            rows = smooth(rows)
        pts, radii = [Vector((x, -y, z)) for x, y, z, _ in rows], [max(0.003, r) for *_, r in rows]
        bm = bmesh.new()
        loops, across = [], None
        for i, p in enumerate(pts):
            way = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            across = way.orthogonal() if across is None else across
            across = (across - way * across.dot(way)).normalized()
            other = way.cross(across)
            loops.append([bm.verts.new(p + (across * math.cos(a) + other * math.sin(a)) * radii[i])
                          for a in (j * math.tau / seg for j in range(seg))])
        self.skin(bm, loops)
        return self.keep(art.add(bm, m, bevel=0, line=self.line if line is None else line), frame or self.root)

    def lathe(self, m, rings, frame=None, line=None, seg=28, ragged=0.0):
        """A body of ovals: (height, half width, half depth, shift toward the viewer). `ragged` cuts its hem into tatters."""
        bm = bmesh.new()
        loops = []
        if len(rings) > 2:
            rings = smooth(rings, 3)
        for k, (h, rx, ry, f) in enumerate(rings):
            loops.append([bm.verts.new((rx * math.cos(a), -(ry * math.sin(a) + f), h + (ragged * math.cos(a * 9) if k == 0 else 0)))
                          for a in (i * math.tau / seg for i in range(seg))])
        self.skin(bm, loops)
        return self.keep(art.add(bm, m, bevel=0, line=self.line if line is None else line), frame or self.root)

    @staticmethod
    def skin(bm, loops):
        n = len(loops[0])
        for a, b in zip(loops, loops[1:]):
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])

    def limb(self, m, a, b, hint, r0, r1, bend=0.5):
        """An arm or a leg from a to b, whose elbow or knee is pushed toward `hint`."""
        a, b, hint = Vector(a), Vector(b), Vector(hint)
        mid = a.lerp(b, bend) + hint
        n = 9
        pts = []
        for i in range(n):
            t = i / (n - 1)
            pts.append(a * (1 - t) ** 2 + (mid * 2 - (a + b) / 2) * 2 * t * (1 - t) + b * t * t)
        self.tube(m, pts, [r0 + (r1 - r0) * i / (n - 1) for i in range(n)])
        return pts


def tip(frame, at, lean=0.0, roll=0.0, turn=0.0):
    """A frame that leans toward the viewer, rolls to the right of the picture and turns, about a point."""
    p = Vector((at[0], -at[1], at[2]))
    return (frame @ Matrix.Translation(p) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(roll, 4, "Y") @ Matrix.Rotation(lean, 4, "X")
            @ Matrix.Translation(-p))


def seen(frame, root, p):
    """A point of a frame, given in the frame of the root."""
    q = root.inverted() @ frame @ Vector((p[0], -p[1], p[2]))
    return (q.x, -q.y, q.z)


def held(b, hand, way, frame=None):
    """Points along a thing held in the hand: `at(along, side)`."""
    way = Vector(way).normalized()
    side = way.cross(Vector((0, 1, 0))).normalized()
    return lambda along, off=0.0, fwd=0.0: tuple(Vector(hand) + way * along + side * off + Vector((0, fwd, 0)))


def goblin(p):
    """Small, quick and pleased with itself, with a cooking pot for a helmet and a spoon for a club."""
    b = Body(0.02)
    up = p["up"]
    body = tip(b.root, (0, 0, 0.42), p["lean"], p["roll"])
    body = Matrix.Translation((0, 0, up)) @ body
    head = tip(body, (0, 0.05, 0.86), p["nod"], -p["roll"] * 0.5, p["look"])

    for s, (swing, lift) in zip((-1, 1), p["legs"]):
        hip = (s * 0.13, 0, 0.42 + up)
        foot = (s * 0.17, 0.02 + swing, 0.07 + lift)
        b.limb("gob", hip, foot, (s * 0.03, 0.05 + lift * 0.4, 0.02), 0.085, 0.06)
        b.lump("gobdark", (foot[0] + s * 0.02, foot[1] + 0.09, foot[2] - 0.01), (0.09, 0.17, 0.062))
        for t in (-1, 0, 1):
            b.lump("gob", (foot[0] + s * 0.02 + t * 0.05, foot[1] + 0.235, foot[2] - 0.012), 0.035, line=0.01)

    # A sack for a tunic, tied with rope and patched.
    b.lathe("tunic", [(0.3, 0.27, 0.23, 0), (0.42, 0.25, 0.215, 0.01), (0.56, 0.235, 0.2, 0.01), (0.7, 0.19, 0.165, 0), (0.79, 0.1, 0.1, 0)], body, ragged=0.028)
    b.lathe("rope", [(0.44, 0.26, 0.225, 0.01), (0.49, 0.257, 0.222, 0.01)], body, line=0.012)
    b.lump("rope", (0.07, 0.235, 0.46), (0.045, 0.03, 0.04), body, line=0.01)
    b.tube("rope", [(0.07, 0.24, 0.45), (0.09, 0.255, 0.38), (0.08, 0.25, 0.32)], [0.018, 0.017, 0.02], body, line=0.01)
    b.lump("patch", (-0.1, 0.185, 0.61), (0.065, 0.03, 0.06), body, line=0.01)
    # A bag of other people's coins on its hip.
    b.lump("sack", (-0.27, 0.06, 0.38), (0.1, 0.09, 0.12), body)
    b.lump("gold", (-0.28, 0.12, 0.48), (0.045, 0.02, 0.045), body, line=0.01)

    # ---- head
    b.lump("gob", (0, 0.02, 1.02), (0.31, 0.27, 0.235), head)
    b.lump("gob", (0, 0.09, 0.91), (0.235, 0.2, 0.13), head)
    flick = p["ears"]
    for s in (-1, 1):
        ear = [(s * 0.26, 0.0, 1.03), (s * 0.4, 0.0, 1.08 + flick * 0.03), (s * 0.55, -0.02, 1.15 + flick * 0.08), (s * 0.7, -0.05, 1.17 + flick * 0.16)]
        b.tube("gob", ear, [0.1, 0.12, 0.075, 0.008], head)
        b.tube("gobear", [(x, y + 0.055, z) for x, y, z in ear[:3]] + [(s * 0.62, 0.0, 1.17 + flick * 0.11)], [0.04, 0.078, 0.042, 0.006], head, line=0)
        b.lump("eyewhite", (s * 0.125, 0.235, 1.06), (0.1, 0.07, 0.1), head, line=0.012)
        b.lump("eyegold", (s * 0.12 + 0.012, 0.287, 1.055), (0.06, 0.03, 0.065), head, line=0.006)
        b.lump("black", (s * 0.115 + 0.018, 0.31, 1.055), (0.026, 0.016, 0.042), head, line=0)
        b.lump("eyewhite", (s * 0.115 - 0.008, 0.324, 1.085), (0.013, 0.006, 0.014), head, line=0)
        b.tube("gobdark", [(s * 0.03, 0.31, 1.105 - p["cross"] * 0.03), (s * 0.13, 0.31, 1.15), (s * 0.23, 0.24, 1.165 + p["cross"] * 0.02)], [0.02, 0.028, 0.014], head, line=0.01)
    b.tube("gob", [(0, 0.24, 1.02), (0.0, 0.36, 0.985), (0.01, 0.45, 0.945)], [0.06, 0.056, 0.026], head)
    # The grin, wider when it strikes.
    grin = p["grin"]
    b.tube("mouth", [(-0.16, 0.235, 0.935), (-0.08, 0.283, 0.885 - grin * 0.02), (0.02, 0.298, 0.872 - grin * 0.03), (0.12, 0.275, 0.895 - grin * 0.02), (0.19, 0.215, 0.95)],
           [0.012, 0.024 + grin * 0.02, 0.028 + grin * 0.028, 0.024 + grin * 0.02, 0.01], head, line=0.008)
    for x, z, tall in ((-0.07, 0.905, 0.05), (0.03, 0.85, -0.05), (0.11, 0.905, 0.045)):
        b.tube("tooth", [(x, 0.3, z), (x, 0.31, z - tall)], [0.02, 0.004], head, line=0.006, seg=8)
    # The pot, worn a little crooked.
    pot = tip(head, (0, 0, 1.15), -0.1, 0.13)
    b.lathe("pot", [(1.15, 0.275, 0.26, 0), (1.27, 0.285, 0.27, 0), (1.39, 0.265, 0.25, 0), (1.43, 0.2, 0.19, 0)], pot)
    b.lathe("potdark", [(1.13, 0.3, 0.285, 0), (1.175, 0.3, 0.285, 0)], pot)
    for s in (-1, 1):
        b.tube("potdark", [(s * 0.27, 0.02, 1.33), (s * 0.37, 0.03, 1.35), (s * 0.37, 0.03, 1.26), (s * 0.27, 0.02, 1.25)], [0.024] * 4, pot, line=0.012, seg=10)
    b.lump("potdark", (0.12, 0.255, 1.3), (0.04, 0.02, 0.035), pot, line=0)

    # ---- arms
    left = seen(body, b.root, (-0.2, 0.02, 0.69))
    right = seen(body, b.root, (0.2, 0.02, 0.69))
    b.limb("gob", left, p["left"], (-0.07, 0, -0.03), 0.06, 0.05)
    b.lump("gob", p["left"], (0.07, 0.07, 0.065))
    b.limb("gob", right, p["hand"], (0.07, 0, -0.05), 0.06, 0.05)
    at = held(b, p["hand"], p["way"])
    b.tube("spoon", [at(-0.16), at(0.1), at(0.42)], [0.03, 0.026, 0.03], line=0.016)
    b.tube("spoon", [at(0.36), at(0.44), at(0.55), at(0.66), at(0.72)], [0.028, 0.085, 0.115, 0.09, 0.02], line=0.018)
    b.tube("trunk", [at(0.47, 0, 0.09), at(0.56, 0, 0.11), at(0.64, 0, 0.09)], [0.03, 0.058, 0.03], line=0)
    b.lump("gob", p["hand"], (0.075, 0.075, 0.07))


def giant(p):
    """A hill giant: a mountain of shoulders, a small head behind a great beard, and a whole pine for a club."""
    b = Body(0.028)
    up = p["up"]
    body = Matrix.Translation((0, 0, up)) @ tip(b.root, (0, 0, 0.75), p["lean"], p["roll"])
    head = tip(body, (0, 0.12, 2.0), p["nod"], -p["roll"] * 0.6, p["look"])

    for s, (swing, lift) in zip((-1, 1), p["legs"]):
        hip = (s * 0.3, 0, 0.78 + up)
        foot = (s * 0.36, swing, 0.16 + lift)
        b.limb("giant", hip, foot, (s * 0.03, 0.06 + lift * 0.5, 0), 0.25, 0.19)
        way = Vector(foot) - Vector(hip)
        shin = [tuple(Vector(hip) + way * t) for t in (0.62, 0.8, 1.0)]
        b.tube("boot", shin, [0.225, 0.225, 0.21])
        b.lump("hidefur", shin[0], (0.255, 0.25, 0.085))
        b.lump("boot", (foot[0] + s * 0.03, foot[1] + 0.13, foot[2] - 0.04), (0.23, 0.33, 0.14))

    # A hide tied over one shoulder, with a fur hem and a broad belt.
    b.lathe("hide", [(0.58, 0.63, 0.5, 0.02), (0.8, 0.66, 0.55, 0.06), (1.02, 0.68, 0.58, 0.08), (1.3, 0.68, 0.54, 0.05), (1.55, 0.7, 0.48, 0), (1.76, 0.6, 0.38, -0.02),
                     (1.92, 0.34, 0.26, 0), (1.98, 0.2, 0.18, 0)], body, ragged=0.05)
    for i in range(14):
        a = math.pi * (i / 13 * 1.3 - 0.15)
        b.lump("hidefur", (0.64 * math.cos(a), 0.02 + 0.51 * math.sin(a), 0.6 + 0.03 * math.sin(i * 2.4)), (0.1, 0.07, 0.09), body, line=0.018)
    for x, y, z, r in ((-0.42, 0.42, 1.3, 0.08), (0.46, 0.38, 0.86, 0.09), (-0.3, 0.52, 0.8, 0.07), (0.5, 0.34, 1.42, 0.07), (-0.55, 0.26, 1.05, 0.06)):
        b.lump("hidespot", (x, y, z), (r, 0.05, r * 0.8), body, line=0)
    b.lathe("boot", [(0.93, 0.695, 0.6, 0.075), (1.09, 0.695, 0.595, 0.07)], body)
    b.lump("bronze", (0, 0.67, 1.01), (0.17, 0.05, 0.14), body)
    b.lump("boot", (0, 0.71, 1.01), (0.08, 0.03, 0.06), body, line=0.012)
    # The bare shoulder, and the fur on the other.
    b.lump("giant", (0.56, 0, 1.68), (0.29, 0.29, 0.27), body)
    b.lump("giant", (0.3, 0.3, 1.62), (0.27, 0.15, 0.2), body, line=0)
    b.lump("giant", (-0.56, 0, 1.68), (0.27, 0.27, 0.25), body)
    for i in range(8):
        a = i / 7 * math.pi * 1.1 - 0.15
        b.lump("hidefur", (-0.5 - 0.14 * math.cos(a), 0.27 * math.sin(a) + 0.02, 1.84 - 0.05 * (i % 2)), (0.14, 0.12, 0.1), body, line=0.018)

    # ---- head
    b.lump("giant", (0, 0.1, 2.2), (0.27, 0.26, 0.28), head)
    b.lump("giantdark", (0, 0.3, 2.31), (0.2, 0.08, 0.055), head, line=0.01)
    for s in (-1, 1):
        b.lump("giant", (s * 0.285, 0.06, 2.18), (0.06, 0.05, 0.09), head)
        b.lump("bronze", (s * 0.31, 0.08, 2.08), (0.035, 0.035, 0.045), head, line=0.012)
        b.lump("eyewhite", (s * 0.105, 0.335, 2.235), (0.065, 0.035, 0.055), head, line=0.01)
        b.lump("eyeblue", (s * 0.1 + 0.01, 0.363, 2.232), (0.034, 0.016, 0.036), head, line=0)
        b.lump("black", (s * 0.1 + 0.012, 0.375, 2.232), (0.017, 0.01, 0.02), head, line=0)
        b.tube("bearddark", [(s * 0.025, 0.4, 2.29 - 0.02 * p["cross"]), (s * 0.12, 0.395, 2.335), (s * 0.23, 0.31, 2.31 + 0.02 * p["cross"])], [0.034, 0.05, 0.024], head, line=0.014)
        # Hair at the sides only.
        for i in range(3):
            b.lump("beard", (s * (0.255 - 0.01 * i), -0.02 - 0.05 * i, 2.3 - 0.1 * i), (0.085, 0.12, 0.09), head, line=0.018)
    b.lump("giantdark", (0.0, 0.42, 2.17), (0.085, 0.085, 0.08), head, line=0.016)
    # The beard: locks that swing after the head.
    sway = p["sway"]
    for x, y, z, w, long in ((-0.24, 0.24, 2.07, 0.1, 0.36), (0.24, 0.24, 2.07, 0.1, 0.36), (-0.13, 0.33, 2.0, 0.12, 0.56), (0.13, 0.33, 2.0, 0.12, 0.56), (0, 0.36, 1.98, 0.14, 0.74)):
        lock = [(x * (1 - 0.35 * t) + sway * 0.12 * t * t, y + 0.2 * math.sin(t * 2.0), z - long * t) for t in (i / 7 for i in range(8))]
        b.tube("beard", lock, [w * k for k in (0.75, 1.0, 1.08, 1.05, 0.95, 0.75, 0.48, 0.08)], head, line=0.022)
    b.tube("bronze", [(sway * 0.05, 0.545, 1.56), (sway * 0.06, 0.545, 1.49)], [0.115, 0.105], head, line=0.016)
    for s in (-1, 1):
        b.tube("beard", [(s * 0.02, 0.44, 2.1), (s * 0.13, 0.42, 2.07), (s * 0.25, 0.34, 1.99), (s * 0.3, 0.3, 1.96)], [0.055, 0.075, 0.05, 0.01], head, line=0.016)
    if p["roar"]:
        b.lump("mouth", (0, 0.45, 2.045), (0.085, 0.05, 0.03 + 0.05 * p["roar"]), head, line=0.012)

    # ---- arms, as thick as trunks
    left = seen(body, b.root, (-0.62, 0.02, 1.66))
    right = seen(body, b.root, (0.62, 0.02, 1.66))
    for s, a, c in ((-1, left, p["left"]), (1, right, p["hand"])):
        arm = b.limb("giant", a, c, (s * 0.12, -0.02, -0.04), 0.2, 0.165)
        b.tube("boot", arm[5:8], [0.205, 0.2, 0.195])
    b.lump("giant", p["left"], (0.2, 0.2, 0.19))
    at = held(b, p["hand"], p["way"])
    b.tube("trunk", [at(-0.34), at(0.0), at(0.4), at(0.85), at(1.12)], [0.085, 0.095, 0.14, 0.2, 0.215])
    b.tube("ring", [at(1.12), at(1.15)], [0.185, 0.18], line=0)
    b.tube("trunk", [at(1.14), at(1.165)], [0.1, 0.095], line=0)
    for along, off in ((0.55, 0.13), (0.8, -0.19), (0.98, 0.2)):
        s = 1 if off > 0 else -1
        b.tube("trunk", [at(along, off * 0.7), at(along + 0.09, off + s * 0.12)], [0.055, 0.035], line=0.018)
        for k in (-1, 0, 1):
            b.tube("needle", [at(along + 0.08, off + s * 0.1), at(along + 0.16 + 0.05 * k, off + s * 0.24, 0.08 * k)], [0.05, 0.006], line=0.014, seg=8)
    b.lump("giant", p["hand"], (0.215, 0.215, 0.2))


def between(a, b, t):
    if isinstance(a, tuple):
        return tuple(between(x, y, t) for x, y in zip(a, b))
    return a + (b - a) * t


GOBLIN = dict(up=0, lean=0.12, roll=0, nod=0, look=0, legs=((0, 0), (0, 0)), ears=0, cross=0.3, grin=0.2, left=(-0.36, 0.16, 0.5),
              hand=(0.42, 0.18, 0.56), way=(0.35, 0.1, 1))
GIANT = dict(up=0, lean=0.06, roll=0, nod=0, look=0, legs=((0, 0), (0, 0)), sway=0, cross=0.5, roar=0, left=(-0.92, 0.18, 0.92),
             hand=(0.95, 0.22, 1.0), way=(0.5, 0.05, 1))


def goblin_pose(action, i):
    if action == "idle":
        s = math.sin(i / 6 * math.tau)
        look = (0, 0.1, 0.25, 0.2, -0.2, -0.15)[i]
        return dict(GOBLIN, up=0.012 * s, look=look, ears=(0, 0.2, 1, 0.1, 0, 0.6)[i], hand=(0.42, 0.18, 0.56 + 0.02 * s), left=(-0.36, 0.16, 0.5 + 0.02 * s))
    if action == "walk":
        t = i / 8 * math.tau
        k = math.sin(t)
        legs = tuple((0.26 * math.sin(a), 0.17 * max(0, math.cos(a))) for a in (t, t + math.pi))
        return dict(GOBLIN, up=0.07 * abs(math.cos(t)), lean=0.34, roll=0.05 * k, nod=-0.18, legs=legs, ears=-0.6 + 0.9 * abs(math.cos(t)), grin=0.5,
                    left=(-0.38, 0.12 - 0.24 * k, 0.62), hand=(0.42, 0.2 + 0.2 * k, 0.62), way=(0.55, 0.1 + 0.3 * k, 0.9))
    wind = [
        dict(up=0.0, lean=0.02, roll=-0.06, hand=(0.46, 0.05, 0.85), way=(0.1, -0.1, 1), left=(-0.4, 0.2, 0.62)),
        dict(up=0.06, lean=-0.1, roll=-0.16, hand=(0.3, 0.0, 1.2), way=(-0.45, -0.3, 1), left=(-0.42, 0.3, 0.75), ears=1, legs=((0, 0.05), (0.02, 0.08))),
        dict(up=0.15, lean=-0.14, roll=-0.2, hand=(0.26, 0.0, 1.27), way=(-0.7, -0.3, 0.9), left=(-0.42, 0.34, 0.85), ears=1, legs=((-0.05, 0.14), (0.05, 0.17))),
        dict(up=0.1, lean=0.25, roll=0.14, hand=(0.42, 0.34, 0.98), way=(0.45, 0.6, 0.6), left=(-0.42, 0.05, 0.75), ears=-0.4, legs=((-0.1, 0.06), (0.12, 0.08))),
        dict(up=-0.05, lean=0.5, roll=0.28, hand=(0.42, 0.42, 0.52), way=(0.22, 0.7, -0.5), left=(-0.44, -0.05, 0.7), ears=-1, legs=((-0.12, 0), (0.14, 0))),
        dict(up=-0.01, lean=0.3, roll=0.14, hand=(0.42, 0.32, 0.5), way=(0.4, 0.7, 0.2), left=(-0.4, 0.08, 0.58), ears=0.3, legs=((-0.05, 0), (0.06, 0))),
    ][i]
    return dict(GOBLIN, **{"grin": 1, "cross": 1, **wind})


def giant_pose(action, i):
    if action == "idle":
        s = math.sin(i / 6 * math.tau)
        return dict(GIANT, up=0.018 * s, look=0.12 * math.sin(i / 6 * math.tau - 1), nod=0.03 * s, sway=0.5 * math.sin(i / 6 * math.tau - 0.8),
                    left=(-0.92, 0.18, 0.92 + 0.03 * s), hand=(0.95, 0.22, 1.0 + 0.03 * s))
    if action == "walk":
        t = i / 8 * math.tau
        k = math.sin(t)
        legs = tuple((0.34 * math.sin(a), 0.2 * max(0, math.cos(a))) for a in (t, t + math.pi))
        return dict(GIANT, up=0.06 * abs(math.cos(t)), lean=0.16, roll=0.075 * math.cos(t), nod=-0.05, legs=legs, sway=math.cos(t - 0.7),
                    left=(-0.9, 0.16 - 0.34 * k, 0.98), hand=(0.92, 0.24 + 0.26 * k, 1.06), way=(0.6, 0.1, 0.95))
    wind = [
        dict(lean=0.0, roll=-0.05, hand=(0.98, 0.1, 1.4), way=(0.2, 0, 1), left=(-0.95, 0.25, 1.0)),
        dict(up=0.03, lean=-0.1, roll=-0.13, hand=(0.75, 0.0, 2.05), way=(-0.35, -0.2, 0.9), left=(-0.98, 0.35, 1.15), roar=0.6, sway=-0.6),
        dict(up=0.05, lean=-0.14, roll=-0.17, hand=(0.66, 0.0, 2.12), way=(-0.75, -0.2, 0.62), left=(-1.0, 0.4, 1.25), roar=1, sway=-1, legs=((0, 0), (0.05, 0.12))),
        dict(up=0.02, lean=0.12, roll=0.1, hand=(0.85, 0.4, 1.65), way=(0.4, 0.6, 0.6), left=(-0.98, 0.1, 1.2), roar=1, sway=0.4, legs=((-0.08, 0), (0.16, 0.05))),
        dict(up=-0.09, lean=0.32, roll=0.2, hand=(0.7, 0.62, 0.95), way=(0.2, 0.75, -0.5), left=(-0.98, -0.1, 1.15), roar=0.7, sway=1.4, legs=((-0.12, 0), (0.2, 0))),
        dict(up=-0.03, lean=0.18, roll=0.1, hand=(0.85, 0.42, 0.92), way=(0.35, 0.6, 0.35), left=(-0.95, 0.08, 1.0), sway=0.3, legs=((-0.05, 0), (0.1, 0))),
    ][i]
    return dict(GIANT, **{"cross": 1, **wind})


# How tall a painting of it would be, so that it fills the frame like the others, and where its face is.
MONSTERS = {
    "goblin": dict(draw=goblin, pose=goblin_pose, tall=1.62, face=(0.03, 1.12, 0.98)),
    "giant": dict(draw=giant, pose=giant_pose, tall=2.75, face=(0.1, 2.05, 1.05)),
}
ROWS = (("idle", 6), ("walk", 8), ("chop", 0), ("attack", 6))


def shot(name, pose, tmp, face=False):
    who = MONSTERS[name]
    sc = art.stage()
    sc.cycles.samples = 24
    who["draw"](pose)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.rotation_euler = VIEW.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    turned = cam.rotation_euler.to_matrix()
    if face:
        x, z, size = who["face"]
        cam.data.ortho_scale = size
        cam.location = turned @ Vector((x, (turned.transposed() @ Vector((x, 0, z))).y, 8))
    else:
        unit = who["tall"] / TALL
        cam.data.ortho_scale = 512 * unit
        cam.location = turned @ Vector((0, (FEET - 256) * unit, 8))
    sc.render.resolution_x = sc.render.resolution_y = 256 if face else 512
    art.snap(sc, Path(tmp) / "f.png")
    im = Image.open(Path(tmp) / "f.png").convert("RGBa")
    side = 128 if face else FRAME
    return im.resize((side, side), Image.LANCZOS).convert("RGBA")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name in args or MONSTERS:
            sheet = Image.new("RGBA", (FRAME * COLS, FRAME * len(ROWS)))
            pose = MONSTERS[name]["pose"]
            for row, (action, count) in enumerate(ROWS):
                for col in ([0, 2, 4][:count] if STILL else range(count)):
                    sheet.paste(shot(name, pose(action, col), tmp), (col * FRAME, row * FRAME))
            sheet.save(OUT / f"{name}.webp", quality=88, method=6)
            shot(name, pose("idle", 0), tmp, True).save(OUT / f"{name}-face.webp", quality=88, method=6)
            print(name, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
