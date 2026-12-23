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
spec.loader.exec_module(art)

OUT = ROOT / "assets/game/towers"
if "--out" in args:
    at = args.index("--out")
    OUT = Path(args[at + 1]).resolve()
    del args[at:at + 2]

LEVELS = {"wood": "tower", "stone": "tower-stone", "brick": "tower-brick", "cement": "tower-cement"}
SIZE = 512
COLS = 8
FLAG_FRAMES = 8
# Rows of the archer's sheet. Row 0 is the watch, and row 1 + n aims n eighths of a turn clockwise from the right.
WATCH = [dict(look=v) for v in (-1, -0.6, -0.2, 0.2, 0.6, 1)] + [dict(look=-1, breath=1), dict(look=1, breath=1)]
SHOTS = [dict(pull=1), dict(pull=0, arrow=False), dict(pull=0, arrow=False, nock=True), dict(pull=0.45)]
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


def sheet(frames, cols):
    """Cuts every frame to the box that holds all of them, and lays them out in rows."""
    seen = np.max([f[..., 3] for f in frames], axis=0) > 0.02
    ys, xs = np.where(seen.any(1))[0], np.where(seen.any(0))[0]
    y0, y1, x0, x1 = max(0, ys[0] - 2), ys[-1] + 3, max(0, xs[0] - 2), xs[-1] + 3
    cells = [f[y0:y1, x0:x1] for f in frames]
    cells += [np.zeros_like(cells[0])] * (-len(cells) % cols)
    rows = [np.concatenate(cells[i:i + cols], axis=1) for i in range(0, len(cells), cols)]
    h, w = seen.shape
    ch, cw = cells[0].shape[:2]
    return np.concatenate(rows), dict(x=x0 / w, y=y0 / h, w=cw / w, h=ch / h)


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
    aims = [dict(turn=turn_for(d), **s) for d in range(8) for s in SHOTS]
    poses, spot = sheet(frames("guard", WATCH + aims), COLS)
    save(poses, OUT / f"{level}-guard.webp")
    return dict(aspect=sc.render.resolution_x / sc.render.resolution_y, flag=flag, guard=spot)


OUT.mkdir(parents=True, exist_ok=True)
index = OUT / "boxes.json"
boxes = json.loads(index.read_text()) if index.exists() else {}
with tempfile.TemporaryDirectory() as tmp:
    for level in args or LEVELS:
        boxes[level] = json.loads(json.dumps(draw(level, Path(tmp))), parse_float=lambda v: round(float(v), 5))
index.write_text(json.dumps({k: boxes[k] for k in LEVELS if k in boxes}, indent=2) + "\n")
