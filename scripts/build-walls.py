"""Draws the walls of the camp: a log palisade, a knight's wall, an ironthorn wall and a rune wall.

  blender -b --factory-startup -P scripts/build-walls.py -- [--out assets/game/walls] [name ...]

It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-walls.py -- ...`).
For each wall: a piece that repeats along the north and south sides (-flat) and one that repeats down the west and
east sides (-tall), each whole (-ok), hurt (-hurt) and broken through (-down), and a post for the sides of a gate
(-gate). boxes.json holds their sizes on the screen and how far down each the wall's line runs.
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
        boxes[name] = draw(name, Path(tmp))
index.write_text(json.dumps({n: boxes[n] for n in NAMES if n in boxes}, indent=2) + "\n")
