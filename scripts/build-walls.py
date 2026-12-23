"""Draws the walls of the camp: a log palisade, a knight's wall, an ironthorn wall and a rune wall.

  blender -b --factory-startup -P scripts/build-walls.py -- [--out assets/game/walls] [name ...]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-walls.py -- ...`).
For each wall: a piece that repeats along the north and south sides (-flat) and one that repeats down the west and
east sides (-tall), each whole (-ok), hurt (-hurt) and broken through (-down), a post for the sides of a gate (-gate),
and what closes the gate (-door): shut, half open and open, whole and hurt, and broken down. `--doors` draws only the
last. boxes.json holds their sizes on the screen and how far down each the wall's line runs.
"""
import importlib.util
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location("art", ROOT / "scripts/build-art.py")
art = importlib.util.module_from_spec(spec)
sys.modules["art"] = art
spec.loader.exec_module(art)
box, cyl, ball = art.box, art.cyl, art.ball

OUT = ROOT / "assets/game/walls"
if "--out" in args:
    i = args.index("--out")
    OUT = Path(args[i + 1]).resolve()
    del args[i:i + 2]

DOORS_ONLY = "--doors" in args
args = [a for a in args if a != "--doors"]

# Points on the screen for one unit, so the walls are as big as the towers of src/components/GuardTower.tsx.
SCALE = 32
SHARP = 3
# The buildings' camera, turned so the walls run straight across and straight down.
TILT = math.atan(0.92 / math.sqrt(2))
STEP = 0.36  # half the way from one battlement to the next
FLAT = 6 * STEP
TALL = 12 * STEP

# Stone, its dark trim, depth and height.
STONE = {
    "knight": ("stone", "stonedark", 0.42, 0.72),
    "ironthorn": ("basalt", "basaltdark", 0.46, 0.8),
    "rune": ("moon", "moondark", 0.46, 0.86),
}
NAMES = ["palisade", *STONE]


def fire(x, y, z, s=1.0):
    cyl("iron", x, y, z, 0.05 * s, 0.16 * s, 0.13 * s, seg=12)
    cyl("flame", x, y, z + 0.14 * s, 0.11 * s, 0.34 * s, 0, seg=10, bevel=0)
    cyl("glass", x + 0.02, y - 0.05 * s, z + 0.14 * s, 0.06 * s, 0.2 * s, 0, seg=8, bevel=0, line=0)


def banner(x, y, z, m, w=0.34, h=0.5):
    art.prism(m, [(-w / 2, h), (w / 2, h), (w / 2, 0.12), (0, 0), (-w / 2, 0.12)], 0.03, (x, y - 0.03, z))
    box("gold", x, y - 0.04, z + h - 0.03, w + 0.1, 0.05, 0.05)
    cyl("gold", x, y - 0.045, z + h * 0.55, 0.075, 0.03, rot=art.YROT, seg=14)


def crystal(x, y, z, s=1.0):
    cyl("runeblue", x, y, z, 0.1 * s, 0.28 * s, 0.15 * s, seg=6)
    cyl("runeblue", x, y, z + 0.28 * s, 0.15 * s, 0.3 * s, 0, seg=6)


def rune(x, y, z, kind):
    t = 0.055
    box("runeblue", x, y, z, t, 0.03, 0.34, line=0, bevel=0.005)
    marks = ([(0.07, 0.22, 0.8), (0.07, 0.06, 0.8)], [(-0.07, 0.24, -0.8), (0.07, 0.24, 0.8)], [(0.07, 0.24, 0.8), (-0.07, 0.04, 0.8)])
    for dx, dz, a in marks[kind]:
        box("runeblue", x + dx, y, z + dz - 0.02, t * 0.9, 0.03, 0.18, rot=(0, a, 0), line=0, bevel=0.005)


def wobble(i, k, n):
    """Between -1 and 1, the same again after every `n` parts, so the pieces fit each other."""
    return math.sin((i % n) * 12.9898 + k * 78.233) * 43758.5453 % 2 - 1


def palisade(flat, look, n):
    """`n` pieces of sharpened logs in a row, tied together."""
    per = 11 if flat else 22
    step = (FLAT if flat else TALL) / per
    for i in range(per * n):
        u, j = (i + 0.5) * step, i % 11
        h = 0.76 + 0.06 * wobble(i, 1, per)
        lean = 0.0
        cut = False
        if look == "hurt":
            cut = j in (3, 8)
            h = 0.42 if j == 3 else 0.56 if j == 8 else h
            lean = 0.2 if j == 4 else -0.14 if j == 7 else 0.0
        if look == "down":
            cut = True
            h = 0.16 + 0.07 * wobble(i, 2, per)
            if j in (2, 6, 9):
                continue
        x, y = (u, 0) if flat else (0, u)
        cyl("log", x, y, h / 2 if lean else 0, 0.1, h, rot=(0, lean, 0) if lean else (0, 0, 0), seg=10)
        if cut:
            cyl("logend", x, y, h, 0.08, 0.02, seg=10, line=0)
        else:
            cyl("logend", x + math.sin(lean) * (h / 2 + 0.1), y, h if not lean else h + 0.09, 0.1, 0.2, 0, rot=(0, lean, 0) if lean else (0, 0, 0), seg=10)
    length = (FLAT if flat else TALL)
    for k in range(n):
        if look == "down":
            for u, o, a in ((0.5, -0.2, 1.3), (1.5, 0.12, 1.75)) if flat else ((0.8, 0.05, 1.3), (2.6, -0.08, 1.8)):
                c = k * length + u
                cyl("log", c if flat else o, o if flat else c, 0.1, 0.095, 0.6, rot=(0, math.pi / 2, a - math.pi / 2), seg=10)
            continue
        if flat:
            gaps = [(0, FLAT)] if look == "ok" else [(0, 0.62), (0.95, FLAT)]
            for a, b in gaps:
                for m, z in (("rope", 0.54), ("beam", 0.2)):
                    box(m, k * length + (a + b) / 2, -0.12, z, b - a + 0.01, 0.05, 0.07)


def stonework(name, flat, look, n):
    """`n` pieces of a stone wall in a row."""
    face, dark, deep, high = STONE[name]
    size = FLAT if flat else TALL

    def put(m, u, o, z, l, d, h, **k):
        return box(m, u if flat else o, o if flat else u, z, l if flat else d, d if flat else l, h, **k)

    whole = size * n
    if look == "down":
        # One broken course, and what fell from it. Low enough to step over.
        for i in range(round(whole / STEP)):
            j = i % 6
            if j in (2, 4):
                continue
            put(dark, (i + 0.5) * STEP, 0, 0, STEP + 0.02, deep + (0.14 if j != 3 else -0.05), 0.07)
            for o in (-deep / 2 + 0.08, deep / 2 - 0.08):
                h = (0.26, 0.12, 0, 0.17, 0, 0.1)[(j + (3 if o > 0 else 0)) % 6]
                if h:
                    put(face, (i + 0.5) * STEP, o, 0.06, STEP - 0.03, 0.17, h)
            if j % 2:
                x, y = (i + 0.5) * STEP + 0.1, wobble(i, 3, 6) * 0.3 - 0.06
                box(face, x if flat else y, y if flat else x, 0.03, 0.2, 0.17, 0.14, rot=(0.3, 0.2, 0.6 * wobble(i, 4, 6)))
        for k in range(n):
            u = k * size + size * 0.4
            x, y = (u, -0.3) if flat else (-0.28, u)
            if name == "ironthorn":
                cyl("spike", x, y, 0.08, 0.06, 0.36, 0, rot=(math.pi / 2, 0, 0.9), seg=8)
            if name == "rune":
                cyl("runeblue", x, y, 0.1, 0.09, 0.3, 0, rot=(math.pi / 2, 0, 0.8), seg=6)
        return

    put(dark, whole / 2, 0, 0, whole, deep + 0.14, 0.13)
    if flat:
        rows, rh = 4, high / 4
        put(face if look == "ok" else dark, whole / 2, 0.02, 0.1, whole, deep - 0.04, high, line=0)
        for r in range(rows):
            for i in range(-1, round(whole / STEP) + 1):
                j = i % 6
                if look == "hurt" and (r, j) in ((3, 2), (3, 3), (2, 2), (1, 5), (0, 0)):
                    continue
                put(face, (i + 0.5 + (r % 2) / 2) * STEP, -deep / 2 + 0.03, 0.1 + r * rh, STEP - 0.012, 0.1, rh - 0.012, bevel=0.025, line=0.008)
    else:
        put(face, whole / 2, 0, 0.1, whole, deep, high)
    put(dark, whole / 2, 0, high + 0.08, whole, deep + 0.1, 0.09)
    if not flat:
        for i in range(round(whole / STEP)):
            if look == "hurt" and i % 12 in (4, 5, 9):
                continue
            put(face, (i + 0.5) * STEP, 0, high + 0.165, STEP - 0.02, deep - 0.12, 0.02, line=0.006)
    for i in range(round(whole / STEP)):
        if i % 2:
            continue
        for o in (-deep / 2, deep / 2):
            h = 0.24
            if look == "hurt":
                h = {2: 0, 4: 0.1, 8: 0.0, 10: 0.12}.get(i % 12 if not flat else i % 6 + (6 if o > 0 else 0), h)
                if not h:
                    continue
            u = (i + 0.5) * STEP
            if name == "rune":
                put(face, u, o, high + 0.17, STEP * 0.9, 0.13, min(h, 0.16))
                if h == 0.24:
                    cyl(face, u if flat else o, o if flat else u, high + 0.33, STEP * 0.42, 0.22, 0, seg=8)
            else:
                put(face, u, o, high + 0.17, STEP, 0.13, h)
    front = -deep / 2
    for k in range(n):
        at = k * size
        if look == "hurt":
            # Cracks, and stones that came down.
            if flat:
                for x, z, a in ((1.5, 0.62, 0.5), (1.58, 0.46, -0.45), (1.5, 0.3, 0.5)):
                    box("black", at + x, front - 0.035, z, 0.035, 0.02, 0.2, rot=(0, a, 0), line=0, bevel=0.004)
            for u, o in ((0.62, -0.42), (0.95, -0.36), (1.7, -0.4)) if flat else ((1.2, -0.36), (1.5, 0.38), (3.3, -0.38)):
                x, y = (at + u, o) if flat else (o, at + u)
                box(face, x, y, 0, 0.19, 0.15, 0.13, rot=(0, 0, u * 3))
        if name == "knight" and flat:
            x = at + FLAT * 0.75
            if look == "ok":
                for m, r, d in (("gold", 0.2, 0.08), ("blue", 0.155, 0.12), ("gold", 0.05, 0.15)):
                    cyl(m, x, front - d, 0.48, r, 0.05, rot=art.YROT)
            for u, z, r in ((0.3, 0.1, 0.09), (0.8, 0.74, 0.06), (1.95, 0.12, 0.07)):
                ball("moss", at + u, front - 0.06, z, r, 0.6, line=0.008)
        if name == "ironthorn":
            if flat:
                box("iron", at + FLAT / 2, front - 0.07, 0.4, FLAT + 0.01, 0.06, 0.09)
                for i in range(6):
                    if look == "hurt" and i in (1, 2, 4):
                        continue
                    cyl("spike", at + (i + 0.5) * STEP, front - 0.2, 0.38, 0.065, 0.46, 0, rot=(math.pi / 2 + 0.5, 0, 0), seg=8)
                if look == "ok":
                    banner(at + FLAT * 0.75, front - 0.1, 0.42, "crimson")
                    fire(at + FLAT * 0.25, 0, high + 0.17)
            else:
                for i in range(8):
                    for side in (-1, 1):
                        if look == "hurt" and i % 3 == 1:
                            continue
                        cyl("spike", side * (deep / 2 + 0.16), at + (i + 0.5) * TALL / 8, 0.5, 0.07, 0.4, 0, rot=(0, side * math.pi / 2, 0), seg=8)
        if name == "rune":
            if flat:
                for i in range(3):
                    if look == "ok" or i == 0:
                        rune(at + (i + 0.5) * FLAT / 3, front - 0.07, 0.42, i)
                if look == "ok":
                    crystal(at + FLAT * 0.25, 0, high + 0.17)
            else:
                for i in range(2):
                    if look == "ok" or i:
                        crystal(0, at + (i + 0.5) * TALL / 2, high + 0.17, 0.8)


def gate(name):
    """A post beside a gate. It is the same on both sides."""
    if name == "palisade":
        cyl("log", 0, 0, 0, 0.17, 1.35, seg=12)
        cyl("logend", 0, 0, 1.35, 0.17, 0.25, 0, seg=12)
        for z in (0.5, 0.98):
            cyl("rope", 0, 0, z, 0.185, 0.1, seg=12)
        return
    face, dark, *_ = STONE[name]
    art.stones(0.56, 0.56, 1.3, 0, face, 0, 0, 0.2, 0.28)
    box(dark, 0, 0, 1.3, 0.74, 0.74, 0.12)
    if name == "knight":
        for a in (-0.24, 0.24):
            for b in (-0.24, 0.24):
                box(face, a, b, 1.42, 0.2, 0.2, 0.2)
        for m, r, d in (("gold", 0.18, 0.34), ("blue", 0.14, 0.38), ("gold", 0.045, 0.41)):
            cyl(m, 0, -d, 0.85, r, 0.05, rot=art.YROT)
    if name == "ironthorn":
        fire(0, 0, 1.42, 1.5)
        banner(0, -0.33, 0.55, "crimson", 0.36, 0.6)
        for a in (-0.3, 0.3):
            cyl("spike", a, -0.3, 1.42, 0.07, 0.35, 0, seg=8)
    if name == "rune":
        crystal(0, 0, 1.42, 1.5)
        rune(0, -0.36, 0.55, 1)


# The opening of the camp's gate on a phone, see GATE_W in src/game/walls.ts. The game stretches it to fit.
DOOR = 2.44


def leaves(open_, hurt):
    """The two halves of a gate that swings in: for each, a function from a place on it to the ground, and its turn."""
    for side in (-1, 1):
        a = open_ * 1.3 + (0.16 if hurt and side > 0 else 0)

        def at(d, o=0.0, side=side, a=a):
            """`d` along the leaf from its hinge, and `o` out of its front."""
            return side * (DOOR / 2 - d * math.cos(a) - o * math.sin(a)), d * math.sin(a) - o * math.cos(a)

        yield side, at, -side * a


def door(name, look, open_):
    """What closes the gate, from shut (0) to open (1)."""
    hurt = look == "hurt"
    half = DOOR / 2
    if look == "down":
        for i, (x, y, a) in enumerate(((-0.85, 0.1, 0.4), (-0.3, -0.18, -0.5), (0.25, 0.12, 0.25), (0.8, -0.1, -0.9), (0.55, 0.3, 1.2))):
            if name == "palisade":
                cyl("log", x, y, 0.1, 0.095, 0.6, rot=(0, math.pi / 2, a), seg=10)
            elif name == "knight":
                box("plank", x, y, 0.02, 0.62, 0.17, 0.07, rot=(0, 0.06, a))
                if i % 2:
                    box("iron", x + 0.1, y, 0.09, 0.07, 0.2, 0.03, rot=(0, 0, a))
            elif name == "ironthorn":
                cyl("iron", x, y, 0.07, 0.05, 0.6, rot=(0, math.pi / 2, a), seg=8)
                cyl("spike", x + 0.35 * math.cos(a), y + 0.35 * math.sin(a), 0.07, 0.07, 0.22, 0, rot=(0, math.pi / 2, a), seg=8)
            else:
                cyl("runeblue" if i % 2 else "moondark", x, y, 0.08, 0.09, 0.34, 0.03, rot=(0, math.pi / 2, a), seg=6)
        return

    if name in ("palisade", "knight"):
        n, step = 6, half / 6
        for side, at, turn in leaves(open_, hurt):
            for i in range(n):
                d = (i + 0.5) * step
                x, y = at(d)
                gone = hurt and (side, i) in ((-1, 3), (1, 4))
                if name == "palisade":
                    h = 0.5 if gone else 0.86 + 0.045 * i
                    cyl("log", x, y, 0.03, 0.1, h, seg=10)
                    if gone:
                        cyl("logend", x, y, h + 0.03, 0.08, 0.02, seg=10, line=0)
                    else:
                        cyl("logend", x, y, h + 0.03, 0.1, 0.18, 0, seg=10)
                else:
                    h = 0.42 if gone else 0.92 + 0.32 * math.sin((i + 0.5) / n * math.pi / 2)
                    box("plank", x, y, 0.03, step - 0.008, 0.1, h, rot=(0, 0, turn))
            x, y = at(half / 2, 0.12 if name == "palisade" else 0.07)
            if name == "palisade":
                for z in (0.2, 0.66):
                    box("beam", x, y, z, half - 0.06, 0.06, 0.1, rot=(0, 0, turn))
                box("beam", x, y, 0.43, half * 1.02, 0.05, 0.09, rot=(0, side * 0.42, turn))
            else:
                for z in (0.18, 0.7):
                    box("iron", x, y, z, half - 0.03, 0.05, 0.1, rot=(0, 0, turn))
                    for k in range(4):
                        sx, sy = at((k + 0.5) * half / 4, 0.11)
                        ball("gold", sx, sy, z + 0.05, 0.035, line=0.006)
                sx, sy = at(half * 0.5, 0.1)
                nx, ny = at(half * 0.5, 0.14)
                cyl("gold", sx, sy, 0.62, 0.22, 0.05, rot=(math.pi / 2, 0, turn), seg=24)
                cyl("blue", nx, ny, 0.62, 0.17, 0.05, rot=(math.pi / 2, 0, turn), seg=24)
                nx, ny = at(half * 0.5, 0.18)
                cyl("gold", nx, ny, 0.62, 0.06, 0.05, rot=(math.pi / 2, 0, turn), seg=14)
        return

    up = 1 - open_
    if name == "ironthorn":
        # It sinks into a slot in the ground, down to the tips of its spikes.
        box("basaltdark", 0, 0, 0, DOOR, 0.3, 0.06)
        high = 0.9 * up
        for i in range(9):
            x = (i - 4) * DOOR / 9
            h = high * (0.45 if hurt and i in (2, 6) else 1)
            lean = 0.25 if hurt and i == 5 and up == 1 else 0
            if h > 0.02:
                cyl("iron", x, 0, 0.05 + h / 2 if lean else 0.05, 0.05, h, rot=(0, lean, 0), seg=8)
            if not (hurt and i in (2, 6)):
                cyl("spike", x + math.sin(lean) * h / 2, 0, 0.05 + h, 0.075, 0.3 if up else 0.14, 0, seg=8)
        for z in (0.3, 0.72):
            if z < high:
                box("iron", 0, -0.05, z, DOOR, 0.06, 0.08)
        if up == 1:
            banner(0, -0.1, 0.28, "crimson", 0.5, 0.66)
        return

    # Bars of light between the crystals on the posts.
    box("moondark", 0, 0, 0, DOOR, 0.34, 0.06)
    for i in range(7):
        x = (i - 3) * DOOR / 7
        ball("runeblue", x, -0.06, 0.07, 0.05, 0.5, line=0.006)
        h = (0.98 - 0.05 * abs(i - 3)) * up
        if h > 0.02 and not (hurt and i in (1, 4)):
            cyl("runeblue", x, 0, 0.06, 0.05, h, 0.025, seg=8, line=0.006)
    for z in (0.32, 0.68):
        if z < up and not (hurt and z > 0.5):
            box("runeblue", 0, 0, z, DOOR, 0.035, 0.045, line=0.006, bevel=0.005)
    if up == 1:
        cyl("moon", 0, -0.05, 0.52, 0.27, 0.06, rot=art.YROT, seg=24)
        rune(0, -0.12, 0.36, 2)


def shoot(sc, path, x0, x1, low, high):
    """Draws from x0 to x1 and between two heights on the tilted picture, all in units."""
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    sc.collection.objects.link(cam)
    sc.camera = cam
    view = Vector((0, -math.cos(TILT), math.sin(TILT)))
    cam.rotation_euler = view.to_track_quat("Z", "Y").to_euler()
    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    cam.location = Vector(((x0 + x1) / 2, 0, 0)) + up * (low + high) / 2 + view * 40
    w, h = x1 - x0, high - low
    k = SCALE * SHARP
    sc.render.resolution_x, sc.render.resolution_y = round(w * k), round(h * k)
    cam.data.ortho_scale = max(w, h)
    art.snap(sc, path)
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    return a


def save(a, path):
    a = a.copy()
    a[..., :3] *= 255 / np.maximum(a[..., 3:], 1)
    Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8)).save(path, quality=90, method=6)


def seamless(a, size, axis):
    """The middle one of three pieces. The paint differs from stone to stone, so its end fades into the start of the next."""
    a = np.moveaxis(a, axis, 0)
    out = a[size:2 * size].copy()
    n = round(size * 0.12)
    t = np.linspace(0, 1, n)[:, None, None]
    out[-n:] = out[-n:] * (1 - t) + a[size - n:size] * t
    return np.moveaxis(out, 0, axis)


DOOR_LOOKS = [(look, step, open_) for look in ("ok", "hurt") for step, open_ in (("shut", 0), ("half", 0.5), ("open", 1))] + [("down", "", 0)]


def veil(a, top, up, strength):
    """Light behind the bars of the rune gate, fading towards the top."""
    k = SCALE * SHARP
    y = np.arange(a.shape[0]) / k
    base, high = top - 0.05, 0.86 * up
    lit = np.where((y < base) & (y > base - high), 0.3 + 0.35 * (y - base + high) / high, 0) * strength
    under = np.zeros_like(a) + np.float32([95, 227, 255, 255])
    under *= lit[:, None, None]
    a += under * (1 - a[..., 3:] / 255)


def draw_doors(name, tmp):
    low, top = -0.42, 2.0
    for look, step, open_ in DOOR_LOOKS:
        art.rng.seed(name)
        sc = art.stage()
        door(name, look, open_)
        a = shoot(sc, tmp / "d.png", -DOOR / 2, DOOR / 2, low, top)
        if name == "rune" and step in ("shut", "half"):
            veil(a, top, 1 - open_, 0.45 if look == "hurt" else 1)
        save(a, OUT / f"{name}-door-{step + '-' if step else ''}{look}.webp")
    return dict(w=round(DOOR * SCALE, 2), h=round((top - low) * SCALE, 2), line=round(top * SCALE, 2))


def draw(name, tmp):
    tilt = math.sin(TILT)
    build = palisade if name == "palisade" else lambda *a: stonework(name, *a)
    k = SCALE * SHARP
    low, high, wide = -0.42, 1.62, 0.62
    # Whole pixels in a piece, or its ends would not meet.
    flat, tall = round(FLAT * k), round(TALL * tilt * k)
    for look in ("ok", "hurt", "down"):
        art.rng.seed(name)
        sc = art.stage()
        build(True, look, 3)
        save(seamless(shoot(sc, tmp / "a.png", 0, 3 * flat / k, low, high), flat, 1), OUT / f"{name}-flat-{look}.webp")
        art.rng.seed(name)
        sc = art.stage()
        build(False, look, 5)
        # Seen from above, a wall that runs up the picture starts at its bottom.
        a = shoot(sc, tmp / "b.png", -wide, wide, TALL * tilt, 4 * TALL * tilt)
        save(seamless(a, tall, 0), OUT / f"{name}-tall-{look}.webp")
    art.rng.seed(name)
    sc = art.stage()
    gate(name)
    top = 2.35
    save(shoot(sc, tmp / "c.png", -0.5, 0.5, low, top), OUT / f"{name}-gate.webp")
    size = lambda w, h, line: dict(w=round(w * SCALE, 2), h=round(h * SCALE, 2), line=round(line * SCALE, 2))
    return dict(flat=size(FLAT, high - low, high), tall=size(2 * wide, TALL * tilt, 0), gate=size(1, top - low, top))


OUT.mkdir(parents=True, exist_ok=True)
index = OUT / "boxes.json"
boxes = json.loads(index.read_text()) if index.exists() else {}
with tempfile.TemporaryDirectory() as tmp:
    for name in args or NAMES:
        if not DOORS_ONLY:
            boxes[name] = draw(name, Path(tmp))
        boxes[name]["door"] = draw_doors(name, Path(tmp))
index.write_text(json.dumps({n: boxes[n] for n in NAMES if n in boxes}, indent=2) + "\n")
