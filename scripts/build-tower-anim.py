"""Draws the moving parts of the guard towers: the archer on watch and at work, and the flag.

  blender -b --factory-startup -P scripts/build-tower-anim.py -- [--out assets/game/towers] [level ...]

Each tower of scripts/build-art.py is drawn once without its archer and flag. Those are then drawn
frame by frame with the tower cut out of them, so the app can lay them back on top. boxes.json says
where they go, as parts of the tower's picture. Run it again after changing a tower in build-art.py.
"""
import importlib.util
import json
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("art", ROOT / "scripts/build-art.py")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
sys.argv = sys.argv[:1]
art = importlib.util.module_from_spec(spec)
sys.modules["art"] = art
spec.loader.exec_module(art)

OUT = ROOT / "assets/game/towers"
if "--out" in args:
    at = args.index("--out")
    OUT = Path(args[at + 1]).resolve()
    del args[at:at + 2]

LEVELS = {"wood": "tower", "stone": "tower-stone", "ironthorn": "tower-ironthorn", "moonstone": "tower-moonstone"}
SIZE = 512
COLS = 8
FLAG_FRAMES = 8
# The archer's sheet. The first two rows are the watch: a breath with the cape stirring, then a look
# round with a hand to the brow. Row 2 + n shoots n eighths of a turn clockwise from the right.
WATCH = [dict(wave=i / 8, breath=math.sin(i * math.tau / 8), gust=0.08) for i in range(8)]
WATCH += [dict(wave=i / 8, gust=0.08, scout=s, look=v) for i, (s, v) in enumerate(
    ((0.5, 0), (1, -0.4), (1, -1), (1, -0.4), (1, 0.2), (1, 0.8), (1, 1), (0.5, 0.4)))]
SHOTS = [
    dict(arrow=False, kick=1, gust=0.55, wave=0.0),
    dict(arrow=False, kick=0.4, gust=1, wave=0.15),
    dict(arrow=False, reach=0.6, gust=0.8, wave=0.3),
    dict(reach=1, gust=0.55, wave=0.45),
    dict(reach=0.45, gust=0.35, wave=0.6),
    dict(pull=0.35, gust=0.22, wave=0.75),
    dict(pull=1, gust=0.15, wave=0.9),
    dict(pull=1.06, gust=0.25, wave=0.4),
]
# The archer's sheet is as sharp as a phone shows it, and no larger.
GUARD_SCALE = 0.8
# Bows and capes reach past the edges of the tower's picture.
PAD = 72
TILT = 0.92 / math.sqrt(2 + 0.92 ** 2)


def turn_for(eighth):
    """The archer's turn that looks like this direction on the tilted picture."""
    a = eighth * math.pi / 4
    return math.atan2(math.cos(a), math.sin(a) / TILT)


def pixels(path):
    im = bpy.data.images.load(str(path))
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1]


def save(a, path, quality=88):
    h, w = a.shape[:2]
    im = bpy.data.images.new("sheet", w, h, alpha=True)
    im.pixels.foreach_set(a[::-1].astype(np.float32).ravel())
    im.filepath_raw, im.file_format = str(path), "WEBP"
    im.save(quality=quality)
    bpy.data.images.remove(im)


def sheet(frames, cols, pad=0):
    """Cuts every frame to the box that holds all of them, and lays them out in rows.

    The box is in parts of the tower's picture, which has `pad` pixels less on every side."""
    seen = np.max([f[..., 3] for f in frames], axis=0) > 0.02
    ys, xs = np.where(seen.any(1))[0], np.where(seen.any(0))[0]
    y0, y1, x0, x1 = max(0, ys[0] - 2), ys[-1] + 3, max(0, xs[0] - 2), xs[-1] + 3
    cells = [f[y0:y1, x0:x1] for f in frames]
    cells += [np.zeros_like(cells[0])] * (-len(cells) % cols)
    rows = [np.concatenate(cells[i:i + cols], axis=1) for i in range(0, len(cells), cols)]
    h, w = seen.shape
    ch, cw = cells[0].shape[:2]
    w, h = w - 2 * pad, h - 2 * pad
    return np.concatenate(rows), dict(x=(x0 - pad) / w, y=(y0 - pad) / h, w=cw / w, h=ch / h)


def flip(frame, axis):
    """The frame mirrored about the tower's middle, so archers face the viewer on both sides."""
    w = frame.shape[1]
    out = np.zeros_like(frame)
    for x in range(w):
        to = round(2 * axis - x)
        if 0 <= to < w:
            out[:, to] = frame[:, x]
    return out


def shrink(a, scale):
    """Averages the picture down, weighing colour by how solid it is."""
    def one(a, n):
        edge = np.linspace(0, a.shape[0], n + 1)
        out = np.empty((n, *a.shape[1:]), np.float32)
        for i, (lo, hi) in enumerate(zip(edge, edge[1:])):
            rows = np.arange(int(lo), min(a.shape[0], math.ceil(hi)))
            part = np.minimum(rows + 1, hi) - np.maximum(rows, lo)
            out[i] = np.tensordot(part / part.sum(), a[rows], 1)
        return out
    a = a.copy()
    a[..., :3] *= a[..., 3:]
    a = one(one(a, round(a.shape[0] * scale)).swapaxes(0, 1), round(a.shape[1] * scale)).swapaxes(0, 1)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-4)
    return a


def draw(level, tmp):
    put = {}
    guard, cloth = art.guard, art.cloth
    # Remember where the tower wants them, so they can be put there again for every frame.
    art.guard = lambda *a, **k: put.update(guard=(a, k)) or guard(*a, **k)
    art.cloth = lambda *a, **k: put.update(cloth=(a, k)) or cloth(*a, **k)
    art.rng.seed(LEVELS[level])
    sc = art.stage()
    art.ALL[LEVELS[level]]()
    art.guard, art.cloth = guard, cloth
    # The same framing as the still picture, which shows the archer and the flag.
    art.frame_up(sc, SIZE)
    before = {o.name for o in sc.objects}

    def clear():
        for o in [o for o in sc.objects if o.name not in before]:
            bpy.data.objects.remove(o, do_unlink=True)

    # Build the tower once more without them.
    for o in [o for o in sc.objects if o.type == "MESH"]:
        bpy.data.objects.remove(o, do_unlink=True)
    art.guard = art.cloth = lambda *a, **k: None
    art.rng.seed(LEVELS[level])
    art.ALL[LEVELS[level]]()
    art.guard, art.cloth = guard, cloth
    before = {o.name for o in sc.objects}
    tower = [o for o in sc.objects if o.type == "MESH"]

    def shot(name):
        path = tmp / f"{level}-{name}.png"
        art.snap(sc, path)
        return pixels(path)

    save(shot("base"), OUT / f"{level}.webp", 92)
    for o in tower:
        o.is_holdout = True

    def frames(which, poses):
        a, k = put[which]
        made = []
        for i, pose in enumerate(poses):
            getattr(art, which)(*a, **{**k, **pose})
            made.append(shot(f"{which}-{i}"))
            clear()
        return made

    waves, flag = sheet(frames("cloth", [dict(wave=i / FLAG_FRAMES) for i in range(FLAG_FRAMES)]), COLS)
    save(waves, OUT / f"{level}-flag.webp")
    aspect = sc.render.resolution_x / sc.render.resolution_y
    big = max(sc.render.resolution_x, sc.render.resolution_y)
    sc.camera.data.ortho_scale *= (big + 2 * PAD) / big
    sc.render.resolution_x += 2 * PAD
    sc.render.resolution_y += 2 * PAD
    watch = frames("guard", WATCH)
    seen = {d: frames("guard", [dict(turn=turn_for(d), **s) for s in SHOTS]) for d in range(2, 7)}
    cam = sc.camera
    middle = (cam.matrix_world.inverted() @ art.Vector((0, 0, 0))).x
    big = max(sc.render.resolution_x, sc.render.resolution_y)
    axis = sc.render.resolution_x / 2 + middle / cam.data.ortho_scale * big - 0.5
    for d in (0, 1, 7):
        seen[d] = [flip(f, axis) for f in seen[(4 - d) % 8]]
    poses, spot = sheet(watch + [f for d in range(8) for f in seen[d]], COLS, PAD)
    # Every cell keeps whole pixels, or its neighbours would show at the edges.
    ch, cw = poses.shape[0] // (2 + 8), poses.shape[1] // COLS
    cells = [shrink(poses[r * ch:r * ch + ch, c * cw:c * cw + cw], GUARD_SCALE) for r in range(10) for c in range(COLS)]
    poses = np.concatenate([np.concatenate(cells[r * COLS:r * COLS + COLS], axis=1) for r in range(10)])
    save(poses, OUT / f"{level}-guard.webp")
    return dict(aspect=aspect, flag=flag, guard=spot)


OUT.mkdir(parents=True, exist_ok=True)
index = OUT / "boxes.json"
boxes = json.loads(index.read_text()) if index.exists() else {}
with tempfile.TemporaryDirectory() as tmp:
    for level in args or LEVELS:
        boxes[level] = json.loads(json.dumps(draw(level, Path(tmp))), parse_float=lambda v: round(float(v), 5))
index.write_text(json.dumps({k: boxes[k] for k in LEVELS if k in boxes}, indent=2) + "\n")
