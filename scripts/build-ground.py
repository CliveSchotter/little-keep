"""Draws the ground of the 3x3 world of one land, seen and lit the way the buildings are.

  python3 scripts/build-ground.py -- --land 3 [--yard] [--out assets/game/ground] [--size 1152] [--samples 16] [tile ...]

It needs `pip install bpy numpy`, or runs in Blender with `blender -b --factory-startup -P`. Roads, water, rocks, fields and
the clearing of the town come from src/data/lands.json, the file the game reads too. If a land changes there, draw it again.
Each land has its own folder, <out>/<land>; the first one's tiles lie in <out> itself, at 1536 px.

`--yard` draws only the clearing round the camp's mine, see-through at its edge, to <out>/yard/<land>.webp. The game
lays it over the tiles once the wall takes the mine in.

The ground colours are painted first (meadow, worn paths, forest floor), then small things are
scattered on top in 3D: grass, flowers, pebbles, ferns and mushrooms. Tiles are named column-row, such as 1-1.
Positions are in % of the world, the same as src/game/world.ts.
"""
import json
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
N = int(option("--land", 1))
SAMPLES = int(option("--samples", 16))
LV = json.loads((ROOT / "src/data/lands.json").read_text())[str(N)]
for key in ("water", "lakes", "fields", "rocks", "rings"):
    LV.setdefault(key, [])
SEASON = LV["look"]
MAP = 3
UNITS = 40.0  # world width, at the scale the buildings are modelled in
VIEW = Vector((0, -1, 0.6505)).normalized()  # the buildings' camera, turned so screen right is +x
TILT = VIEW.z
PX = 2048  # painted colour map
rng = random.Random(11)
nrng = np.random.default_rng(11)


RING, GATE, SIDE = LV["ring"], LV["gate"], LV["side"]
# The clearing reaches a little past the walls.
LEFT, RIGHT, TOP, BOTTOM = RING["l"] - 4, RING["r"] + 4, RING["t"] - 4, RING["b"] + 3.5
# The walls of the mine's yard, as `yardOf` in src/game/town.ts has them, and how far past them its picture goes.
YARD = (*sorted((GATE + SIDE * 4.2, GATE + SIDE * 15.8)), RING["b"], RING["b"] + 18.1)
YARD_EDGE = 4.0


def town_paths():
    """A path from the gate to Old Quill's fire, and one from there or the gate to the door of every building."""
    gate = (GATE, RING["b"] - 2.5)
    fire = (LV["quill"][0], LV["quill"][1] + 2.6)
    paths = [(2.6, road) for road in LV["roads"][:1]] + [(2.2, road) for road in LV["roads"][1:]]
    paths.append((2.2, [(GATE, RING["b"] + 1), gate, ((gate[0] + fire[0]) / 2 + 1, (gate[1] + fire[1]) / 2), fire]))
    for x, y in LV["plots"].values():
        door = (x, y + 3.2)
        end = min((fire, gate), key=lambda p: math.dist(p, door))
        paths.append((1.6, [door, ((door[0] + end[0]) / 2, door[1] * 0.65 + end[1] * 0.35), end]))
    return paths, [(fire, 3.8, 2.7), (gate, 3.2, 2.0)]


PATHS, PLAZAS = town_paths()
if "plaza" in LV:
    PLAZAS.append((tuple(LV["plaza"][:2]), *LV["plaza"][2:]))
MINE = (GATE + SIDE * 10, RING["b"] + 12.8)
if YARD_ONLY:
    door = GATE + SIDE * 6.4
    PATHS.append((1.8, [(door, RING["b"] - 1), (door + SIDE * 0.5, RING["b"] + 3), (door + SIDE * 2, RING["b"] + 7.5), (MINE[0], MINE[1] - 1)]))
    PLAZAS.append((MINE, 3.6, 2.9))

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

def V(base,**k): return dict(SEASONS[base],**k)
SEASONS.update(
 birch=V("gold",lawn=("#B7B84A","#C9C558","#9DA544","#DDCE68"),wood=("#7E8A3C","#6C7C38","#969A48","#9A8140","#A8A04C"),edge="#8E9643",rim="#7E8C3E"),
 amber=V("autumn",lawn=("#C98B3E","#D89E48","#B47A3A","#E6B058"),wood=("#8A4F2C","#784428","#A35A2E","#B8622C","#A9743A"),edge="#9C6234",rim="#9A6A34"),
 marsh=V("autumn",lawn=("#7F9A4E","#8FA85A","#6E8A48","#A3B467"),wood=("#4A6440","#3E583C","#5E7444","#6A6A3E","#748450"),edge="#5C7646",rim="#5E7844",dirt=("#8F7A54","#A08A62","#7C6A48"),bits=("#7E9A50","#A7B868","#4E6A40","#6A7C44","#5E8050")),
 fairy=V("summer",lawn=("#5DAF9A","#6EC0A6","#4C9C8E","#8AD0B4"),wood=("#4B4A86","#403F78","#5C5A9A","#6C4F94","#6A72AC"),edge="#4E7C96",rim="#4A8C8C",dirt=("#C9A6B8","#DAB9C8","#B391A6"),bits=("#5FB69C","#94DAB8","#5A56A0","#7A62B0","#6C80B8"),petals=("#FFF3FA","#FF9AD0","#C9A0FF")),
 deep=V("snow",lawn=("#E3E4EE","#EEEDF4","#CFD5E6","#F8F5F8"),wood=("#A9AECB","#989EC0","#BFC2D9","#8E93B4","#D2D2E4"),edge="#C6CADF",rim="#C0C6DC"),
)
KIND={"birch":"gold","amber":"autumn","marsh":"summer","fairy":"summer","deep":"snow"}.get(SEASON,SEASON)
LOOK = SEASONS[SEASON]
SEASON=KIND


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cloud(scale):
    """Seamless blotchy noise, about 0 to 1, with blotches `scale` percent of the world wide."""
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
    grown = smooth(ys, RING["b"] + 3, RING["b"] + 13) * (0.25 + 1.1 * smooth(cloud(2.4), 0.5, 0.75))
    return best - (grown * (np.abs(xs - MINE[0]) > 7) if YARD_ONLY else grown)


def camp_field():
    """How deep inside the clearing a point is, in %, with a ragged edge."""
    x, y = xs + wob_x * 1.5, ys + wob_y * 1.5
    if LV.get("round"):
        return (1-np.hypot((x-(LEFT+RIGHT)/2)/((RIGHT-LEFT)/2+3),(y-(TOP+BOTTOM)/2)/((BOTTOM-TOP)/2+3)))*((RIGHT-LEFT)/2+3)
    qx, qy = np.abs(x - (LEFT + RIGHT) / 2) - ((RIGHT - LEFT) / 2 - 3.2), np.abs(y - (TOP + BOTTOM) / 2 - 0.6) - ((BOTTOM - TOP) / 2 - 2.6)
    return 4.4 - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))


def yard_field():
    """The same for the mine's yard, from just inside the camp to just past its walls."""
    l, r, t, b = YARD
    x, y = xs + wob_x * 0.8, ys + wob_y * 0.8
    qx, qy = np.abs(x - (l + r) / 2) - ((r - l) / 2 - 1), np.abs(y - (t + b) / 2) - ((b - t) / 2 - 1)
    return 3 - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0))


PATH, CLEAR = path_field(), camp_field()
def wet_field():
    best=np.full((PX,PX),-9.0); x,y=xs+wob_x*.8,ys+wob_y*.8
    for w,pts in LV["water"]:
        pts=smoothline(pts)
        for (ax,ay),(bx,by) in zip(pts,pts[1:]):
            dx,dy=bx-ax,by-ay; t=np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
            best=np.maximum(best,w/2-np.hypot(x-ax-t*dx,y-ay-t*dy))
    for cx,cy,rx,ry in LV["lakes"]:
        best=np.maximum(best,(1-np.hypot((x-cx)/rx,(y-cy)/ry))*min(rx,ry))
    return best
def smoothline(p,k=6):
    out=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for j in range(k):
            t=j/k; out.append(tuple(.5*(2*q+(r-o)*t+(2*o-5*q+4*r-s)*t*t+(3*q-o-3*r+s)*t**3) for o,q,r,s in zip(a,b,c,d)))
    return out+[p[-1]]
WET=wet_field()
def crop_field():
    best=np.full((PX,PX),-9.0)
    for l,r,t,b in LV["fields"]:
        best=np.maximum(best,np.minimum.reduce([xs+wob_x*.25-l,r-xs-wob_x*.25,ys+wob_y*.25-t,b-ys-wob_y*.25]))
    return best
CROP=crop_field()
CLEAR=np.where(CROP>-1.6,np.maximum(CLEAR,CROP+1.8),CLEAR)
CLEAR=np.where(WET>-2.4,np.maximum(CLEAR,.5*(WET+2.6)),CLEAR)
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
    furrow=smooth(np.sin(ys*2*np.pi/1.5+wob_x*.6),-.2,.35)
    soil=blend(np.broadcast_to(linear("#8A5C34"),(PX,PX,3)).copy(),linear("#D9A63C"),furrow)
    col=blend(col,soil,smooth(CROP,0,.12))
    if LV.get("ice"): deepc,shal,bank="#9CC9E8","#D4ECF8","#EFF6FB"
    elif LV["look"] == "fairy": deepc,shal,bank="#4B8FD6","#86D3EE","#C9B7E6"
    elif LV["look"] == "marsh": deepc,shal,bank="#3E8094","#6DB3AE","#9C8A5A"
    else: deepc,shal,bank="#3F92C4","#7CC9DE","#C9A968"
    w=blend(np.broadcast_to(linear(shal),(PX,PX,3)).copy(),linear(deepc),smooth(WET,.5,2.2))
    rip=smooth(np.sin(ys*2.6+wob_x*3+3*cloud(6)),.86,.97)*smooth(cloud(2.5),.5,.62)
    w=blend(w,linear("#F2FBFF"),rip*(.35 if not LV.get("ice") else .7))
    col=blend(col,linear(bank),smooth(WET,-.7,-.5))
    col=blend(col,linear("#4E3B2A" if not LV.get("ice") else "#8FB4CE"),smooth(WET,-.12,-.04)*.6)
    col=blend(col,w,smooth(WET,.02,.12))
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


def scatter(meshes, tries, keep, size=(0.8, 1.2), field_ok=False):
    """Drops copies at random places where `keep(clear, path)` gives a chance above the dice."""
    for _ in range(tries):
        x, y = rng.uniform(-1, 101), rng.uniform(-1, 102)
        if field_at(WET,x,y)>-.5 or (field_at(CROP,x,y)>-.1 and not field_ok): continue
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



def put(me,x,y,sc=1.0,turn=None,z=0):
    ob=bpy.data.objects.new("big",me); ob.matrix_world=Matrix.Translation(at(x,y,z))@Matrix.Rotation(rng.uniform(0,math.tau) if turn is None else turn,4,"Z")@Matrix.Scale(sc,4)
    bpy.context.collection.objects.link(ob)
def boxm(m,w,d,h,x=0,y=0,z=0):
    v=[(x+a*w/2,y+b*d/2,z+c*h) for c in(0,1) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
    return v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m
def features():
    snowy=SEASON in("snow","frost")
    g=[material("cliff%d"%i,c,.12) for i,c in enumerate(("#8C95A0","#767F8C","#A3A9B0") if not SEASON=="autumn" else ("#A89A88","#8F8374","#BBAE9A"))]
    cap=material("cap2","#EEF3FA",.03); moss=material("moss2","#7A9A4A",.1)
    for x,y,r in LV["rocks"]:
        u=r/100*UNITS
        parts=[]
        for k in range(5):
            a=rng.uniform(0,math.tau); q=rng.uniform(.0,.55)*u; rr=u*rng.uniform(.3,.52)
            hh=rr*rng.uniform(.75,1.25)
            px,py=q*math.cos(a),q*math.sin(a)*.8
            parts.append(dome(g[k%3],rr,hh,0,(px,py),9,4,.14))
            if snowy: parts.append(dome(cap,rr*.74,hh*.42,hh*.66,(px,py),9,3,.12))
        me=mesh("cliff",parts)
        for p in me.polygons: p.use_smooth=False
        put(me,x,y)
    if LV["fields"]:
        wh=[mesh("wheat",tuft(material("wheat%d"%i,c,.12),6,.42,.03,.1)) for i,c in enumerate(("#E8BE4A","#F2CE5E","#D9A93C"))]
        for l,r,t,b in LV["fields"]:
            yy=t+.8
            while yy<b-.3:
                xx=l+.5
                while xx<r-.4:
                    put(rng.choice(wh),xx+rng.uniform(-.1,.1),yy+rng.uniform(-.08,.08),rng.uniform(.9,1.2)); xx+=.62
                yy+=1.5
        wood=material("rail","#8A5A32",.1)
        for l,r,t,b in LV["fields"]:
            w=(r-l)/100*UNITS
            for yy in (t-.6,b+.6):
                n=int((r-l)/2.4)
                me=mesh("fence",[boxm(wood,w,.05,.06,z=.2),boxm(wood,w,.05,.06,z=.36)]+[boxm(wood,.09,.09,.5,x=-w/2+w*i/n) for i in range(n+1)])
                put(me,(l+r)/2,yy,1,0)
    for x,y,r in LV.get("rings",[]):
        capm,st,sp=material("fcap","#E0508E",.12),material("fst","#F6E9F2",.04),material("fsp","#FFFFFF",.02)
        for i in range(9):
            a=i/9*math.tau; put(mesh("bigm",mushroom(capm,st,sp)),x+r*math.cos(a),y+r*.75*math.sin(a),rng.uniform(4,6.2))
    plank=[material("pl%d"%i,c,.1) for i,c in enumerate(("#A8713C","#B98148","#8E5C30"))]
    if "bridge" in LV:
        x,y=LV["bridge"]; parts=[boxm(plank[i%3],1.7,.27,.09,y=-1.75+i*.29,z=.12) for i in range(13)]
        parts+=[boxm(plank[2],.09,3.8,.08,x=s*.82,z=.5) for s in(-1,1)]+[boxm(plank[2],.13,.13,.62,x=s*.82,y=-1.8+k*1.2) for s in(-1,1) for k in range(4)]
        put(mesh("bridge",parts),x,y,1,0)
    if "jetty" in LV:
        x,y=LV["jetty"]; parts=[boxm(plank[i%3],.25,1.1,.08,x=-3.4+i*.28,z=.2) for i in range(20)]+[boxm(plank[2],.12,.12,.45,x=-3.4+k*1.3,y=s*.55) for s in(-1,1) for k in range(5)]
        put(mesh("jetty",parts),x,y,1,0)
        boat=material("boat","#C8452F",.05); put(mesh("boat",[dome(boat,.55,.34,0,(0,0),14,4),dome(plank[2],.42,.12,.26,(0,0),14,2)]),x-9.5,y+3.5,1.2,0)
    if LV["water"] or LV["lakes"] and not LV.get("ice") and LV["look"] != "fairy":
        reed=material("reed","#5E8A3E",.2); tail=material("tail","#7A4A2A",.1); lily=material("lily","#4FA060",.12); pk=material("pk","#F6B0D0",.05)
        rd=[mesh("reed",tuft(reed,8,.75,.03,.12)+[boxm(tail,.05,.05,.2,x=.1*k,z=.62+.05*k) for k in(-1,1)]) for _ in range(3)]
        lp=[mesh("lily",[dome(lily,.24,.03,.02,seg=12,rings=2)]+([dome(pk,.08,.1,.04,seg=8,rings=3)] if k else [])) for k in(0,1,0)]
        for _ in range(9000):
            x,y=rng.uniform(0,100),rng.uniform(0,100); w=field_at(WET,x,y)
            if -.5<w<.25 and rng.random()<.3: put(rng.choice(rd),x,y,rng.uniform(.8,1.3))
            elif LV["look"] == "marsh" and .5<w<3 and rng.random()<.06: put(rng.choice(lp),x,y,rng.uniform(.8,1.5))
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
    out = OUT / "yard" / f"{N}.webp"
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
scene.cycles.samples = SAMPLES
ground()
bits()
features()
if YARD_ONLY:
    draw_yard(scene, camera)
    sys.exit()
if N == 1:
    fog()
folder = OUT if N == 1 else OUT / str(N)
folder.mkdir(exist_ok=True)
for r in range(MAP):
    for c in range(MAP):
        if args and f"{c}-{r}" not in args:
            continue
        camera.location = at((c + 0.5) * 100 / MAP, (r + 0.5) * 100 / MAP) + VIEW * 120
        scene.render.filepath = str(folder / f"{c}-{r}.webp")
        bpy.ops.render.render(write_still=True)
