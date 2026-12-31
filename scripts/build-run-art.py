"""Draws everything in Firewood Run that isn't shared with the camp: the snowy road and what lies on it.

  blender -b --factory-startup -P scripts/build-run-art.py -- [--out assets/game/run] [name ...]

Uses the parts of build-art.py, seen from behind the sled and a little above, as steep as the road is drawn
in src/components/games/EscapeRun.tsx. `pip` and `chaser` are sheets with their frames side by side.
It also runs without Blender after `pip install bpy pillow numpy` (`python3 scripts/build-run-art.py -- ...`).
"""
import importlib.util
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("art", HERE / "build-art.py")
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)
box, cyl, ball = art.box, art.cyl, art.ball
XROT, YROT = art.XROT, art.YROT
OUT = art.OUT if "--out" in sys.argv else HERE.parent / "assets/game/run"
VIEW = Vector((0, -1, 0.466)).normalized()
art.C.update(snow="#EEF5FC", snowshade="#C4D8EA", ice="#6FBFE8", icelight="#C9EEFB", bark="#7A4A2A", ring="#C98B4E", hair="#7B4424", cape="#2C6FB8", tunic="#F4E6C8", boot="#6A3E22",
             troll="#6FA043", trolldark="#587F36", vest="#7A4E2D", shorts="#77539E", horn="#F0DFB4", goldpale="#FFF0A8")


def flat(m, pts, z, h, line=art.INK):
    """A flat shape in x,y with a little thickness."""
    bm = art.bmesh.new()
    lo = [bm.verts.new((x, y, 0)) for x, y in pts]
    hi = [bm.verts.new((x, y, h)) for x, y in pts]
    bm.faces.new(hi)
    bm.faces.new(lo[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return art.add(bm, m, (0, 0, z), bevel=0.02, line=line)


def puddle(rx, ry, k=1.0, wob=0.07, n=44):
    out = []
    for i in range(n):
        a = i / n * math.tau
        r = k * (1 + wob * math.sin(3 * a + 0.6) + wob * 0.6 * math.sin(5 * a + 2))
        out.append((rx * r * math.cos(a), ry * r * math.sin(a)))
    return out


def heap(x, y, r, sq=0.45, z=0.0):
    ball("snow", x, y, z, r, sq)


def sled(logs=3):
    for s in (-1, 1):
        cyl("beam", s * 0.42, 0.2, 0.08, 0.055, 1.6, rot=YROT, seg=12)
        # The runner curls up at the front.
        for i in range(7):
            a = i / 6 * math.pi * 0.85
            ball("beam", s * 0.42, 1.0 + 0.2 * math.sin(a), 0.28 - 0.2 * math.cos(a), 0.07)
        for y in (-0.45, 0.3):
            box("dark", s * 0.42, y, 0.1, 0.08, 0.1, 0.2)
        for y in (-0.5, 0.25):
            cyl("beam", s * 0.52, y, 0.3, 0.04, 0.45, seg=10)
    for i in range(5):
        box("plank", -0.42 + i * 0.21, 0.2, 0.28, 0.19, 1.5, 0.07)
    box("red", 0, -0.57, 0.24, 1.08, 0.05, 0.13)
    spots = [(-0.23, 0.53), (0.23, 0.53), (0, 0.88)]
    for u, z in spots[:logs]:
        cyl("log", u, -0.12, z, 0.2, 0.8, rot=YROT, seg=18)
        cyl("logend", u, -0.535, z, 0.165, 0.03, rot=YROT, seg=18, line=0)
        cyl("ring", u, -0.555, z, 0.1, 0.02, rot=YROT, seg=18, line=0)
        cyl("logend", u, -0.57, z, 0.06, 0.02, rot=YROT, seg=14, line=0)
    if logs:
        ball("snow", spots[logs - 1][0], 0.0, spots[logs - 1][1] + 0.15, 0.16, 0.35)


def pip(t):
    """Pip from behind, riding the front of the sled. The cape and the sword arm move with `t` (0 to 1)."""
    w = math.tau * t
    for s in (-1, 1):
        cyl("boot", s * 0.15, 0.5, 0.35, 0.11, 0.3, seg=14)
        cyl("tunic", s * 0.14, 0.5, 0.62, 0.11, 0.2, seg=14)
    cyl("tunic", 0, 0.5, 0.74, 0.3, 0.62, 0.22, seg=20)
    cyl("beam", 0, 0.5, 0.92, 0.29, 0.09, seg=20)
    # The cape: strips that swing after one another.
    for r in range(6):
        for c in range(5):
            u = (c - 2) / 2
            f = r / 5
            swing = f * (0.1 * math.sin(w + c * 0.9 - r * 0.8) + 0.16)
            box("cape", u * (0.16 + 0.13 * f) + 0.05 * f * math.sin(w - r * 0.7), 0.24 - swing, 1.2 - r * 0.115, 0.11 + 0.05 * f, 0.06, 0.15,
                bevel=0.02, line=0.012 if c in (0, 4) or r == 5 else 0)
    cyl("gold", 0, 0.42, 1.3, 0.21, 0.07, seg=18)
    # Shield on the left arm, sword held high in the right hand.
    cyl("tunic", -0.36, 0.5, 1.08, 0.09, 0.42, rot=(0, 0.75, 0), seg=12)
    cyl("cape", -0.57, 0.42, 0.95, 0.29, 0.06, rot=(math.pi / 2, 0, 0.5), seg=26)
    cyl("gold", -0.55, 0.45, 0.95, 0.35, 0.05, rot=(math.pi / 2, 0, 0.5), seg=26)
    lift = 0.05 * math.sin(w)
    cyl("tunic", 0.36, 0.5, 1.26 + lift / 2, 0.09, 0.42, rot=(0, 0.95, 0), seg=12)
    ball("skin", 0.55, 0.5, 1.4 + lift, 0.1)
    cyl("gold", 0.57, 0.5, 1.5 + lift, 0.045, 0.3, rot=(0, math.pi / 2 + 0.25, 0), seg=10)
    cyl("steel", 0.66, 0.5, 1.86 + lift, 0.055, 0.66, 0.02, rot=(0, 0.25, 0), seg=4)
    # Head: mostly hair from here, with tufts and the gold band.
    ball("skin", 0, 0.52, 1.62, 0.29)
    for s in (-1, 1):
        ball("skin", s * 0.31, 0.52, 1.6, 0.075)
    ball("hair", 0, 0.47, 1.7, 0.325, 0.95)
    cyl("gold", 0, 0.47, 1.66, 0.335, 0.06, seg=24, line=0.008)
    for x, z, r, tilt in ((-0.2, 1.95, 0.12, -0.6), (0.0, 2.02, 0.14, 0.1), (0.2, 1.95, 0.12, 0.7), (-0.24, 1.47, 0.1, -2.5), (0.0, 1.42, 0.11, 3.1), (0.23, 1.47, 0.1, 2.5)):
        cyl("hair", x, 0.4, z, r, 0.24, 0.01, rot=(0, tilt, 0), seg=10)


def chaser(t):
    """A troll from behind, running with its arms up."""
    w = math.tau * t
    hop = 0.09 * abs(math.sin(w))
    for s in (-1, 1):
        k = math.sin(w) * s
        cyl("troll", s * 0.23, 0.12 * k, 0.12 + max(0, k) * 0.24, 0.13, 0.36, seg=14)
        ball("trolldark", s * 0.25, -0.03 + 0.12 * k, 0.1 + max(0, k) * 0.24, 0.18, 0.6)
    ball("shorts", 0, 0, 0.58 + hop, 0.44, 0.72)
    ball("troll", 0, 0, 0.95 + hop, 0.5, 0.95)
    ball("vest", 0, -0.05, 1.03 + hop, 0.5, 0.85)
    for x, z, r in ((-0.2, 0.86, 0.09), (0.18, 1.15, 0.08)):
        cyl("beam", x, -0.5, z + hop, r, 0.05, rot=YROT, seg=5)
    for s in (-1, 1):
        a = 0.75 + 0.22 * math.sin(w + s)
        x, z = s * (0.48 + 0.2 * math.sin(a)), 1.2 + hop
        cyl("troll", x, 0.05, z + 0.18, 0.13, 0.56, rot=(0, s * a, 0), seg=14)
        ball("troll", x + s * 0.25 * math.sin(a), 0.05, z + 0.25 + 0.3 * math.cos(a), 0.17)
    ball("troll", 0, 0.08, 1.58 + hop, 0.36, 0.9)
    for s in (-1, 1):
        cyl("troll", s * 0.45, 0.08, 1.58 + hop, 0.12, 0.34, 0.01, rot=(0, s * 1.3, 0), seg=10)
        cyl("horn", s * 0.2, 0.08, 1.95 + hop, 0.09, 0.28, 0.01, rot=(0, s * 0.35, 0), seg=10)
    for x in (-0.1, 0.0, 0.1):
        cyl("trolldark", x, 0.0, 1.93 + hop, 0.06, 0.2, 0.01, rot=(-0.3, x * 3, 0), seg=8)


def ice():
    flat("snow", puddle(1.0, 0.72, 1.13), 0, 0.06)
    flat("ice", puddle(1.0, 0.72, 0.95), 0.05, 0.03, 0)
    flat("icelight", [(x - 0.12, y + 0.14) for x, y in puddle(0.62, 0.32, 0.9)], 0.075, 0.012, 0)
    for x, y, w, r in ((-0.35, -0.22, 0.5, 0.5), (-0.1, -0.12, 0.34, -0.5), (0.42, 0.05, 0.42, 0.9), (0.5, -0.25, 0.3, -0.2)):
        box("snow", x, y, 0.08, w, 0.035, 0.012, rot=(0, 0, r), line=0)
    for a, r in ((0.3, 0.14), (2.5, 0.17), (3.9, 0.12), (5.6, 0.15)):
        heap(1.05 * math.cos(a), 0.78 * math.sin(a), r)


def rock():
    for x, y, z, r, sq in ((0, 0.1, 0.32, 0.58, 0.85), (-0.5, -0.05, 0.2, 0.36, 0.8), (0.5, -0.1, 0.18, 0.33, 0.85)):
        bm = art.bmesh.new()
        art.bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        for v in bm.verts:
            v.co *= 1 + 0.13 * math.sin(v.co.x * 17 + v.co.y * 9) * math.cos(v.co.z * 13)
            v.co.z *= sq
        art.add(bm, "stone" if x else "stonedark", (x, y, z), bevel=0.03)
    ball("snow", 0, 0.16, 0.72, 0.42, 0.4)
    ball("snow", -0.5, 0.0, 0.44, 0.24, 0.35)
    ball("snow", 0.5, -0.04, 0.42, 0.22, 0.35)
    for x, y, r in ((-0.8, -0.2, 0.18), (0.78, -0.25, 0.2), (0.1, -0.5, 0.18)):
        heap(x, y, r)


def trunk(length):
    """A fallen tree, low enough to jump."""
    cyl("bark", 0, 0, 0.26, 0.25, length, rot=XROT, seg=20)
    for s in (-1, 1):
        cyl("logend", s * (length / 2 + 0.01), 0, 0.26, 0.2, 0.03, rot=XROT, seg=20, line=0)
        cyl("ring", s * (length / 2 + 0.03), 0, 0.26, 0.11, 0.02, rot=XROT, seg=20, line=0)
    n = max(2, round(length / 0.8))
    for i in range(n):
        u = (i + 0.5) / n * length - length / 2
        ball("snow", u, 0.03, 0.46, length / n * 0.46, 0.22)
        cyl("bark", u + 0.2, -0.12, 0.42, 0.06, 0.36, 0.035, rot=(0.6, 0.4 * (-1) ** i, 0), seg=10)
        heap(u - 0.1, -0.24, 0.17, 0.5)


def pickup():
    for u, z in ((-0.23, 0.22), (0.23, 0.22), (0, 0.6)):
        cyl("log", u, 0, z, 0.22, 0.9, rot=YROT, seg=18)
        cyl("logend", u, -0.46, z, 0.18, 0.03, rot=YROT, seg=18, line=0)
        cyl("ring", u, -0.48, z, 0.1, 0.02, rot=YROT, seg=16, line=0)
    for y in (-0.25,):
        cyl("red", 0, y, 0.36, 0.49, 0.1, rot=YROT, seg=3)
    ball("red", 0, -0.36, 0.84, 0.09)


def gold():
    """One big golden log, standing out from the brown pile."""
    cyl("gold", 0, 0, 0.42, 0.4, 0.9, rot=YROT, seg=24)
    cyl("goldpale", 0, -0.46, 0.42, 0.32, 0.03, rot=YROT, seg=24, line=0)
    cyl("gold", 0, -0.48, 0.42, 0.21, 0.02, rot=YROT, seg=20, line=0)
    cyl("goldpale", 0, -0.5, 0.42, 0.1, 0.02, rot=YROT, seg=16, line=0)
    for x, z, r in ((-0.27, 0.72, 0.16), (0.3, 0.62, 0.11)):
        star = [(r * k * math.cos(i * math.pi / 4), r * k * math.sin(i * math.pi / 4)) for i, k in enumerate((1, 0.3) * 4)]
        art.prism("white", star, 0.02, (x, -0.55, z))


def lantern():
    cyl("beam", 0, 0, 0, 0.07, 1.5, seg=12)
    box("beam", 0.2, 0, 1.42, 0.62, 0.1, 0.1)
    cyl("iron", 0.42, 0, 1.3, 0.02, 0.12, seg=6, line=0.006)
    cyl("iron", 0.42, 0, 1.22, 0.17, 0.12, 0.05, seg=8)
    cyl("glass", 0.42, 0, 0.94, 0.12, 0.28, seg=12, line=0.012)
    cyl("iron", 0.42, 0, 0.88, 0.15, 0.06, seg=8)
    ball("snow", 0.2, 0, 1.53, 0.2, 0.3)
    ball("snow", 0.42, 0, 1.34, 0.1, 0.5)
    heap(0, 0, 0.26, 0.6)


def gate():
    """Stands across the whole road where the run ends."""
    for s in (-1, 1):
        art.round_stones(0.36, 0.7, x=s * 2.2, r2=0.32)
        cyl("log", s * 2.2, 0, 0.6, 0.2, 2.3, seg=18)
        ball("snow", s * 2.2, 0, 2.92, 0.26, 0.6)
        ball("snow", s * 2.2, -0.1, 0.72, 0.4, 0.3)
        heap(s * 2.55, -0.2, 0.34)
        heap(s * 1.86, -0.32, 0.2)
        cyl("iron", s * 1.6, -0.2, 2.1, 0.02, 0.25, seg=6, line=0.006)
        cyl("iron", s * 1.6, -0.2, 2.02, 0.2, 0.13, 0.05, seg=8)
        cyl("glass", s * 1.6, -0.2, 1.68, 0.14, 0.34, seg=12, line=0.012)
        cyl("iron", s * 1.6, -0.2, 1.62, 0.17, 0.06, seg=8)
        box("beam", s * 1.85, 0, 2.05, 0.7, 0.12, 0.12, rot=(0, s * 0.8, 0))
    cyl("log", 0, 0, 2.5, 0.19, 5.1, rot=XROT, seg=18)
    for x in (-1.9, -0.9, 0.2, 1.1, 2.0):
        ball("snow", x, 0.02, 2.67, 0.42, 0.25)
    # Bunting under the beam.
    n = 11
    for i in range(n):
        u = -1.4 + 2.8 * i / (n - 1)
        z = 2.28 - 0.32 * (1 - (u / 1.4) ** 2)
        art.prism(("red", "gold", "blue", "white")[i % 4], [(-0.13, 0), (0.13, 0), (0, -0.32)], 0.03, (u, -0.22, z))


def cabin():
    """A village house seen from the road."""
    w, d, h = 1.7, 1.3, 0.95
    art.planks(w, d, h, m="plaster", step=9)
    f = art.Face("F", -d / 2 - 0.03)
    f.door(0, 0, 0.42, 0.7)
    for u in (-0.55, 0.55):
        f.window(u, 0.34, 0.3, 0.32)
    for s in (-1, 1):
        bm_rows = 6
        for r in range(bm_rows):
            t = (r + 0.5) / bm_rows
            y = s * (d / 2 + 0.24) * (1 - t)
            box("snow" if r > 1 else "red", 0, y, h + 0.85 * t - 0.09, w + 0.5, 0.26, 0.1, rot=(s * -0.8, 0, 0), bevel=0.04)
    cyl("snow", 0, 0, h + 0.86, 0.13, w + 0.55, rot=XROT, seg=14)
    art.chimney(-0.55, 0.25, h + 0.45, 0.75, 0.3)
    for x, r in ((-1.0, 0.3), (0.95, 0.34), (-0.5, 0.2), (0.6, 0.18)):
        heap(x, -d / 2 - 0.12, r)


def bonfire():
    for i in range(9):
        a = i / 9 * math.tau
        ball("stone", 0.62 * math.cos(a), 0.5 * math.sin(a), 0.07, 0.15, 0.8)
    for a in (0.4, 1.4, 2.4):
        cyl("log", 0, 0, 0.16, 0.09, 0.95, rot=(math.pi / 2, 0, a), seg=12)
    for x, z, r, h, m in ((0, 0.18, 0.34, 1.05, "ember"), (-0.17, 0.18, 0.2, 0.62, "emberpale"), (0.18, 0.18, 0.19, 0.55, "emberpale"), (0, 0.2, 0.2, 0.6, "gold")):
        cyl(m, x, -0.05 if m == "gold" else 0, z, r, h, 0.01, seg=16, line=art.INK if m == "ember" else 0)


ALL = {
    **{f"sled-{n}": (lambda n=n: sled(n)) for n in range(4)},
    "ice": ice, "rock": rock, "trunk": lambda: trunk(1.7), "bar": lambda: trunk(6.4), "pickup": pickup, "gold": gold, "lantern": lantern, "gate": gate, "cabin": cabin, "bonfire": bonfire,
}
SHEETS = {"pip": (pip, 6), "chaser": (chaser, 8)}
WIDTH = {"gate": 900, "bar": 900, "cabin": 420, "ice": 340, "lantern": 170, "pickup": 200, "gold": 200}


def corners(sc, cam):
    inv = cam.rotation_euler.to_matrix().transposed()
    pts = [inv @ (o.matrix_world @ v.co) for o in sc.objects if o.type == "MESH" for v in o.data.vertices]
    return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]


def turned():
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.rotation_euler = VIEW.to_track_quat("Z", "Y").to_euler()
    bpy.context.view_layer.update()
    return cam


def shoot(sc, name, bounds=None, keep=None):
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.rotation_euler = VIEW.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    bpy.context.view_layer.update()
    lo, hi = bounds or corners(sc, cam)
    w, h = hi[0] - lo[0] + 0.06, hi[1] - lo[1] + 0.06
    px = WIDTH.get(name, 280)
    sc.render.resolution_x, sc.render.resolution_y = px, round(px * h / w)
    cam.data.ortho_scale = max(w, h)
    cam.location = cam.rotation_euler.to_matrix() @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 5))
    sc.cycles.samples = 32
    with tempfile.TemporaryDirectory() as tmp:
        art.snap(sc, Path(tmp) / "a.png")
        im = Image.open(Path(tmp) / "a.png").copy()
    if keep is None:
        im.save(OUT / f"{name}.webp", quality=88)
    else:
        keep.append(im)


# --- The road, painted flat. It repeats from top to bottom without a seam. ---

def noise(rng, n, scale):
    """Soft noise that wraps round on every side."""
    f = np.fft.fftfreq(n) * n
    fall = np.exp(-(f[:, None] ** 2 + f[None, :] ** 2) / (2 * scale**2))
    out = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * fall))
    return out / np.abs(out).max()


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


ROAD = 0.6
#: The snow beside the picture, GROUND in EscapeRun.tsx.
GROUND = "#D9E6F2"


def road(n=1024):
    rng = np.random.default_rng(4)
    big, mid, fine = noise(rng, n, 4), noise(rng, n, 16), noise(rng, n, 70)
    # Only the top half is kept, so make the halves alike.
    big, mid, fine = (a + np.roll(a, n // 2, 0) for a in (big, mid, fine))
    hexes = lambda *cs: [np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float) for c in cs]
    snow, shade, dirt, dark, pale = hexes("#EAF2FA", "#C3D6E8", "#C4A27C", "#9C7A58", "#DCC6A8")
    mix = lambda a, b, t: a + (b - a) * t[..., None]
    y, x = np.mgrid[0:n, 0:n] / n
    y = y * 2 % 1
    field = mix(np.broadcast_to(snow, (n, n, 3)), shade, step(mid + 0.5 * big + 0.3 * fine, 0.1, 0.9) * 0.8)
    path = mix(np.broadcast_to(dirt, (n, n, 3)), dark, step(mid * 0.7 + fine * 0.5, 0.0, 1.0) * 0.55)
    path = mix(path, pale, step(-mid * 0.7 + fine * 0.4, 0.15, 0.8) * 0.7)
    lane = ROAD / 3
    for k in range(3):
        c = 0.5 + (k - 1) * lane
        for s in (-1, 1):
            # Two ruts in each lane, worn by sleds, with wandering edges.
            rut = np.exp(-(((x - c - s * lane * 0.21 - 0.004 * np.sin(math.tau * (y * 2 + k * 0.3))) / 0.011) ** 2))
            path = mix(path, dark * 0.86, rut * (0.55 + 0.3 * fine))
    # Snow drifts lie between the lanes and mark them.
    for k in (-1, 1):
        d = np.abs(x - 0.5 - k * lane / 2 + 0.006 * np.sin(math.tau * (y * 3 + k)))
        path = mix(path, snow, step(0.017 + 0.014 * mid + 0.012 * np.sin(math.tau * (y * 5 + k * 0.2)) - d, -0.004, 0.008) * 0.92)
    # Loose patches of snow on the dirt.
    path = mix(path, snow, step(big * 0.5 + mid * 0.8 + fine * 0.25, 0.62, 0.74) * 0.85)
    edge = ROAD / 2 + 0.012 * np.sin(math.tau * (y * 2 + 0.1)) + 0.008 * np.sin(math.tau * (y * 5)) + 0.02 * mid
    out = np.abs(x - 0.5) - edge
    img = mix(path, dark * 0.75, step(out, -0.035, 0.0) * 0.6)
    img = mix(img, field, step(out, -0.004, 0.004))
    # The bank is bright on top and blue behind.
    img = mix(img, np.array([252.0, 254, 255]), step(out, 0, 0.006) * (1 - step(out, 0.012, 0.03)))
    img = mix(img, shade * 0.95, step(out, 0.025, 0.04) * (1 - step(out, 0.045, 0.09)) * 0.7)
    img = mix(img + 5 * fine[..., None], hexes(GROUND)[0], step(np.abs(x - 0.5), 0.4, 0.49))
    Image.fromarray(np.clip(img[: n // 2], 0, 255).astype(np.uint8)).save(OUT / "road.webp", quality=86)


def sky(w=1200, h=420):
    """The valley at sundown: the cold mountain, hills and far pines. Its foot is the horizon of the road."""
    rng = np.random.default_rng(9)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    y, x = y / h, x / w
    rgb = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
    img = np.zeros((h, w, 3))
    stops = [(0, "#5E97CC"), (0.4, "#A9C9E2"), (0.68, "#FBD9A6"), (1.0, "#FFB877")]
    for c in range(3):
        img[..., c] = np.interp(y, [s[0] for s in stops], [rgb(s[1])[c] for s in stops])
    sun = np.exp(-(((x - 0.3) * w / h) ** 2 + (y - 0.86) ** 2) / 0.03)
    img += (rgb("#FFF3CF") - img) * sun[..., None] * 0.9
    fine = noise(rng, 1200, 60)[:h]
    clouds = step(noise(rng, 1200, 7)[:h] * 1.0 + noise(rng, 1200, 22)[:h] * 0.35 - np.abs(y - 0.3) * 1.2, -0.15, 0.6)
    img += (rgb("#FFFAF2") - img) * clouds[..., None] * 0.7

    def ridge(peaks, rough, seed):
        r = np.random.default_rng(seed)
        line = np.ones(w)
        xs = np.arange(w) / w
        for px, top, wide in peaks:
            line = np.minimum(line, top + np.abs(xs - px) / wide)
        for f in (9, 23, 51, 110):
            line += rough / f * 6 * np.sin(xs * f * 6.28 + r.uniform(0, 6))
        return line

    def paint(line, lit, dark, soft=0.004):
        nonlocal img
        on = step(y - line[None], -soft, soft)
        slope = np.convolve(np.pad(np.gradient(line) * w, 20, 'edge'), np.ones(41) / 41, 'valid')
        side = step(slope[None] * 0.8 + fine * 1.6, -0.5, 0.5)
        col = rgb(lit) + (rgb(dark) - rgb(lit)) * side[..., None]
        img += (col - img) * on[..., None]
        return on

    far = ridge([(0.1, 0.58, 0.7), (0.36, 0.6, 0.6), (0.86, 0.52, 0.7)], 0.006, 1)
    paint(far, "#C4D3E8", "#9DB4D2")
    big = ridge([(0.62, 0.12, 0.42), (0.5, 0.36, 0.5), (0.76, 0.4, 0.5)], 0.008, 2)
    paint(big, "#F3F4FA", "#A7BBDA")
    rock = step(y - big[None] - 0.22 + fine * 0.35, 0, 0.1) * step(y - big[None], 0, 0.01) * step(noise(rng, 1200, 26)[:h] + fine * 0.3, 0.05, 0.3)
    img += (rgb("#8397BA") - img) * rock[..., None] * 0.55
    hills = ridge([(0.2, 0.76, 1.6), (0.9, 0.74, 1.6)], 0.006, 3)
    paint(hills, "#DCE6F1", "#B2C6DC")
    xs = np.arange(w)
    for tone, base, tall, gap, seed in (("#7F9DB6", 0.93, 0.1, 13, 4), ("#4F7389", 1.0, 0.15, 17, 5)):
        r = np.random.default_rng(seed)
        line = np.ones(w) * (base + 0.02)
        for cx in np.arange(0, w, gap) + r.uniform(-5, 5, len(np.arange(0, w, gap))):
            t = tall * r.uniform(0.6, 1.15)
            line = np.minimum(line, base - t + np.abs(xs - cx) / (gap * 0.62) * t)
        paint(line, tone, tone, 0.003)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(OUT / "sky.webp", quality=88)


def glow(n=192):
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1
    a = np.clip(1 - np.hypot(x, y), 0, 1) ** 1.8
    px = np.zeros((n, n, 4), np.uint8)
    px[..., :3] = (255, 190, 92)
    px[..., 3] = a * 200
    Image.fromarray(px, "RGBA").save(OUT / "glow.webp", quality=80)


def sheet(name):
    """Every frame in the same box, wide enough for all of them."""
    draw, n = SHEETS[name]
    frames, lo, hi = [], [9e9] * 3, [-9e9] * 3
    for measure in (True, False):
        for i in range(n):
            sc = art.stage()
            draw(i / n)
            if measure:
                a, b = corners(sc, turned())
                lo, hi = [min(p) for p in zip(lo, a)], [max(p) for p in zip(hi, b)]
            else:
                shoot(sc, name, (lo, hi), frames)
    w, h = frames[0].size
    out = Image.new("RGBA", (w * n, h))
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    out.save(OUT / f"{name}.webp", quality=88)
    print(name, "frame", w, h)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    names = art.args or [*ALL, *SHEETS, "road", "sky", "glow"]
    for name in names:
        if name == "road":
            road()
            continue
        if name in SHEETS:
            sheet(name)
            continue
        if name == "sky":
            sky()
            continue
        if name == "glow":
            glow()
            continue
        bounds = None
        if name.startswith("sled"):
            # All four fill the same frame, so the sled stays put when a log goes.
            sc = art.stage()
            sled(3)
            bounds = corners(sc, turned())
        art.rng.seed(name)
        sc = art.stage()
        ALL[name]()
        shoot(sc, name, bounds)


if __name__ == "__main__":
    main()
