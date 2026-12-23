"""Draws the ground of the whole 3x3 world, seen and lit the way the buildings are.

  blender -b --factory-startup -P scripts/build-ground.py -- [--out assets/game/ground] [--size 1536] [--season summer] [--town camp] [tile ...]

`--yard` draws only the clearing round the camp's mine, see-through at its edge, to <out>/yard/<season>.webp. The game
lays it over the tiles once the wall takes the mine in. Its walls are those of `MINE_YARDS` in src/game/town.ts.

Each season has its own folder, at 1152 px: gold is drawn with `--town wide`, autumn, frost and snow with `--town big`.

The ground colours are painted first (meadow, worn paths, forest floor), then small things are
scattered on top in 3D: grass, flowers, pebbles, ferns and mushrooms. Nothing here is big enough
to look like it blocks the way or could be chopped. Tiles are named column-row, such as 1-1.
Positions are in % of the world, the same as src/game/world.ts.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def option(flag, default):
    if flag not in args:
        return default
    at = args.index(flag)
    value = args[at + 1]
    del args[at:at + 2]
    return value


OUT = Path(option("--out", ROOT / "assets/game/ground")).resolve()
SIZE = int(option("--size", 1536))
YARD_ONLY = "--yard" in args
args = [a for a in args if a != "--yard"]
SEASON = option("--season", "summer")
TOWN = option("--town", "camp")
MAP = 3
UNITS = 40.0  # world width, at the scale the buildings are modelled in
VIEW = Vector((0, -1, 0.6505)).normalized()  # the buildings' camera, turned so screen right is +x
TILT = VIEW.z
PX = 2048  # painted colour map
rng = random.Random(11)
nrng = np.random.default_rng(11)

# The clearing around the town: left, right, top, bottom. It grows with `townOf` in src/game/town.ts.
LEFT, RIGHT, TOP, BOTTOM = {"camp": (100 / 3, 200 / 3, 100 / 3, 200 / 3), "wide": (24.3, 75.7, 100 / 3, 200 / 3), "big": (24.3, 75.7, 21.4, 200 / 3)}[TOWN]
MINE = (50.0, 14.67)
# Width in %, then the points it runs through. Matches PLOTS and PADS in src/game/world.ts.
PATHS = [
    (2.9, [(50, 61), (50, 66)]),
    (2.0, [(50, 66), (50.6, 70), (48.6, 76), (50.8, 83), (49.4, 91), (50.5, 101)]),
    (1.9, [(50, 50.4), (45.6, 50.2), (40.9, 48.2)]),
    (1.9, [(50, 50.4), (54.4, 50.2), (59.1, 48.2)]),
    (1.7, [(45.8, 50.2), (44.9, 55.4), (46, 60.4), (50, 62.6)]),
    (1.7, [(54.2, 50.2), (55.1, 55.4), (54, 60.4), (50, 62.6)]),
    (1.6, [(45.2, 57.4), (40.9, 59.2)]),
    (1.6, [(54.8, 57.4), (59.1, 59.2)]),
]
PLAZAS = [((50, 50.4), 4.4, 3.0), ((50, 62), 4.6, 2.8)]
if TOWN == "camp":
    PLAZAS.append((MINE, 4.6, 3.6))
else:
    # To the yards on both sides, and round the hut to the one behind it.
    PATHS += [(1.7, [(x(40.9), 48.2), (x(36.6), 47.6), (x(32.4), 48.4)]) for x in (lambda v: v, lambda v: 100 - v)]
    PATHS += [(1.6, [(x(40.9), 59.2), (x(36.8), 59.8), (x(32.4), 59.2)]) for x in (lambda v: v, lambda v: 100 - v)]
if TOWN == "big":
    PATHS += [(1.7, [(45.6, 50.2), (44.8, 44), (45, 38.6), (46.4, 35.8)]), (1.7, [(38.4, 35.4), (46, 36), (54, 35.6), (61.6, 35.4)])]

# The walls of the mine's yard: left, right, top, bottom, and how far past them the picture goes.
YARD, YARD_EDGE = (54.2, 65.8, 63.5, 81.6), 4.0
if YARD_ONLY:
    PATHS += [(1.8, [(51, 64.5), (55.6, 67.4), (58.6, 71.6), (60, 75)])]
    PLAZAS.append(((60, 76.6), 3.6, 2.9))

# Lawn, forest floor from shade to light, the step between them, dirt, and the turf along a path.
SEASONS = {
    "summer": dict(
        lawn=("#5FA24A", "#6FB150", "#4F9244", "#86BE58"), wood=("#2F6B3E", "#25583A", "#3F7D42", "#4A6538", "#4F8C48"),
        edge="#417F43", dirt=("#BF9158", "#D0A468", "#A87B49"), rim="#3E7A3A",
        bits=("#5AA044", "#7CBB50", "#2F7040", "#3C8245", "#4C8F48"), petals=("#F3EFE2", "#E58BA6", "#7FA6E0")),
    "gold": dict(
        lawn=("#A3A743", "#B9B54B", "#8E983F", "#D3BE58"), wood=("#4C6E37", "#3F6034", "#6E803B", "#7C6C35", "#8E8D42"),
        edge="#6C833D", dirt=("#BF9158", "#D0A468", "#A87B49"), rim="#6E823A",
        bits=("#8FA141", "#BDB650", "#517239", "#A08638", "#728642"), petals=("#F3EFE2", "#EE9A4A", "#E9C64A")),
    "autumn": dict(
        lawn=("#B08F40", "#C49E45", "#9E863D", "#DAAC50"), wood=("#6F5832", "#5E4C2F", "#8C6335", "#A2642F", "#9C7C3A"),
        edge="#866D39", dirt=("#A97F50", "#BC925E", "#936B43"), rim="#8F7736",
        bits=("#AD8C3C", "#D2A549", "#7C5C30", "#B8682D", "#907036"), petals=("#F1E3C4", "#D9653A", "#B8506A")),
    "frost": dict(
        lawn=("#86AE99", "#9BC0AC", "#76A08E", "#BAD4C8"), wood=("#41706B", "#386162", "#58857E", "#617F7C", "#729C92"),
        edge="#5B8B81", dirt=("#A79A86", "#BBAF9C", "#918571"), rim="#6E9A89",
        bits=("#84AD98", "#CADFD7", "#4C7872", "#63918A", "#A9C7BE"), petals=("#F4F8FA", "#BFD3EE", "#D6C6E8")),
    "snow": dict(
        lawn=("#C6D4E1", "#D2DEE9", "#B4C7D8", "#DFE8F0"), wood=("#94ADC2", "#84A0B7", "#A8BDCF", "#8299AA", "#B7C9D8"),
        edge="#A9BED0", dirt=("#B09A80", "#C4B097", "#9C866C"), rim="#AABFD1",
        bits=("#B9CAD3", "#F2F6FA", "#7F9BA3", "#A9BDC8", "#DCE6EE"), petals=("#FFFFFF", "#D9E6F4", "#C7DAF0")),
}
LOOK = SEASONS[SEASON]


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloud(scale):
    """Seamless blotchy noise, about 0 to 1, with blotches `scale` % of the world wide."""
    f = np.fft.fftfreq(PX) * PX
    d = np.hypot(*np.meshgrid(f, f))
    k = 100 / scale
    n = np.fft.ifft2(np.fft.fft2(nrng.standard_normal((PX, PX))) * np.exp(-((d / k) ** 2))).real
    return np.clip(0.5 + n / n.std() * 0.2, 0, 1)


def linear(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def blend(base, over, amount):
    return base + (over - base) * amount[..., None]


ys, xs = np.mgrid[0:PX, 0:PX] / PX * 100
wob_x, wob_y = (cloud(3.2) - 0.5) * 2.6 + (cloud(0.9) - 0.5) * 0.9, (cloud(3.2) - 0.5) * 2.6 + (cloud(0.9) - 0.5) * 0.9


def path_field():
    """1 in the middle of a path, falling through 0.5 at its edge."""
    best = np.full((PX, PX), -9.0)
    x, y = xs + wob_x * 0.6, ys + wob_y * 0.6
    for w, pts in PATHS:
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            dx, dy = bx - ax, by - ay
            t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            best = np.maximum(best, w / 2 - np.hypot(x - ax - t * dx, y - ay - t * dy))
    for (cx, cy), rx, ry in PLAZAS:
        best = np.maximum(best, (1 - np.hypot((x - cx) / rx, (y - cy) / ry)) * min(rx, ry))
    # South of the camp the trail is half grown over.
    grown = smooth(ys, 66, 76) * (0.25 + 1.1 * smooth(cloud(2.4), 0.5, 0.75))
    return best - (grown * (xs < 53) if YARD_ONLY else grown)


def camp_field():
    """How deep inside the clearing a point is, in %, with a ragged edge."""
    x, y = xs + wob_x * 1.5, ys + wob_y * 1.5
    qx, qy = np.abs(x - (LEFT + RIGHT) / 2) - ((RIGHT - LEFT) / 2 - 3.2), np.abs(y - (TOP + BOTTOM) / 2 - 0.6) - ((BOTTOM - TOP) / 2 - 2.6)
    return 4.4 - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))


def yard_field():
    """The same for the mine's yard, from just inside the camp to just past its walls."""
    l, r, t, b = YARD
    x, y = xs + wob_x * 0.8, ys + wob_y * 0.8
    qx, qy = np.abs(x - (l + r) / 2) - ((r - l) / 2 - 1), np.abs(y - (t + b) / 2) - ((b - t) / 2 - 1)
    return 3 - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))


PATH, CLEAR = path_field(), camp_field()
if YARD_ONLY:
    INSIDE = yard_field()
    CLEAR = np.maximum(CLEAR, INSIDE)


def paint():
    big, mid, fine = cloud(7), cloud(2.2), cloud(0.45)
    lawn = np.broadcast_to(linear(LOOK["lawn"][0]), (PX, PX, 3)).copy()
    lawn = blend(lawn, linear(LOOK["lawn"][1]), smooth(big, 0.5, 0.56) * 0.75)
    lawn = blend(lawn, linear(LOOK["lawn"][2]), smooth(mid, 0.6, 0.66) * 0.6)
    lawn = blend(lawn, linear(LOOK["lawn"][3]), smooth(cloud(1.6), 0.7, 0.75) * 0.55)
    wood = np.broadcast_to(linear(LOOK["wood"][0]), (PX, PX, 3)).copy()
    wood = blend(wood, linear(LOOK["wood"][1]), smooth(cloud(5), 0.45, 0.62) * 0.7)
    wood = blend(wood, linear(LOOK["wood"][2]), smooth(cloud(2.6), 0.56, 0.68) * 0.55)
    wood = blend(wood, linear(LOOK["wood"][3]), smooth(cloud(1.8), 0.68, 0.76) * 0.4)
    wood = blend(wood, linear(LOOK["wood"][4]), smooth(cloud(1.3), 0.74, 0.82) * 0.35)
    # Two steps down from the sunny clearing into the shade.
    col = blend(wood, linear(LOOK["edge"]), smooth(CLEAR, -1.6, -1.3))
    col = blend(col, lawn, smooth(CLEAR, 0, 0.3))
    dirt = np.broadcast_to(linear(LOOK["dirt"][0]), (PX, PX, 3)).copy()
    dirt = blend(dirt, linear(LOOK["dirt"][1]), smooth(cloud(1.7), 0.52, 0.6) * 0.7)
    dirt = blend(dirt, linear(LOOK["dirt"][2]), smooth(cloud(1.1), 0.66, 0.72) * 0.55)
    shade = 1 - 0.42 * smooth(-CLEAR, 0, 2)
    dirt = dirt * shade[..., None]
    col = blend(col, linear(LOOK["rim"]), smooth(PATH, -0.34, -0.26) * 0.55)
    col = blend(col, dirt, smooth(PATH, -0.03, 0.05))
    # The turf stands a little higher than the path, so its upper lip throws a shadow.
    above = np.roll(PATH, round(0.32 / 100 * PX), axis=0)
    lip = smooth(PATH, 0, 0.06) * (1 - smooth(above, 0, 0.12))
    col = blend(col, linear("#6E4A2A"), lip * 0.62)
    return col * (0.9 + 0.2 * fine)[..., None]


def field_at(field, x, y):
    return field[min(PX - 1, max(0, int(y / 100 * PX))), min(PX - 1, max(0, int(x / 100 * PX)))]


def at(x, y, z=0.0):
    """World % to where it stands on the ground plane."""
    return Vector(((x - 50) / 100 * UNITS, -(y - 50) / 100 * UNITS / TILT, z))


def material(name, color, vary=0.25):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.8
    info = nt.nodes.new("ShaderNodeObjectInfo")
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value, ramp.inputs["To Max"].default_value = 1 - vary, 1 + vary
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Color"].default_value = [*linear(color), 1]
    nt.links.new(info.outputs["Random"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs[0], hsv.inputs["Value"])
    nt.links.new(hsv.outputs[0], b.inputs["Base Color"])
    return m


def mesh(name, parts):
    """Joins (vertices, faces, material) pieces into one mesh that many objects share."""
    me = bpy.data.meshes.new(name)
    verts, faces, mats, which = [], [], [], []
    for vs, fs, m in parts:
        if m not in mats:
            mats.append(m)
        which += [mats.index(m)] * len(fs)
        faces += [[i + len(verts) for i in f] for f in fs]
        verts += [tuple(v) for v in vs]
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    for p, i in zip(me.polygons, which):
        p.material_index = i
        p.use_smooth = True
    return me


def blade(m, a, lean, h, w, base=(0, 0)):
    """One leaf of grass curving outward."""
    c, s = math.cos(a), math.sin(a)
    vs, n = [], 4
    for i in range(n + 1):
        t = i / n
        out, z, half = lean * t * t, h * t * (1 - 0.25 * t * lean / max(h, 0.01)), w * (1 - t) ** 0.7
        for k in (-1, 1):
            vs.append((base[0] + c * out - s * half * k, base[1] + s * out + c * half * k, z))
    return vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], m


def dome(m, r, h, z=0.0, at_=(0, 0), seg=12, rings=5, rough=0.0):
    vs, fs = [], []
    for j in range(rings):
        e = j / rings * math.pi / 2
        for i in range(seg):
            a = i / seg * math.tau
            k = 1 + rng.uniform(-rough, rough)
            vs.append((at_[0] + r * k * math.cos(e) * math.cos(a), at_[1] + r * k * math.cos(e) * math.sin(a), z + h * math.sin(e)))
    vs.append((at_[0], at_[1], z + h))
    for j in range(rings - 1):
        for i in range(seg):
            fs.append((j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i))
    top = (rings - 1) * seg
    fs += [(top + i, top + (i + 1) % seg, len(vs) - 1) for i in range(seg)]
    return vs, fs, m


def tuft(m, n, h, w=0.028, spread=0.05):
    out = []
    for i in range(n):
        a = i / n * math.tau + rng.uniform(-0.4, 0.4)
        out.append(blade(m, a, rng.uniform(0.3, 0.8) * h, h * rng.uniform(0.7, 1.1), w,
                         (rng.uniform(-spread, spread), rng.uniform(-spread, spread))))
    return out


def fern(m, n=7, r=0.42):
    out = []
    for i in range(n):
        a = i / n * math.tau + rng.uniform(-0.25, 0.25)
        out.append(blade(m, a, r * rng.uniform(0.8, 1.1), 0.3, 0.075))
    return out


def flower(petal, heart, stem, r=0.06):
    out = tuft(stem, 4, 0.13)
    for _ in range(3):
        x, y, h = rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), rng.uniform(0.13, 0.2)
        out.append(blade(stem, 0, 0.01, h, 0.014, (x, y)))
        for i in range(5):
            a = i / 5 * math.tau
            out.append(dome(petal, r * 0.62, 0.02, h, (x + r * 0.75 * math.cos(a), y + r * 0.75 * math.sin(a)), 8, 2))
        out.append(dome(heart, r * 0.5, 0.045, h, (x, y), 8, 3))
    return out


def mushroom(cap, stalk, spot):
    out = []
    for x, y, s in ((0, 0, 1.0), (0.17, -0.06, 0.65), (-0.12, -0.1, 0.5)):
        out.append(dome(stalk, 0.045 * s, 0.2 * s, 0, (x, y), 8, 3))
        out.append(dome(cap, 0.13 * s, 0.11 * s, 0.12 * s, (x, y), 14, 5))
        for a, e in ((-1.6, 0.5), (-0.5, 0.75), (-2.6, 0.8), (0.9, 0.6)):
            rr = 0.13 * s * math.cos(e)
            out.append(dome(spot, 0.024 * s, 0.02 * s, 0.12 * s + 0.11 * s * math.sin(e) - 0.004, (x + rr * math.cos(a), y + rr * math.sin(a)), 7, 2))
    return out


def scatter(meshes, tries, keep, size=(0.8, 1.2)):
    """Drops copies at random places where `keep(clear, path)` gives a chance above the dice."""
    for _ in range(tries):
        x, y = rng.uniform(-1, 101), rng.uniform(-1, 102)
        if rng.random() > keep(field_at(CLEAR, x, y), field_at(PATH, x, y)):
            continue
        ob = bpy.data.objects.new("bit", rng.choice(meshes))
        s = rng.uniform(*size)
        ob.matrix_world = Matrix.Translation(at(x, y)) @ Matrix.Rotation(rng.uniform(0, math.tau), 4, "Z") @ Matrix.Scale(s, 4)
        bpy.context.collection.objects.link(ob)


def ground():
    img = bpy.data.images.new("ground", PX, PX, float_buffer=True)
    img.colorspace_settings.name = "Linear Rec.709"
    rgba = np.ones((PX, PX, 4), np.float32)
    rgba[..., :3] = paint()[::-1]
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    pad = 0.04  # a little ground beyond the world, so its edge never shows
    a, b = at(-100 * pad, 100 + 100 * pad), at(100 + 100 * pad, -100 * pad)
    me = bpy.data.meshes.new("ground")
    me.from_pydata([(a.x, a.y, 0), (b.x, a.y, 0), (b.x, b.y, 0), (a.x, b.y, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((-pad, -pad), (1 + pad, -pad), (1 + pad, 1 + pad), (-pad, 1 + pad))):
        uv.data[i].uv = c
    m = bpy.data.materials.new("ground")
    m.use_nodes = True
    nt = m.node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image, tex.extension, tex.interpolation = img, "EXTEND", "Cubic"
    nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    nt.links.new(tex.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
    me.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new("ground", me))


def bits():
    grass, light, deep, leaf, moss = (material(n, c) for n, c in zip(("grass", "light", "deep", "fern", "moss"), LOOK["bits"]))
    stone, slate = material("stone", "#A9AFB0", 0.15), material("slate", "#6F8078", 0.15)
    petals = LOOK["petals"]
    white, heart = material("white", petals[0], 0.05), material("heart", "#E9B23C", 0.1)
    pink, blue = material("pink", petals[1], 0.12), material("blue", petals[2], 0.12)
    cap, stalk = material("cap", "#C4472F", 0.15), material("stalk", "#EFE2C4", 0.05)

    def meadow(c, p):
        return 1.0 if c > 0.2 and p < -0.15 else 0.0

    def shade(c, p):
        return 1.0 if c < -0.6 and p < -0.1 else 0.0

    def rim(c, p):
        return 1.0 if -0.55 < p < 0.02 else 0.0
    short = [mesh("short", tuft(m, 5, 0.17)) for m in (grass, grass, light)]
    scatter(short, 26000, lambda c, p: 0.32 * meadow(c, p))
    scatter(short, 60000, lambda c, p: 0.55 * rim(c, p) * (c > 0), (0.8, 1.3))
    scatter([mesh("tall", tuft(light, 7, 0.27)) for _ in range(3)], 9000, lambda c, p: 0.14 * meadow(c, p))
    bloom = {"summer": 0.12, "gold": 0.12, "autumn": 0.07, "frost": 0.04, "snow": 0.0}[SEASON]
    scatter([mesh("flower", flower(m, heart, grass)) for m in (white, white, pink, blue)], 6000, lambda c, p: bloom * meadow(c, p) * (p < -0.6), (0.9, 1.35))
    scatter([mesh("shade", tuft(m, 6, 0.24)) for m in (deep, leaf, moss)], 16000, lambda c, p: 0.3 * shade(c, p), (0.8, 1.5))
    scatter([mesh("fern", fern(m)) for m in (leaf, moss, deep)], 7000, lambda c, p: 0.2 * shade(c, p), (0.7, 1.25))
    # The tree line: ferns crowd the edge of the clearing.
    scatter([mesh("edge", fern(m, 8)) for m in (leaf, moss)], 14000, lambda c, p: 0.5 * (-1.5 < c < 0.1) * (p < -0.4), (0.7, 1.2))
    scatter([mesh("mushroom", mushroom(cap, stalk, white))], 3000, lambda c, p: (0 if SEASON == "snow" else 0.045) * shade(c, p), (1.1, 1.7))
    pebble = [mesh("pebble", [dome(m, 0.07, 0.05, 0, seg=9, rings=3, rough=0.12)]) for m in (stone, slate, stone)]
    scatter(pebble, 40000, lambda c, p: 0.2 * rim(c, p) + 0.035 * (p > 0.1), (0.5, 1.3))
    rock = [mesh("rock", [dome(m, 0.2, 0.16, -0.02, seg=9, rings=3, rough=0.16), dome(m, 0.11, 0.09, -0.01, (0.2, -0.08), 8, 3, 0.14)])
            for m in (stone, slate)]
    scatter(rock, 3500, lambda c, p: 0.05 * meadow(c, p) + 0.06 * shade(c, p), (0.7, 1.35))
    if SEASON in ("gold", "autumn"):
        fallen = [mesh("fallen", [dome(material("fallen", c, 0.15), 0.07, 0.02, 0, seg=6, rings=2, rough=0.3)]) for c in ("#D9762E", "#C2502C", "#E2A93B")]
        few = 0.35 if SEASON == "gold" else 1
        scatter(fallen, 16000, lambda c, p: few * (0.12 * meadow(c, p) + 0.35 * shade(c, p) + 0.3 * (-1.5 < c < 0.1)), (0.7, 1.5))
    if SEASON in ("frost", "snow"):
        drift = [mesh("drift", [dome(material("drift", "#C9D8E5" if SEASON == "snow" else "#B9D0CE", 0.04), 0.34, 0.09, -0.02, seg=14, rings=4, rough=0.08)])]
        few = 0.25 if SEASON == "frost" else 1
        scatter(drift, 5000, lambda c, p: few * (0.03 * meadow(c, p) + 0.12 * shade(c, p)), (0.5, 1.5))


def stage():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except (KeyError, TypeError):
        pass
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("sky")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.75, 0.85, 1.0, 1), 0.6
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 2.7, 0.12, (1.0, 0.93, 0.8)
    sun.rotation_euler = Vector((-0.424, -0.636, 1.0)).to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = "ORTHO", UNITS / MAP, 500
    cam.rotation_euler = VIEW.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.quality = 84
    return sc, cam


def draw_yard(sc, cam):
    l, r, t, b = YARD
    l, r, t, b = l - YARD_EDGE, r + YARD_EDGE, t - YARD_EDGE, b + YARD_EDGE
    across, down = r - l, b - t
    sc.render.resolution_x, sc.render.resolution_y = round(SIZE * across / 100 * MAP), round(SIZE * down / 100 * MAP)
    cam.data.ortho_scale = UNITS * max(across, down) / 100
    cam.location = at((l + r) / 2, (t + b) / 2) + VIEW * 120
    out = OUT / "yard" / f"{SEASON}.webp"
    out.parent.mkdir(parents=True, exist_ok=True)
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = str(out.with_suffix(".png"))
    bpy.ops.render.render(write_still=True)
    from PIL import Image
    img = Image.open(out.with_suffix(".png")).convert("RGB")
    box = [round(v / 100 * PX) for v in (l, t, r, b)]
    # Fades out over the last step into the shade, and before the picture ends.
    edge = np.minimum.reduce([xs - l, r - xs, ys - t, b - ys])
    alpha = smooth(INSIDE, -1.5, -0.7) * smooth(edge, 0, 0.8)
    mask = Image.fromarray((alpha * 255).astype(np.uint8)).crop(box).resize(img.size)
    img.putalpha(mask)
    img.save(out, quality=84)
    out.with_suffix(".png").unlink()


def fog():
    """A soft square for land not explored yet. Neighbours fade into each other across the tile line."""
    n = 128
    d = np.abs((np.arange(n) + 0.5) / n * 2 - 1) * 4 / 3  # 1 at the tile's edge, 4/3 at the picture's
    side = 1 - smooth(d, 0.72, 1.28)
    rgba = np.ones((n, n, 4), np.float32)
    rgba[..., :3] = (0.09, 0.17, 0.13)
    rgba[..., 3] = np.outer(side, side) * 0.62
    img = bpy.data.images.new("fog", n, n, alpha=True)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw, img.file_format = str(OUT / "fog.png"), "PNG"
    img.save()


OUT.mkdir(parents=True, exist_ok=True)
scene, camera = stage()
if not YARD_ONLY:
    fog()
ground()
bits()
if YARD_ONLY:
    draw_yard(scene, camera)
    sys.exit()
for r in range(MAP):
    for c in range(MAP):
        if args and f"{c}-{r}" not in args:
            continue
        camera.location = at((c + 0.5) * 100 / MAP, (r + 0.5) * 100 / MAP) + VIEW * 120
        scene.render.filepath = str(OUT / f"{c}-{r}.webp")
        bpy.ops.render.render(write_still=True)
