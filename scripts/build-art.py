"""Draws every camp building for Dragonhold, and the places and people of the story.

  blender -b --factory-startup -P scripts/build-art.py -- [--out assets/game] [name ...]

Each building is modelled from a small kit of parts (logs, shingles, stones), inked with
a dark outline, and rendered on a transparent background. No names renders all of them.
The story's pictures are kept as WebP in assets/game/story, those of the side quests in assets/game/quests, and
those of the buildings that come with later maps in assets/game/town, so render those elsewhere and convert them.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ROOT / "assets/game"
if "--out" in args:
    at = args.index("--out")
    OUT = Path(args[at + 1]).resolve()
    del args[at:at + 2]

INK = 0.016
rng = random.Random(7)
MATS = {}

C = dict(
    log="#A8642F", logend="#E9BE84", plank="#B9773A", dark="#6B3F20", beam="#7A4722", pale="#E3B271",
    thatch="#F0B93C", red="#D2432F", white="#FFF3DC", plaster="#F8E3B8", blue="#2F7FD0", roofblue="#3B82C4",
    orange="#EE8434", teal="#2FA79B", stone="#A3AEBB", stonedark="#7D8895", brick="#D0603F", cement="#E6E4DA",
    dirt="#C99A5B", soil="#8A5A34", grass="#63B04F", leaf="#4FA83D", wheat="#F6C83F", pumpkin="#F28A25",
    iron="#4B5665", steel="#C3CEDA", gold="#FFC93A", rope="#EBD3A0", sack="#DDB77A", glass="#FFD76A", door="#8A4E25",
    black="#2A1D18", smoke="#FFFFFF", ogre="#93A6C4", ogrepale="#B9C6DB", fur="#F39A45", furpale="#FFE3BE", ember="#E8632E",
    emberpale="#FFB347", pink="#EF8FA0", purple="#7C5BA8", skin="#F5C294",
    ruby="#F0384A", topaz="#FFB81F", emerald="#2FC46B", sapphire="#2E8DF2", amethyst="#A65BE8", pearl="#F6EEF8", rune="#B98CFF",
)


def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1]


def mat(name):
    """A painted colour: a little different on every part, with soft brush blotches."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.15 if name in GEMS else 0.35 if name in ("gold", "steel", "iron") else 0.75
    if name in ("glass", "fire", "rune"):
        col = rgb("#FF9A2E" if name == "fire" else C[name])
        b.inputs["Base Color"].default_value = col
        b.inputs["Emission Color"].default_value = col
        b.inputs["Emission Strength"].default_value = 1.1
    else:
        info = nt.nodes.new("ShaderNodeObjectInfo")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 5
        add = nt.nodes.new("ShaderNodeMath")
        add.operation = "ADD"
        ramp = nt.nodes.new("ShaderNodeMapRange")
        ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.3, 1.7
        ramp.inputs["To Min"].default_value, ramp.inputs["To Max"].default_value = 0.78, 1.16
        hsv = nt.nodes.new("ShaderNodeHueSaturation")
        hsv.inputs["Color"].default_value = rgb(C[name])
        hsv.inputs["Saturation"].default_value = 1.08
        nt.links.new(info.outputs["Random"], add.inputs[0])
        nt.links.new(noise.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], ramp.inputs["Value"])
        nt.links.new(ramp.outputs[0], hsv.inputs["Value"])
        nt.links.new(hsv.outputs[0], b.inputs["Base Color"])
    MATS[name] = m
    return m


def ink():
    """Dark outline, seen only by the camera and only on the far side of the shell."""
    if "_ink" in MATS:
        return MATS["_ink"]
    m = bpy.data.materials.new("_ink")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    dark = nt.nodes.new("ShaderNodeEmission")
    dark.inputs[0].default_value = rgb("#33190F")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    path = nt.nodes.new("ShaderNodeLightPath")
    inv = nt.nodes.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1
    both = nt.nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    nt.links.new(geo.outputs["Backfacing"], inv.inputs[1])
    nt.links.new(inv.outputs[0], both.inputs[0])
    nt.links.new(path.outputs["Is Camera Ray"], both.inputs[1])
    nt.links.new(both.outputs[0], mix.inputs[0])
    nt.links.new(clear.outputs[0], mix.inputs[1])
    nt.links.new(dark.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    MATS["_ink"] = m
    return m


def add(bm, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, smooth=False, line=INK):
    me = bpy.data.meshes.new("part")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if smooth:
        for f in bm.faces:
            f.smooth = len(f.verts) == 4
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("part", me)
    bpy.context.collection.objects.link(ob)
    ob.location, ob.rotation_euler = loc, rot
    me.materials.append(mat(m))
    me.materials.append(ink())
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method = bevel, 2, "ANGLE"
    if line:
        mod = ob.modifiers.new("ink", "SOLIDIFY")
        mod.thickness, mod.offset, mod.use_flip_normals = line, 1, True
        mod.material_offset = 1
        mod.use_rim = False
    return ob


def box(m, x, y, z, w, d, h, rot=(0, 0, 0), bevel=0.025, line=INK):
    """Box of size w,d,h whose base centre sits at x,y,z."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    return add(bm, m, (x, y, z + h / 2), rot, min(bevel, min(w, d, h) * 0.35), line=line)


def cyl(m, x, y, z, r, h, r2=None, rot=(0, 0, 0), seg=20, bevel=0.015, line=INK):
    """Cylinder or cone, centred on x,y with its base at z (its middle when rotated)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    mid = z if any(rot) else z + h / 2
    return add(bm, m, (x, y, mid), rot, bevel, seg > 8, line)


def ball(m, x, y, z, r, sq=1.0, line=INK):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=r)
    bmesh.ops.scale(bm, vec=(1, 1, sq), verts=bm.verts)
    ob = add(bm, m, (x, y, z), bevel=0, line=line)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def prism(m, pts, depth, loc, rot=(0, 0, 0), bevel=0.015):
    """Flat outline in x,z pushed back along y."""
    bm = bmesh.new()
    a = [bm.verts.new((px, 0, pz)) for px, pz in pts]
    b = [bm.verts.new((px, depth, pz)) for px, pz in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(bm, m, loc, rot, bevel)


XROT = (0, math.pi / 2, 0)
YROT = (math.pi / 2, 0, 0)


class Face:
    """Places parts on a wall: `F` faces front-left of the picture, `R` faces front-right."""

    def __init__(self, side, at):
        self.side, self.at = side, at

    def box(self, m, u, z, w, h, d=0.06, out=0.0, **k):
        if self.side == "F":
            return box(m, u, self.at - out - d / 2, z, w, d, h, **k)
        return box(m, self.at + out + d / 2, u, z, d, w, h, **k)

    def disc(self, m, u, z, r, d=0.06, out=0.0, seg=20):
        if self.side == "F":
            return cyl(m, u, self.at - out - d / 2, z, r, d, rot=YROT, seg=seg)
        return cyl(m, self.at + out + d / 2, u, z, r, d, rot=XROT, seg=seg)

    def shape(self, m, u, z, pts, d=0.06, out=0.0):
        if self.side == "F":
            return prism(m, pts, d, (u, self.at - out - d, z))
        return prism(m, pts, d, (self.at + out + d, u, z), (0, 0, math.pi / 2))

    def door(self, u, z, w=0.42, h=0.7, m="door", trim="dark"):
        def arch(w, h):
            r = w / 2
            return [(-r, 0), (r, 0)] + [(r * math.cos(a), h - r + r * math.sin(a)) for a in [i * math.pi / 8 for i in range(9)]]
        self.shape(trim, u, z, arch(w + 0.14, h + 0.08), 0.06)
        self.shape(m, u, z, arch(w, h), 0.05, 0.05)
        for i in (-1, 1):
            self.box("black", u + i * w / 6, z + 0.04, 0.012, h * 0.75, 0.01, 0.1, line=0)
        self.disc("gold", u + w * 0.28, z + h * 0.45, 0.04, 0.05, 0.09)

    def window(self, u, z, w=0.3, h=0.32, trim="dark"):
        self.box(trim, u, z - 0.05, w + 0.12, h + 0.1, 0.05)
        self.box("glass", u, z, w, h, 0.03, 0.04, line=0)
        self.box(trim, u, z, 0.04, h, 0.03, 0.06, line=0)
        self.box(trim, u, z + h / 2 - 0.02, w, 0.04, 0.03, 0.06, line=0)

    def round_window(self, u, z, r=0.15, trim="dark"):
        self.disc(trim, u, z, r + 0.05, 0.05)
        self.disc("glass", u, z, r, 0.03, 0.04)
        self.box(trim, u, z - r, 0.035, r * 2, 0.02, 0.07, line=0)
        self.box(trim, u, z - 0.018, r * 2, 0.035, 0.02, 0.07, line=0)


def ground(r=1.45, sq=0.0, m="dirt"):
    """The worn patch each building stands on, the same one its empty plot shows."""
    bm = bmesh.new()
    n = 40
    for mm, k, z, h in (("grass", 1.0, -0.12, 0.1), (m, 0.9, -0.04, 0.05)):
        pts = []
        for i in range(n):
            a = i / n * math.tau
            c, s = math.cos(a), math.sin(a)
            p = 3.4
            rad = 1 / ((abs(c) ** p + abs(s) ** p) ** (1 / p))
            rad *= r * k * (1 + 0.025 * math.sin(5 * a + 1) + 0.02 * math.sin(9 * a))
            pts.append((rad * c, rad * s))
        bm = bmesh.new()
        lo = [bm.verts.new((x, y, z)) for x, y in pts]
        hi = [bm.verts.new((x, y, z + h)) for x, y in pts]
        bm.faces.new(hi)
        bm.faces.new(lo[::-1])
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        add(bm, mm, bevel=0.02, line=INK if mm == "grass" else 0)
    for _ in range(9):
        a = rng.uniform(0, math.tau)
        ball("stone", math.cos(a) * r * 0.93, math.sin(a) * r * 0.93, 0.02, rng.uniform(0.03, 0.06), 0.7)
    for _ in range(10):
        a = rng.uniform(math.pi * 1.0, math.tau * 1.02)
        tuft(math.cos(a) * r * 1.0, math.sin(a) * r * 1.0)


def tuft(x, y, m="leaf", s=1.0):
    for i in (-1, 0, 1):
        cyl(m, x + i * 0.04 * s, y, -0.02, 0.028 * s, (0.17 - abs(i) * 0.04) * s, 0, seg=6, bevel=0, line=0.009)


def logs(w, d, h, z=0.0, m="log", r=0.1, x=0.0, y=0.0):
    n = max(1, round(h / (r * 1.8)))
    r = h / n / 1.8
    box("dark", x, y, z, w - 0.1, d - 0.1, h, line=0)
    for i in range(n):
        zz = z + r * 0.9 + i * r * 1.8
        for s in (-1, 1):
            cyl(m, x, y + s * d / 2, zz, r, w + 0.26, rot=XROT, seg=14)
            # The top logs stop at the wall, or they poke through the eaves.
            cyl(m, x + s * w / 2, y, zz + r * 0.5, r, d + (0.26 if i < n - 2 else 0), rot=YROT, seg=14)
        cyl("logend", x + w / 2 + 0.132, y - d / 2, zz, r * 0.78, 0.02, rot=XROT, seg=14, line=0)
        cyl("logend", x + w / 2, y - d / 2 - (0.132 if i < n - 2 else 0), zz + r * 0.5, r * 0.78, 0.02, rot=YROT, seg=14, line=0)


def planks(w, d, h, z=0.0, m="plank", trim="beam", x=0.0, y=0.0, step=0.17):
    box(m, x, y, z, w - 0.04, d - 0.04, h, line=0)
    for side, length, at in (("F", w, y - d / 2), ("R", d, x + w / 2)):
        f = Face(side, at)
        mid = x if side == "F" else y
        n = max(2, round(length / step))
        for i in range(n):
            f.box(m, mid + (i + 0.5) / n * length - length / 2, z, length / n - 0.008, h, 0.04, 0, bevel=0.012, line=0.008)
    for sx, sy in ((-1, -1), (1, -1), (1, 1)):
        box(trim, x + sx * w / 2, y + sy * d / 2, z, 0.13, 0.13, h)


def stones(w, d, h, z=0.0, m="stone", x=0.0, y=0.0, rowh=0.19, brick=0.34):
    box(m, x, y, z, w, d, h, line=0)
    rows = max(1, round(h / rowh))
    rh = h / rows
    for side, length, at in (("F", w, y - d / 2), ("R", d, x + w / 2)):
        f = Face(side, at)
        mid = x if side == "F" else y
        for r in range(rows):
            u = -length / 2 - (brick / 2 if r % 2 else 0)
            while u < length / 2 - 0.02:
                bw = brick * rng.uniform(0.8, 1.2)
                a, b = max(u, -length / 2 - 0.02), min(u + bw, length / 2 + 0.02)
                if length / 2 - b < 0.1:
                    b = length / 2 + 0.02
                f.box(m, mid + (a + b) / 2, z + r * rh, b - a - 0.012, rh - 0.012, 0.05, 0, bevel=0.025, line=0.008)
                u = b


def round_stones(r, h, z=0.0, m="stone", x=0.0, y=0.0, r2=None, rowh=0.2, n=16):
    r2 = r if r2 is None else r2
    cyl(m, x, y, z, r, h, r2, seg=32, line=0)
    rows = max(1, round(h / rowh))
    rh = h / rows
    for k in range(rows):
        rr = r + (r2 - r) * (k + 0.5) / rows
        for i in range(n):
            a = (i + (k % 2) / 2) / n * math.tau
            if math.sin(a) > 0.75 or math.cos(a) < -0.8:
                continue
            box(m, x + rr * math.cos(a), y + rr * math.sin(a), z + k * rh, 0.07, math.tau * rr / n - 0.012, rh - 0.012,
                rot=(0, 0, a), bevel=0.025, line=0.008)


def gable(w, d, z, rise, m="thatch", over=0.2, wall="plank", x=0.0, y=0.0, rows=6, tile=0.2, ridge="beam"):
    """Pitched roof with its ridge running left-back to right-front, laid shingle by shingle."""
    prism(wall, [(-d / 2, 0), (d / 2, 0), (0, rise)], w - 0.02, (x + w / 2 - 0.01, y, z), (0, 0, math.pi / 2), 0)
    run = d / 2 + over
    drop = rise * run / (d / 2)
    slope = math.hypot(run, drop)
    ang = math.atan2(drop, run)
    length = w + over * 2
    n = max(3, round(length / tile))
    for s in (-1, 1):
        for r in range(rows):
            t = (r + 0.5) / rows
            for i in range(n):
                u = (i + 0.5) / n * length - length / 2
                jag = rng.uniform(-0.02, 0.02)
                cy = s * run * (1 - t) - s * jag
                cz = z + rise - drop * (1 - t) + 0.05
                box(m, x + u, y + cy, cz - 0.03, length / n - 0.006, slope / rows * 1.32, 0.07,
                    rot=(-s * ang - s * 0.09 if s > 0 else ang + 0.09, 0, 0), bevel=0.025, line=0.009)
    cyl(ridge, x, y, z + rise + 0.09, 0.075, length + 0.08, rot=XROT, seg=12)
    for s in (-1, 1):
        box(ridge, x + w / 2 + over + 0.01, y + s * run / 2, z + rise - drop / 2 - 0.03, 0.07, slope + 0.05, 0.1, rot=(-s * ang, 0, 0))


def cone_roof(r, h, z, m="roofblue", x=0.0, y=0.0, rows=5, n=16):
    cyl(m, x, y, z, r * 0.98, h, 0.02, seg=24, bevel=0, line=0)
    tilt = math.atan2(r, h)
    for k in range(rows):
        t = (k + 0.4) / rows
        rr = r * (1 - t)
        cnt = max(6, round(n * (1 - t * 0.8)))
        for i in range(cnt):
            a = (i + (k % 2) / 2) / cnt * math.tau
            if math.sin(a) > 0.85:
                continue
            box(m, x + rr * math.cos(a), y + rr * math.sin(a), z + h * t - h / rows * 0.6, 0.05, math.tau * rr / cnt * 1.04,
                h / rows * 1.25, rot=(0, -tilt + 0.06, a), bevel=0.02, line=0.009)
    ball("gold", x, y, z + h + 0.03, 0.07)


def flag(x, y, z, h=0.7, m="blue", s=1.0, wave=0.6):
    cyl("beam", x, y, z, 0.025, h, seg=8)
    ball("gold", x, y, z + h + 0.02, 0.045)
    cloth(x + 0.02, y, z + h - 0.32 * s, m, s, wave=wave)


def cloth(x, y, z, m="blue", s=1.0, wave=0.6):
    """A swallowtail flag blowing to the right. `wave` goes from 0 to 1 for one full ripple."""
    n = 14
    bm = bmesh.new()
    rows = ((0.0, 0.42), (0.14, 0.32), (0.28, 0.42))
    grid = []
    for back in (0, 1):
        side = []
        for h, long in rows:
            line = []
            for i in range(n + 1):
                t = i / n
                a = math.tau * (t * 1.05 - wave)
                loose = min(1, t * 1.6)
                line.append(bm.verts.new((
                    long * t * s,
                    (0.09 * loose * math.sin(a) + 0.03 * back) * s,
                    (h + 0.035 * loose * math.sin(a + 0.7) + 0.02 * t) * s,
                )))
            side.append(line)
        grid.append(side)
    for back, side in enumerate(grid):
        for r in range(2):
            for i in range(n):
                q = (side[r][i], side[r][i + 1], side[r + 1][i + 1], side[r + 1][i])
                bm.faces.new(q[::-1] if back else q)
    f, b = grid
    for r in (0, 2):
        for i in range(n):
            bm.faces.new((f[r][i], f[r][i + 1], b[r][i + 1], b[r][i]))
    for i in (0, n):
        for r in range(2):
            bm.faces.new((f[r][i], f[r + 1][i], b[r + 1][i], b[r][i]))
    ob = add(bm, m, (x, y, z), (0, 0, math.pi / 4), bevel=0)
    for q in ob.data.polygons:
        q.use_smooth = abs(q.normal.y) > 0.5
    return ob


def chimney(x, y, z, h, w=0.3, smoke=True, m="stone"):
    stones(w, w, h, z, m, x, y, 0.15, 0.2)
    box("stonedark", x, y, z + h, w + 0.12, w + 0.12, 0.09)
    if smoke:
        for i, r in enumerate((0.09, 0.13, 0.1)):
            ball("smoke", x + 0.07 * i - 0.02, y, z + h + 0.2 + i * 0.17, r, line=0.01)


def barrel(x, y, z=0.0, s=1.0, m="plank"):
    cyl(m, x, y, z, 0.13 * s, 0.17 * s, 0.16 * s, seg=16, bevel=0)
    cyl(m, x, y, z + 0.17 * s, 0.16 * s, 0.17 * s, 0.13 * s, seg=16, bevel=0)
    for k in (0.06, 0.25):
        cyl("iron", x, y, z + k * s, 0.158 * s, 0.04 * s, seg=16, bevel=0, line=0)
    cyl("dark", x, y, z + 0.33 * s, 0.11 * s, 0.02, seg=16, line=0)


def crate(x, y, z=0.0, s=0.34, m="pale"):
    box(m, x, y, z, s, s, s)
    for f in (Face("F", y - s / 2), Face("R", x + s / 2)):
        u = x if f.side == "F" else y
        for k in (0, s - 0.06):
            f.box("beam", u, z + k, s, 0.06, 0.02, line=0.006)
        for k in (-1, 1):
            f.box("beam", u + k * (s / 2 - 0.03), z, 0.06, s, 0.025, line=0.006)


def sack(x, y, z=0.0, s=1.0):
    ball("sack", x, y, z + 0.14 * s, 0.16 * s, 1.0)
    cyl("sack", x, y, z + 0.26 * s, 0.05 * s, 0.1 * s, 0.09 * s, seg=12)
    cyl("dark", x, y, z + 0.27 * s, 0.062 * s, 0.03 * s, seg=12, line=0)


def log_stack(x, y, cols, rows, length=0.6, r=0.085, z=0.0, axis="y"):
    """Cut logs piled with their pale ends toward the viewer."""
    for k in range(rows):
        for i in range(cols - (k % 2)):
            u = (i + (k % 2) / 2 - (cols - 1) / 2) * r * 2.02
            zz = z + r + k * r * 1.78
            if axis == "y":
                cyl("log", x + u, y, zz, r, length, rot=YROT, seg=14)
                cyl("logend", x + u, y - length / 2 - 0.008, zz, r * 0.8, 0.02, rot=YROT, seg=14, line=0)
            else:
                cyl("log", x, y + u, zz, r, length, rot=XROT, seg=14)
                cyl("logend", x + length / 2 + 0.008, y + u, zz, r * 0.8, 0.02, rot=XROT, seg=14, line=0)


def axe_block(x, y):
    cyl("log", x, y, 0, 0.17, 0.24, seg=16)
    cyl("logend", x, y, 0.24, 0.145, 0.015, seg=16, line=0)
    cyl("beam", x + 0.12, y, 0.46, 0.025, 0.46, rot=(0, 0.9, 0), seg=8)
    prism("steel", [(-0.09, -0.06), (0.06, -0.09), (0.06, 0.09), (-0.09, 0.05)], 0.05, (x - 0.04, y - 0.02, 0.31), (0, 0.9, 0))


def anvil(x, y, z=0.0, s=1.0):
    cyl("log", x, y, z, 0.15 * s, 0.2 * s, seg=14)
    box("iron", x, y, z + 0.2 * s, 0.16 * s, 0.14 * s, 0.1 * s)
    box("iron", x, y, z + 0.3 * s, 0.36 * s, 0.17 * s, 0.1 * s)
    cyl("iron", x + 0.25 * s, y, z + 0.35 * s, 0.05 * s, 0.16 * s, 0.005, rot=XROT, seg=10)


def gear(x, y, z, r, m="gold", rot=YROT, d=0.09):
    cyl(m, x, y, z, r, d, rot=rot, seg=24)
    for i in range(9):
        a = i / 9 * math.tau
        o = box(m, 0, 0, 0, r * 0.32, r * 0.3, d)
        base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y")
        o.matrix_world = base @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((r * 1.08, 0, 0))
    k = Matrix.Rotation(rot[0], 4, "X") @ Matrix.Rotation(rot[1], 4, "Y") @ Vector((0, 0, d))
    if k.y > 0 or k.x < 0:
        k = -k
    cyl("iron", x + k.x * 0.55, y + k.y * 0.55, z, r * 0.36, d * 0.5, rot=rot, seg=16)


def crop_rows(x0, x1, y0, y1, kinds):
    rows = len(kinds)
    for k, kind in enumerate(kinds):
        y = y0 + (y1 - y0) * (k + 0.5) / rows
        box("soil", (x0 + x1) / 2, y, 0.0, x1 - x0, (y1 - y0) / rows * 0.72, 0.07, bevel=0.03)
        n = max(2, round((x1 - x0) / 0.2))
        for i in range(n):
            x = x0 + (x1 - x0) * (i + 0.5) / n
            if kind == "wheat":
                for j in (-1, 0, 1):
                    cyl("wheat", x + j * 0.05, y, 0.06, 0.012, 0.24, seg=6, bevel=0, line=0.006)
                    ball("wheat", x + j * 0.055, y, 0.34, 0.036, 2.0, line=0.01)
            elif kind == "pumpkin":
                ball("pumpkin", x, y, 0.15, 0.1, 0.8)
                cyl("leaf", x, y, 0.21, 0.018, 0.07, seg=6)
            elif kind == "tomato":
                ball("leaf", x, y, 0.14, 0.08)
                ball("red", x + 0.05, y - 0.06, 0.16, 0.042)
            else:
                ball("leaf", x, y, 0.12, 0.085, 0.75)


def fence(x0, y0, x1, y1, n):
    for i in range(n + 1):
        t = i / n
        box("white", x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0, 0.06, 0.06, 0.3)
    ln, a = math.hypot(x1 - x0, y1 - y0), math.atan2(y1 - y0, x1 - x0)
    for z in (0.1, 0.2):
        box("white", (x0 + x1) / 2, (y0 + y1) / 2, z, ln, 0.03, 0.045, rot=(0, 0, a))


def sails(x, y, z, r=0.95, cloth="white"):
    """Four windmill sails turning on the front-right wall."""
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
    cyl("beam", x - 0.1, y, z, 0.07, 0.4, rot=XROT, seg=12)
    for i in range(4):
        turn = base @ Matrix.Rotation(i * math.pi / 2 + 0.42, 4, "Z")
        arm = box("beam", 0, 0, 0, r, 0.055, 0.05)
        arm.matrix_world = turn @ Matrix.Translation((r / 2, 0, 0.03))
        sheet = box(cloth, 0, 0, 0, r * 0.72, 0.26, 0.025, bevel=0.01)
        sheet.matrix_world = turn @ Matrix.Translation((r * 0.6, 0.15, 0.01))
        for k in range(4):
            rib = box("beam", 0, 0, 0, 0.022, 0.28, 0.02, line=0)
            rib.matrix_world = turn @ Matrix.Translation((r * (0.27 + k * 0.22), 0.15, 0.035))
    ball("gold", x + 0.08, y, z, 0.09)


# ---- the buildings ---------------------------------------------------------------


def hut1():
    ground(1.36)
    logs(1.7, 1.35, 1.05)
    gable(1.7, 1.35, 1.05, 0.8, "thatch", wall="log")
    Face("R", 0.95).door(0, 0, 0.46, 0.8)
    Face("R", 0.86).round_window(0, 1.36, 0.13)
    Face("F", -0.77).window(-0.42, 0.34, 0.32, 0.32)
    Face("F", -0.77).window(0.28, 0.34, 0.32, 0.32)
    chimney(-0.35, 0.35, 1.3, 0.85)
    barrel(1.12, -0.68, s=1.1)


def hut2():
    ground()
    stones(1.8, 1.4, 0.55)
    planks(1.8, 1.4, 0.65, 0.55, "plaster", step=9)
    for f, a, b in ((Face("F", -0.7), -0.9, 0.9), (Face("R", 0.9), -0.7, 0.7)):
        f.box("beam", 0, 0.52, b - a + 0.1, 0.1, 0.09)
        f.box("beam", 0, 1.04, b - a + 0.1, 0.09, 0.07)
    F, R = Face("F", -0.72), Face("R", 0.94)
    for u in (-0.55, 0.0, 0.55):
        F.window(u, 0.74, 0.28, 0.3)
    for u in (-0.275, 0.275):
        F.box("beam", u, 0.58, 0.07, 0.6, 0.06)
    R.door(0, 0, 0.5, 0.86, trim="stonedark")
    for u in (-0.5, 0.5):
        R.window(u, 0.74, 0.18, 0.28)
    gable(1.8, 1.4, 1.2, 0.85, "roofblue", wall="plaster")
    Face("R", 0.9).round_window(0, 1.5, 0.14)
    chimney(-0.45, 0.35, 1.5, 0.85)
    flag(0.95, 0, 2.05, 0.6)
    for u in (-0.55, 0.0, 0.55):
        for j in (-0.09, 0.0, 0.09):
            ball("red" if j else "wheat", u + j, -0.86, 0.71, 0.045, line=0.008)


def battlement(w, d, z, m="stone", x=0.0, y=0.0, s=0.2):
    box(m, x, y, z, w + 0.16, d + 0.16, 0.12)
    for side, length in (("F", w + 0.1), ("R", d + 0.1), ("B", w + 0.1), ("L", d + 0.1)):
        n = max(3, round(length / 0.36))
        for i in range(n):
            u = -length / 2 + (i + 0.5) * length / n
            px, py = {"F": (u, -d / 2 - 0.02), "B": (u, d / 2 + 0.02), "R": (w / 2 + 0.02, u), "L": (-w / 2 - 0.02, u)}[side]
            box(m, x + px, y + py, z + 0.12, s, s, 0.2)


def hut3():
    ground(1.55)
    stones(1.75, 1.45, 1.35)
    battlement(1.75, 1.45, 1.35)
    stones(0.95, 0.85, 0.75, 1.45, x=-0.2, y=0.15)
    gable(0.95, 0.85, 2.2, 0.62, "roofblue", 0.13, "stone", x=-0.2, y=0.15, rows=4)
    Face("F", -0.3).window(-0.2, 1.75, 0.24, 0.28)
    for x, y in ((0.9, -0.74), (-0.88, -0.74), (0.9, 0.74)):
        round_stones(0.32, 1.75, x=x, y=y, n=12)
        cyl("stonedark", x, y, 1.75, 0.38, 0.1, seg=24)
        cone_roof(0.44, 0.72, 1.85, x=x, y=y, n=11, rows=4)
    R, F = Face("R", 0.9), Face("F", -0.75)
    R.door(0, 0, 0.56, 0.86, trim="stonedark")
    R.box("blue", 0, 0.98, 0.36, 0.34, 0.03, 0.03)
    R.disc("gold", 0, 1.16, 0.1, 0.03, 0.06)
    for u in (-0.3, 0.3):
        F.window(u, 0.7, 0.2, 0.36, "stonedark")
    F.box("gold", 0, 0.25, 0.42, 0.36, 0.03, 0.04)
    F.box("blue", 0, 0.29, 0.34, 0.28, 0.03, 0.06)
    flag(-0.2, 0.15, 2.8, 0.62, s=1.2)


def farm1():
    ground()
    planks(1.15, 1.1, 0.7, x=-0.35, y=0.3)
    gable(1.15, 1.1, 0.7, 0.6, "thatch", 0.15, x=-0.35, y=0.3, rows=5)
    R = Face("R", 0.26)
    R.box("dark", 0.3, 0, 0.6, 0.62, 0.05)
    R.box("pale", 0.3, 0.03, 0.5, 0.55, 0.05, 0.03)
    crop_rows(-1.05, 1.05, -1.1, -0.4, ["wheat", "leaf"])
    sack(0.7, 0.35)


def barn(w, d, h, rise, x, y):
    planks(w, d, h, m="red", trim="white", x=x, y=y)
    gable(w, d, h, rise, "stonedark", 0.15, "red", x, y, 5, ridge="white")
    R = Face("R", x + w / 2 + 0.04)
    R.box("white", y, 0, 0.72, 0.74, 0.04)
    R.box("red", y, 0.05, 0.6, 0.64, 0.04, 0.03)
    for s in (-1, 1):
        R.box("white", y, 0.33, 0.8, 0.06, 0.03, 0.07, rot=(s * 0.8, 0, 0), line=0.006)
    R.box("white", y, h + 0.12, 0.34, 0.34, 0.03)
    R.box("dark", y, h + 0.16, 0.25, 0.25, 0.03, 0.02)
    Face("F", y - d / 2 - 0.03).window(x, 0.3, 0.3, 0.26, "white")


def farm2():
    ground()
    barn(1.25, 1.15, 0.8, 0.62, -0.35, 0.35)
    crop_rows(-1.15, 0.75, -1.15, -0.4, ["wheat", "tomato", "leaf"])
    fence(-1.25, -1.28, 1.1, -1.28, 6)
    fence(1.1, -1.28, 1.1, -0.45, 2)
    sack(0.75, 0.2)
    sack(0.85, 0.5, s=0.9)


def farm3():
    ground(1.55)
    round_stones(0.36, 1.75, x=-1.02, y=0.65, n=12)
    cone_roof(0.46, 0.5, 1.75, "red", -1.02, 0.65, 4, 12)
    barn(1.45, 1.3, 0.95, 0.75, 0.0, 0.35)
    crop_rows(-1.3, 0.95, -1.28, -0.42, ["wheat", "pumpkin", "tomato"])
    fence(-1.38, -1.4, 1.2, -1.4, 7)
    fence(1.2, -1.4, 1.2, -0.5, 2)
    for x, y, z in ((1.12, 0.05, 0), (1.12, 0.72, 0), (1.12, 0.4, 0.26)):
        cyl("wheat", x, y, z + 0.15, 0.17, 0.3, rot=XROT)
        cyl("orange", x, y, z + 0.15, 0.175, 0.05, rot=XROT, line=0)
    ball("gold", 0.8, 0.35, 1.88, 0.07)


def lean_to(w, d, h, m, x=0.0, y=0.0, rise=0.35, rows=5):
    """An open shed: posts, a back wall and one roof sloping toward the viewer."""
    box("plank", x, y + d / 2, 0, w, 0.07, h + rise - 0.05)
    box("plank", x - w / 2, y, 0, 0.07, d, h)
    for sx in (-1, 0, 1) if w > 1.5 else (-1, 1):
        box("beam", x + sx * w / 2, y - d / 2, 0, 0.12, 0.12, h)
    box("beam", x + w / 2, y + d / 2, 0, 0.12, 0.12, h + rise)
    box("beam", x, y - d / 2, h - 0.02, w + 0.2, 0.12, 0.1)
    run, ang = d + 0.45, math.atan2(rise, d)
    n = round((w + 0.4) / 0.21)
    for r in range(rows):
        t = (r + 0.5) / rows
        for i in range(n):
            u = (i + 0.5) / n * (w + 0.4) - (w + 0.4) / 2
            yy = -run / 2 + run * t + rng.uniform(-0.02, 0.02)
            box(m, x + u, y + yy, h + 0.1 + rise * (yy + d / 2) / d, (w + 0.4) / n - 0.006, run / rows * 1.32, 0.07,
                rot=(ang + 0.07, 0, 0), bevel=0.025, line=0.009)


def shed1():
    ground()
    lean_to(1.5, 0.95, 0.95, "thatch", -0.1, 0.35)
    log_stack(-0.35, 0.3, 4, 3, 0.8)
    axe_block(0.75, -0.75)
    log_stack(-0.6, -0.85, 2, 1, 0.5)


def shed2():
    ground()
    lean_to(1.95, 1.05, 1.1, "leaf", -0.05, 0.4)
    log_stack(-0.55, 0.35, 5, 5, 0.9)
    log_stack(0.48, 0.35, 4, 3, 0.9)
    axe_block(0.95, -0.85)
    log_stack(-0.65, -0.85, 4, 2, 0.55)


def shed3():
    ground(1.55)
    lean_to(2.2, 1.15, 1.25, "leaf", -0.05, 0.5, 0.45, 6)
    log_stack(-0.62, 0.45, 5, 6, 1.0)
    log_stack(0.52, 0.45, 5, 4, 1.0)
    box("beam", -0.15, -0.8, 0.3, 1.7, 0.45, 0.09)
    for sx in (-0.85, 0.55):
        for sy in (-0.98, -0.62):
            box("beam", sx, sy, 0, 0.09, 0.09, 0.32)
    gear(0.1, -0.82, 0.42, 0.3, "steel", d=0.04)
    cyl("log", -0.62, -0.8, 0.49, 0.1, 0.8, rot=XROT)
    for k in range(4):
        box("pale", 1.12, -0.75, 0.09 * k, 0.4, 0.8, 0.075)


def forge(x, y, s=1.0):
    stones(0.6 * s, 0.55 * s, 0.42 * s, x=x, y=y, rowh=0.14, brick=0.22)
    box("black", x, y, 0.42 * s, 0.5 * s, 0.45 * s, 0.05, line=0)
    for i in range(6):
        cyl("fire", x + rng.uniform(-0.16, 0.16) * s, y + rng.uniform(-0.13, 0.13) * s, 0.45 * s, 0.09 * s,
            rng.uniform(0.18, 0.36) * s, 0, seg=8, bevel=0, line=0.01)


def workshop1():
    ground()
    lean_to(1.5, 1.1, 1.05, "orange", -0.1, 0.3)
    forge(-0.3, -0.05, 1.15)
    anvil(0.35, -0.75, s=1.4)
    chimney(-0.45, 0.8, 1.0, 0.75, 0.32)
    barrel(-0.9, -0.75)
    crate(0.98, -0.2, s=0.32)


def workshop2():
    ground()
    stones(1.3, 1.25, 0.95, x=-0.4, y=0.2)
    gable(1.3, 1.25, 0.95, 0.7, "orange", 0.16, "plank", -0.4, 0.2)
    R, F = Face("R", 0.28), Face("F", -0.46)
    R.shape("stonedark", 0.2, 0, [(-0.38, 0), (0.38, 0), (0.38, 0.5), (0.2, 0.78), (-0.2, 0.78), (-0.38, 0.5)], 0.08)
    R.box("black", 0.2, 0.02, 0.56, 0.5, 0.03, 0.07, line=0)
    for u, h in ((0.04, 0.3), (0.2, 0.42), (0.36, 0.28)):
        cyl("fire", 0.4, u, 0.04, 0.1, h, 0, seg=8, bevel=0, line=0.01)
    F.window(-0.65, 0.4, 0.3, 0.3)
    F.box("beam", 0.0, 0.35, 0.42, 0.42, 0.04, 0.02)
    F.box("steel", -0.08, 0.42, 0.05, 0.26, 0.03, 0.06)
    F.box("steel", 0.09, 0.62, 0.2, 0.08, 0.04, 0.06)
    F.box("pale", 0.09, 0.4, 0.04, 0.24, 0.03, 0.06)
    chimney(-0.65, 0.5, 1.2, 0.9, 0.34)
    anvil(0.85, -0.55, s=1.3)
    barrel(-0.95, -0.85, s=1.1)
    barrel(-0.62, -0.95, s=0.95)
    crate(0.95, 0.85, s=0.34)


def workshop3():
    ground(1.55)
    stones(1.6, 1.4, 1.1, x=-0.3, y=0.25)
    gable(1.6, 1.4, 1.1, 0.8, "orange", 0.17, "stone", -0.3, 0.25, 7)
    R, F = Face("R", 0.53), Face("F", -0.49)
    R.shape("stonedark", 0.25, 0, [(-0.44, 0), (0.44, 0), (0.44, 0.58), (0.24, 0.9), (-0.24, 0.9), (-0.44, 0.58)], 0.08)
    R.box("black", 0.25, 0.02, 0.64, 0.6, 0.03, 0.07, line=0)
    for u, h in ((0.03, 0.34), (0.25, 0.5), (0.47, 0.32)):
        cyl("fire", 0.66, u, 0.04, 0.12, h, 0, seg=8, bevel=0, line=0.01)
    gear(0.72, 0.25, 1.42, 0.25, "gold", XROT)
    F.window(-0.75, 0.5, 0.3, 0.34)
    F.window(-0.2, 0.5, 0.3, 0.34)
    gear(0.28, -0.56, 0.62, 0.19, "steel")
    chimney(-0.75, 0.6, 1.4, 1.0, 0.36)
    chimney(-0.15, 0.6, 1.4, 0.8, 0.3)
    anvil(1.08, -0.6, s=1.4)
    crate(-1.0, -0.98, s=0.38)
    crate(-0.55, -1.02, s=0.32)
    gear(-0.55, -1.02, 0.42, 0.13, "gold", (0, 0, 0.001), 0.06)
    barrel(1.1, 0.98, s=1.2)


def mill1():
    ground(1.3)
    logs(1.0, 1.0, 0.35, r=0.09)
    planks(0.9, 0.9, 1.05, 0.35)
    gable(0.9, 0.9, 1.4, 0.55, "thatch", 0.14, rows=4)
    sails(0.72, 0, 1.45, 0.85)
    Face("F", -0.48).door(0, 0.02, 0.34, 0.62)
    Face("F", -0.48).window(0, 0.95, 0.22, 0.22)
    sack(-0.75, -0.75, s=1.1)


def mill2():
    ground(1.35)
    round_stones(0.72, 0.4, n=18)
    cyl("white", 0, 0, 0.4, 0.68, 1.35, 0.5, seg=32)
    cyl("beam", 0, 0, 1.72, 0.56, 0.09, seg=32)
    cone_roof(0.68, 0.7, 1.8, "red", n=15)
    sails(0.78, 0, 1.62, 1.0)
    F = Face("F", -0.7)
    F.door(-0.05, 0.02, 0.38, 0.66)
    Face("F", -0.55).window(-0.05, 1.12, 0.24, 0.24)
    sack(-0.85, -0.7, s=1.15)
    sack(-0.55, -0.98, s=1.0)
    crate(0.9, -0.9, s=0.3)


def mill3():
    ground(1.5)
    round_stones(0.85, 1.0, r2=0.76, n=20)
    cyl("beam", 0, 0, 1.0, 0.98, 0.09, seg=32)
    for i in range(18):
        a = i / 18 * math.tau
        box("white", 0.92 * math.cos(a), 0.92 * math.sin(a), 1.08, 0.05, 0.05, 0.22, rot=(0, 0, a))
    cyl("white", 0, 0, 1.05, 0.66, 1.0, 0.52, seg=32)
    cyl("gold", 0, 0, 2.03, 0.58, 0.09, seg=32)
    cone_roof(0.7, 0.75, 2.1, "roofblue", n=15)
    sails(0.8, 0, 1.95, 1.15, "wheat")
    F = Face("F", -0.84)
    F.door(-0.1, 0.02, 0.44, 0.76, trim="stonedark")
    Face("F", -0.6).window(-0.05, 1.5, 0.24, 0.26)
    for x, y, s in ((-1.0, -0.72, 1.2), (-0.72, -1.02, 1.1), (-1.02, -1.02, 1.0), (0.98, -0.98, 1.1)):
        sack(x, y, s=s)
    crate(1.05, -0.55, s=0.34)
    flag(0, 0, 2.85, 0.4, "red", 0.9)


def guard(z, look=0.0, turn=None, pull=0.0, arrow=True, nock=False, breath=0.0, cap="leaf", band="gold", coat="leaf", helmet=False):
    """The archer on a tower, standing at height `z`.

    On watch `look` turns the head, -1 to 1. With `turn` set, the archer aims that way: 0 faces the
    viewer and a quarter turn faces the right of the picture. `pull` draws the string, 0 to 1.
    """
    aiming = turn is not None
    yaw = turn if aiming else look * 0.45
    x, y = at(0, 0.36)
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 4 + yaw, 4, "Z") @ Matrix.Scale(1.22, 4)

    def lump(m, r, f, up, rr, rf, ru, line=0.012, frame=base):
        o = ball(m, 0, 0, 0, 1, line=line / max(rr, rf, ru))
        o.matrix_world = frame @ Matrix.Translation((r, -f, up)) @ Matrix.Diagonal((rr, rf, ru, 1))

    def rod(m, a, b, r, line=0.01, r2=None):
        a, b = Vector((a[0], -a[1], a[2])), Vector((b[0], -b[1], b[2]))
        o = cyl(m, 0, 0, 0, r, 1, r2, seg=10, bevel=0, line=0)
        if line:
            mod = o.modifiers.new("ink", "SOLIDIFY")
            mod.thickness, mod.offset, mod.use_flip_normals, mod.material_offset, mod.use_rim = line, 1, True, 1, False
        o.data.transform(Matrix.Diagonal((1, 1, (b - a).length, 1)))
        o.matrix_world = base @ Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()

    up = 0.012 * breath
    lump("dark", 0, 0, 0.14, 0.15, 0.13, 0.16)
    lump(coat, 0, 0, 0.32 + up, 0.19, 0.155, 0.2)
    lump("dark", 0, 0, 0.25 + up, 0.195, 0.165, 0.035, 0)
    rod("beam", (0.06, -0.17, 0.26 + up), (0.14, -0.19, 0.56 + up), 0.05)
    for k in (-0.03, 0.03):
        rod("red", (0.14 + k, -0.19, 0.56 + up), (0.16 + k, -0.2, 0.65 + up), 0.018, 0.006)

    head = base @ Matrix.Translation((0, 0, 0.62 + up)) @ Matrix.Rotation(0 if aiming else look * 0.75, 4, "Z")
    skin = "skin"
    lump(skin, 0, 0, 0, 0.2, 0.19, 0.185, frame=head)
    for s in (-1, 1):
        lump("black", s * 0.075, 0.175, 0.0, 0.026, 0.02, 0.042, 0, head)
        lump("pink", s * 0.125, 0.145, -0.06, 0.035, 0.02, 0.022, 0, head)
        lump(skin, s * 0.2, 0.0, -0.02, 0.04, 0.035, 0.05, 0.01, head)
    lump(skin, 0, 0.19, -0.035, 0.03, 0.025, 0.025, 0.006, head)
    if helmet:
        lump(cap, 0, -0.02, 0.085, 0.222, 0.215, 0.15, frame=head)
        lump(band, 0, -0.01, 0.07, 0.235, 0.23, 0.035, 0.008, head)
        lump(band, 0, -0.02, 0.25, 0.035, 0.035, 0.045, 0.008, head)
    else:
        lump(cap, 0, -0.03, 0.08, 0.225, 0.22, 0.14, frame=head)
        lump(cap, 0, -0.16, 0.13, 0.1, 0.16, 0.08, frame=head)
        lump("red", 0.17, -0.09, 0.2, 0.025, 0.07, 0.11, 0.008, head)

    # The bow leans over a little, so its curve shows when the archer faces the viewer.
    if aiming:
        lean, grip, size = 0.6, (-0.04, 0.36, 0.44 + up), 0.36
    else:
        lean, grip, size = 0.25, (-0.24, 0.16, 0.36 + up), 0.36
    hand = (0.05, 0.3 - 0.27 * pull, 0.45 + up)

    def on_bow(t):
        rise = size * math.sin(t * 1.15)
        back = (0.17 + 0.07 * pull) * (1 - math.cos(t * 1.15)) / (1 - math.cos(1.15))
        return (grip[0] + rise * math.sin(lean), grip[1] - back, grip[2] + rise * math.cos(lean))

    curve = [on_bow(-1 + i / 5) for i in range(11)]
    for a, b in zip(curve, curve[1:]):
        rod("dark", a, b, 0.026, 0.008)
    tied = hand if aiming and pull > 0 else tuple((curve[0][i] + curve[-1][i]) / 2 for i in range(3))
    for tip in (curve[0], curve[-1]):
        rod("white", tip, tied, 0.008, 0)
    rod(coat, (-0.17, 0.02, 0.42 + up), grip, 0.05)
    lump(skin, *grip, 0.05, 0.05, 0.05, 0.01)
    if nock:
        rod(coat, (0.17, 0, 0.42 + up), (0.24, -0.1, 0.56 + up), 0.05)
        lump(skin, 0.22, -0.16, 0.64 + up, 0.05, 0.05, 0.05, 0.01)
    elif aiming:
        elbow = (0.27, hand[1] - 0.12, 0.45 + up)
        rod(coat, (0.17, 0, 0.42 + up), elbow, 0.05)
        rod(coat, elbow, hand, 0.045)
        lump(skin, *hand, 0.05, 0.05, 0.05, 0.01)
        if arrow:
            tip = (grip[0], grip[1] + 0.16, grip[2])
            rod("pale", hand, tip, 0.014, 0.006)
            rod("steel", tip, (tip[0], tip[1] + 0.09, tip[2]), 0.04, 0.006, 0.002)
    else:
        rod(coat, (0.17, 0, 0.42 + up), (0.24, 0.1, 0.28 + up), 0.05)
        lump(skin, 0.23, 0.14, 0.25 + up, 0.05, 0.05, 0.05, 0.01)


def tower_top(z, w, roof, trim, wall, **kit):
    """The lookout: a railing, an open front corner for the archer, and a roof held up at the other three."""
    tall = 1.18
    box(trim, 0, 0, z, w + 0.3, w + 0.3, 0.1)
    for sx, sy in ((-1, -1), (1, 1), (-1, 1)):
        box(trim, sx * w / 2, sy * w / 2, z + 0.1, 0.1, 0.1, tall)
    for f in (Face("F", -w / 2 - 0.06), Face("R", w / 2 + 0.06)):
        for i in range(5):
            f.box(wall, (i - 2) * (w + 0.1) / 5, z + 0.1, (w + 0.1) / 5 - 0.01, 0.27, 0.06)
    s = (w / 2 + 0.12) * math.sqrt(2)
    rows, h = 5, 0.66
    for k in range(rows):
        a, b = 1 - k / rows, 1 - (k + 1.25) / rows
        cyl(roof, 0, 0, z + tall + 0.08 + h * k / rows, s * a, h / rows * 1.25, s * max(b, 0.02), seg=4, bevel=0.02).rotation_euler[2] = math.pi / 4
    guard(z + 0.1, **kit)
    flag(0, 0, z + tall + 0.7, 0.5)


def tower1():
    ground(1.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl("log", sx * 0.42, sy * 0.42, 0, 0.09, 1.55, seg=12)
    for side in ("F", "R"):
        f = Face(side, -0.44 if side == "F" else 0.44)
        for s in (-1, 1):
            f.box("beam", 0, 0.75, 1.15, 0.08, 0.05, rot=(0, s * 0.85, 0) if side == "F" else (s * 0.85, 0, 0))
    for i in range(8):
        u = -0.7 + i * 0.2
        for x, y in ((u, -0.72), (0.72, u)):
            cyl("log", x, y, 0, 0.095, 0.48, seg=10)
            cyl("logend", x, y, 0.48, 0.095, 0.16, 0.0, seg=10)
    tower_top(1.5, 0.92, "thatch", "beam", "plank")


def stone_tower(m, roof, trim, big=False, **kit):
    ground(1.0)
    stones(1.25, 1.25, 0.5, m=m)
    stones(1.0, 1.0, 1.1, 0.5, m)
    Face("R", 0.66).door(0, 0.0, 0.38, 0.62, trim="dark")
    for f in (Face("F", -0.54), Face("R", 0.54)):
        f.window(0, 0.98, 0.18, 0.3)
    if big:
        for f in (Face("F", -0.55), Face("R", 0.55)):
            f.box("gold", 0, 1.42, 1.06, 0.08, 0.05)
        Face("F", -0.68).box("blue", 0, 0.08, 0.34, 0.36, 0.03)
        Face("F", -0.68).disc("gold", 0, 0.27, 0.1, 0.03, 0.03)
    tower_top(1.6, 0.98, roof, trim, m, **kit)


def hall():
    """The main store of the camp: a long hall with its doors wide open on the wood and gold inside."""
    ground(1.95)
    stones(2.9, 1.5, 0.24, x=-0.05, y=0.5, rowh=0.12)
    planks(2.7, 1.3, 1.05, 0.24, x=-0.05, y=0.5, m="plank")
    gable(2.7, 1.3, 1.29, 0.85, "teal", 0.2, x=-0.05, y=0.5, rows=6)
    # A lantern tower on the ridge, so the hall stands out from every other roof.
    planks(0.5, 0.5, 0.42, 1.95, x=-0.05, y=0.5, m="pale", step=0.13)
    Face("F", 0.25).round_window(-0.05, 2.18, 0.11)
    Face("R", 0.2).round_window(0.5, 2.18, 0.11)
    cone_roof(0.46, 0.5, 2.38, "teal", -0.05, 0.5, 4, 12)
    flag(-0.05, 0.5, 2.9, 0.62, "gold", 1.15)
    F = Face("F", -0.15)
    F.box("black", -0.05, 0.24, 1.75, 0.92, 0.02, 0.03)
    for u in (-0.98, 0.88):
        F.box("beam", u, 0.24, 0.13, 1.0, 0.1, 0.04)
    log_stack(-0.55, -0.42, 5, 4, 0.5, 0.09, 0.02)
    crate(0.2, -0.36, s=0.44)
    crate(0.62, -0.38, s=0.4)
    crate(0.4, -0.34, 0.44, 0.34)
    box("door", 0.36, -1.02, 0, 0.8, 0.5, 0.32)
    for u in (0.08, 0.64):
        box("gold", u, -1.02, 0, 0.07, 0.53, 0.33, line=0.006)
    for i in range(38):
        cyl("gold", 0.36 + rng.uniform(-0.31, 0.31), -1.02 + rng.uniform(-0.16, 0.16), 0.31 + rng.uniform(0, 0.16), 0.075, 0.028,
            rot=(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), 0), seg=14, line=0.008)
    log_stack(-0.85, -1.12, 3, 2, 0.6)
    barrel(1.6, -0.1, s=1.35)
    barrel(1.62, 0.36, s=1.2)
    sack(1.42, -0.55, s=1.25)
    sack(1.12, -0.86, s=1.05)
    R = Face("R", 1.3)
    R.round_window(0.5, 1.42, 0.15)


def loaf(x, y, z, s=1.0, turn=0.0):
    o = ball("log", 0, 0, 0, 1, line=INK * 5)
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Diagonal((0.2 * s, 0.1 * s, 0.1 * s, 1))


def bakery(n):
    """Whitewashed, with a round brick oven that is always lit and bread on a table outside."""
    ground([1.45, 1.45, 1.55][n - 1])
    w, h = (1.35, 0.95) if n == 1 else (1.55, 1.1)
    if n == 1:
        planks(w, 1.2, h, m="pale", x=-0.35, y=0.35)
    else:
        stones(w, 1.2, 0.35, x=-0.35, y=0.35)
        planks(w, 1.2, h - 0.35, 0.35, "plaster", x=-0.35, y=0.35, step=9)
    gable(w, 1.2, h, 0.7, "thatch" if n == 1 else "brick", 0.17, "plaster" if n > 1 else "pale", -0.35, 0.35)
    F, R = Face("F", -0.29), Face("R", -0.35 + w / 2 + 0.03)
    F.door(-0.72, 0, 0.36, 0.7)
    F.window(-0.1, 0.36, 0.42, 0.32)
    R.round_window(0.35, h + 0.18, 0.12)
    chimney(-0.7, 0.75, h + 0.2, 0.75, 0.3, m="brick")
    # The oven, with its mouth to the viewer.
    ox, oy = 0.85, 0.05
    ou, ov = (ox + oy) * math.sqrt(0.5), (ox - oy) * math.sqrt(0.5)
    round_stones(0.42, 0.34, x=ox, y=oy, m="brick", n=12, rowh=0.17)
    ball("brick", ox, oy, 0.36, 0.42, 0.95)
    blob("black", ou, ov + 0.36, 0.48, 0.17, 0.08, 0.16, 0)
    blob("fire", ou, ov + 0.42, 0.42, 0.11, 0.05, 0.08, 0)
    # Bread on a table.
    box("beam", -0.25, -0.95, 0.3, 1.1, 0.42, 0.07)
    for sx in (-0.72, 0.22):
        box("beam", sx, -0.95, 0, 0.09, 0.3, 0.3)
    for i, x in enumerate((-0.6, -0.25, 0.1)):
        loaf(x, -1.0, 0.45, 1.0, 0.7)
        if n > 1:
            loaf(x + 0.02, -0.82, 0.55, 0.9, 0.5)
    sack(0.75, -0.75, s=1.05)
    if n > 1:
        sack(1.05, -0.62, s=0.95)
        for i in range(7):
            F.box("red" if i % 2 else "white", -0.1 + (i - 3) * 0.1, 0.78, 0.1, 0.1, 0.24, 0.05, line=0.006)
    if n == 3:
        flag(-0.35 + w / 2 + 0.1, 0.35, h + 0.8, 0.55, "orange")
        # A pretzel ring on a post.
        box("beam", -1.2, -0.55, 0, 0.09, 0.09, 1.15)
        for a in range(10):
            t = a / 10 * math.tau
            blob("orange", (-1.2 - 0.55) * math.sqrt(0.5) + 0.17 * math.cos(t), (-1.2 + 0.55) * math.sqrt(0.5) + 0.08, 1.28 + 0.17 * math.sin(t), 0.07, 0.06, 0.07)


def cottage(x, y, s, wall, roof, smoke=True):
    planks(0.95 * s, 0.85 * s, 0.62 * s, m=wall, x=x, y=y, step=9)
    gable(0.95 * s, 0.85 * s, 0.62 * s, 0.52 * s, roof, 0.13, wall, x, y, 4, 0.17)
    Face("F", y - 0.425 * s - 0.03).door(x - 0.2 * s, 0, 0.26 * s, 0.46 * s)
    Face("F", y - 0.425 * s - 0.03).window(x + 0.2 * s, 0.24 * s, 0.17 * s, 0.17 * s)
    Face("R", x + 0.475 * s + 0.03).window(y, 0.24 * s, 0.2 * s, 0.2 * s)
    chimney(x - 0.22 * s, y + 0.12 * s, 0.85 * s, 0.42 * s, 0.18, smoke)


def cottages(n):
    """Small homes round a yard: one, then two, then three."""
    ground([1.35, 1.5, 1.6][n - 1])
    if n == 1:
        cottage(-0.1, 0.25, 1.45, "plaster", "thatch")
        crop_rows(-0.9, 0.3, -1.05, -0.7, ["leaf"])
    else:
        cottage(-0.62, 0.7, 1.2, "plaster", "red")
        cottage(0.72, 0.35, 1.1, "white", "roofblue", n == 2)
        if n == 3:
            cottage(-0.72, -0.72, 1.0, "pale", "leaf", False)
    lx = 0.75 if n == 1 else 0.35
    # Washing on a line, so it reads as somewhere people live.
    for x in (lx - 0.3, lx + 0.72):
        box("beam", x, -0.95, 0, 0.07, 0.07, 0.72)
    cyl("rope", lx + 0.21, -0.95, 0.68, 0.015, 1.0, rot=XROT, seg=6, bevel=0, line=0.006)
    for i, m in enumerate(("red", "white", "blue")):
        box(m, lx - 0.08 + i * 0.3, -0.95, 0.36, 0.22, 0.03, 0.32, bevel=0.01)
    if n > 1:
        for i in range(6):
            tuft(-0.1 + rng.uniform(-0.2, 0.2), -0.2 + rng.uniform(-0.2, 0.2))
        for x, y, m in ((-0.12, -0.1, "red"), (0.05, -0.25, "gold"), (-0.2, -0.3, "white")):
            ball(m, x, y, 0.17, 0.05, line=0.008)
    barrel(1.1 if n == 1 else 1.3, 0.0 if n == 1 else -0.35, s=1.1)


def mason(n):
    """The stonecutter's yard: blocks of stone, a hoist, and a shelter that grows."""
    ground([1.45, 1.5, 1.55][n - 1])
    if n == 1:
        lean_to(1.35, 0.9, 0.9, "blue", -0.35, 0.5)
    else:
        stones(1.35, 1.0, 0.95, x=-0.4, y=0.55)
        gable(1.35, 1.0, 0.95, 0.6, "blue", 0.16, "stone", -0.4, 0.55, 5)
        Face("F", 0.02).door(-0.7, 0, 0.36, 0.68, trim="stonedark")
        Face("F", 0.02).window(-0.1, 0.4, 0.28, 0.28, "stonedark")
    for x, z in ((0.65, 0), (1.05, 0), (0.85, 0.3)):
        box("stone", x, -0.25, z, 0.38, 0.42, 0.29)
    # A half-cut block with a mallet and chisel on it.
    box("stone", -0.45, -0.75, 0, 0.75, 0.55, 0.42, bevel=0.04)
    box("stonedark", -0.45, -0.75, 0.42, 0.5, 0.32, 0.03, line=0)
    cyl("beam", -0.3, -0.75, 0.56, 0.03, 0.42, rot=(0, 1.2, 0.4), seg=8)
    cyl("pale", -0.5, -0.85, 0.52, 0.09, 0.2, rot=(1.3, 0, 0.4), seg=12)
    for x, y, r in ((0.2, -1.05, 0.08), (0.35, -0.9, 0.06), (0.05, -0.95, 0.05), (-1.05, -0.5, 0.09)):
        ball("stone", x, y, 0.04, r, 0.7)
    # The hoist.
    hx, hy, hh = 1.0, 0.75, 1.5 if n < 3 else 1.9
    box("beam", hx, hy, 0, 0.13, 0.13, hh)
    box("beam", hx - 0.12, hy - 0.4, hh - 0.08, 0.1, 1.1, 0.1)
    cyl("rope", hx - 0.12, hy - 0.85, hh - 0.55, 0.018, 0.5, seg=6, bevel=0, line=0.006)
    box("stone", hx - 0.12, hy - 0.85, hh - 0.85, 0.3, 0.3, 0.26)
    if n > 1:
        for x, y, z in ((-1.1, -0.95, 0), (0.55, -0.95, 0), (0.92, -0.95, 0), (0.73, -0.95, 0.27)):
            box("brick" if n == 3 else "stone", x, y, z, 0.34, 0.34, 0.25)
    if n == 3:
        flag(-0.4, 0.55, 1.6, 0.55, "gold")
        gear(hx - 0.12, hy - 0.05, hh + 0.08, 0.16, "iron", XROT, 0.06)


def hay(x, y, z=0.0, m="wheat"):
    box(m, x, y, z, 0.42, 0.3, 0.26, bevel=0.05)
    for k in (-0.1, 0.1):
        box("orange", x + k, y, z - 0.005, 0.03, 0.32, 0.275, line=0)


def horse(u, v, m, mane, s=1.0):
    blob(m, u, v, 0.5 * s, 0.34 * s, 0.19 * s, 0.2 * s)
    for du, dv in ((-0.2, 0.08), (0.2, 0.08), (-0.2, -0.1), (0.2, -0.1)):
        x, y = at(u + du * s, v + dv * s)
        cyl(m, x, y, 0, 0.055 * s, 0.4 * s, 0.07 * s, seg=10)
        cyl("dark", x, y, 0, 0.06 * s, 0.07 * s, seg=10, line=0)
    blob(m, u - 0.34 * s, v, 0.72 * s, 0.12 * s, 0.11 * s, 0.24 * s, turn=-0.5)
    blob(m, u - 0.52 * s, v + 0.03, 0.88 * s, 0.17 * s, 0.1 * s, 0.1 * s, turn=-0.3)
    for k in range(4):
        blob(mane, u - (0.42 - k * 0.07) * s, v, (0.98 - k * 0.09) * s, 0.06 * s, 0.05 * s, 0.09 * s)
    horn(m, u - 0.43 * s, v + 0.05, 0.95 * s, 0.04 * s, 0.13 * s, -0.1)
    blob(mane, u + 0.38 * s, v, 0.46 * s, 0.06 * s, 0.06 * s, 0.2 * s, turn=-0.3)
    blob("black", u - 0.54 * s, v + 0.12 * s, 0.92 * s, 0.022 * s, 0.02 * s, 0.028 * s, 0)


def stable(n):
    """Open stalls with hay, and one more pony at every step."""
    ground([1.45, 1.5, 1.6][n - 1])
    if n < 3:
        lean_to(1.5 if n == 1 else 1.9, 0.95, 1.05, "thatch" if n == 1 else "red", -0.1, 0.55)
    else:
        planks(2.0, 1.0, 1.1, m="plank", x=-0.05, y=0.6, trim="white")
        gable(2.0, 1.0, 1.1, 0.7, "red", 0.16, "plank", -0.05, 0.6, 5, ridge="white")
        F = Face("F", 0.06)
        for u in (-0.65, -0.02, 0.6):
            F.box("white", u, 0, 0.5, 0.82, 0.03)
            F.box("black", u, 0.4, 0.4, 0.36, 0.02, 0.03, line=0)
            F.box("door", u, 0.02, 0.42, 0.38, 0.04, 0.03)
        flag(-0.05, 0.6, 1.85, 0.5, "blue")
    hay(-0.9, -0.75)
    hay(-0.9, -0.42)
    hay(-0.9, -0.6, 0.26)
    # A water trough.
    box("beam", 1.0, -0.2, 0, 0.3, 0.75, 0.24)
    box("blue", 1.0, -0.2, 0.2, 0.2, 0.63, 0.045, line=0)
    horse(0.05, 0.95, "log", "dark", 1.15)
    if n > 1:
        horse(0.95, 0.62, "white", "wheat", 1.05)
    fence(-1.25, -1.3, 1.1, -1.3, 6)


def fountain(n):
    """Blink's fairy light, floating over a stone basin."""
    ground([1.2, 1.3, 1.45][n - 1], m="grass")
    r = [0.72, 0.85, 1.0][n - 1]
    round_stones(r, 0.32, m="cement" if n == 3 else "stone", rowh=0.16, n=18)
    cyl("stonedark" if n < 3 else "gold", 0, 0, 0.32, r + 0.07, 0.07, seg=32)
    cyl("blue", 0, 0, 0.36, r - 0.08, 0.05, seg=32, line=0)
    cyl("cement", 0, 0, 0.3, 0.16, 0.7 if n < 3 else 0.6, 0.11, seg=16)
    z = 1.0
    if n > 1:
        cyl("cement", 0, 0, 0.88, 0.18, 0.12, 0.42, seg=24)
        cyl("blue", 0, 0, 0.99, 0.36, 0.03, seg=24, line=0)
        for i in range(8):
            a = i / 8 * math.tau
            cyl("steel", 0.42 * math.cos(a), 0.42 * math.sin(a), 0.4, 0.022, 0.55, seg=6, bevel=0, line=0)
        z = 1.12
    if n == 3:
        cyl("gold", 0, 0, 0.98, 0.08, 0.42, 0.06, seg=12)
        z = 1.5
    k = [0.24, 0.27, 0.32][n - 1]
    pts = [((k if i % 2 == 0 else k * 0.48) * math.sin(i * math.pi / 5), (k if i % 2 == 0 else k * 0.48) * math.cos(i * math.pi / 5)) for i in range(10)]
    star = prism("glass", pts, 0.12, (0, 0, 0), bevel=0.03)
    star.matrix_world = Matrix.Translation((0, 0, z + k)) @ Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Translation((0, -0.06, 0))
    for i in range(4 + n * 3):
        a = i * 2.4
        ball("glass", 0.62 * math.cos(a) * r, 0.62 * math.sin(a) * r, 0.6 + (i * 0.37) % 0.9, 0.035, line=0)
    for i in range(6 + n * 2):
        a = -2.7 + i * 0.36
        x, y = math.cos(a) * (r + 0.24), math.sin(a) * (r + 0.24)
        tuft(x, y)
        ball(("purple", "pink", "white")[i % 3], x, y - 0.03, 0.16, 0.055, line=0.01)
    if n > 1:
        # Glowing mushrooms.
        for u, v, q in ((-1.05, 0.35, 1.0), (1.08, 0.3, 0.85)) if n == 2 else ((-1.2, 0.4, 1.2), (1.22, 0.35, 1.05), (-1.0, 0.75, 0.75)):
            x, y = at(u, v)
            cyl("furpale", x, y, 0, 0.06 * q, 0.26 * q, seg=10)
            blob("purple", u, v, 0.3 * q, 0.19 * q, 0.19 * q, 0.13 * q)
            for d in (-0.08, 0.06):
                blob("glass", u + d * q, v + 0.15 * q, 0.34 * q, 0.03 * q, 0.03 * q, 0.03 * q, 0)


def target(x, y, s=1.0):
    """A straw target on legs, turned to the viewer."""
    k = Matrix.Translation((x, y, 0.62 * s)) @ Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Rotation(math.pi / 2 - 0.12, 4, "X")
    for m, r, d in (("wheat", 0.42, 0.14), ("white", 0.36, 0.17), ("red", 0.27, 0.19), ("white", 0.18, 0.21), ("red", 0.09, 0.23)):
        o = cyl(m, 0, 0, 0, r * s, d * s, seg=28, line=INK if r > 0.4 else 0.004)
        o.matrix_world = k
    for u in (-0.26, 0.26):
        dx, dy = at(u * s, -0.05)
        cyl("beam", x + dx, y + dy, 0, 0.04 * s, 0.72 * s, seg=8)
    o = cyl("pale", 0, 0, 0, 0.018, 0.4 * s, seg=6, bevel=0, line=0.008)
    o.matrix_world = k @ Matrix.Translation((0.06 * s, 0.05 * s, 0.24 * s))
    o = cyl("red", 0, 0, 0, 0.05 * s, 0.1 * s, 0.03 * s, seg=4, bevel=0, line=0.006)
    o.matrix_world = k @ Matrix.Translation((0.06 * s, 0.05 * s, 0.42 * s))


def archery(n):
    """Straw targets, a rack of bows, and a roof for the archers later on."""
    ground([1.45, 1.5, 1.6][n - 1])
    if n == 1:
        lean_to(1.1, 0.75, 0.95, "leaf", -0.45, 0.7)
    else:
        planks(1.5, 0.9, 1.0, x=-0.3, y=0.7, m="plank" if n == 2 else "pale")
        gable(1.5, 0.9, 1.0, 0.6, "leaf", 0.16, "plank" if n == 2 else "pale", -0.3, 0.7, 5)
        F = Face("F", 0.22)
        F.box("black", -0.62, 0.02, 0.4, 0.66, 0.02, 0.02, line=0)
        F.window(0.05, 0.4, 0.34, 0.28)
    if n == 3:
        stones(0.62, 0.62, 1.55, x=0.95, y=0.75, rowh=0.2, brick=0.26)
        battlement(0.62, 0.62, 1.55, x=0.95, y=0.75, s=0.15)
        Face("F", 0.42).window(0.95, 0.95, 0.14, 0.28, "stonedark")
        flag(0.95, 0.75, 1.75, 0.7, "leaf", 1.1)
    target(-0.35, -0.7, 1.15)
    if n > 1:
        target(0.75, -0.45, 1.0)
    # Arrows in a barrel.
    barrel(1.1, -1.0 if n > 1 else -0.35, s=1.0)
    bx, by = 1.1, -1.0 if n > 1 else -0.35
    for i in range(6):
        a = i / 6 * math.tau
        cyl("pale", bx + 0.07 * math.cos(a), by + 0.07 * math.sin(a), 0.25, 0.014, 0.42, seg=6, bevel=0, line=0.006)
        cyl("red" if i % 2 else "white", bx + 0.07 * math.cos(a), by + 0.07 * math.sin(a), 0.6, 0.03, 0.11, 0.02, seg=6, bevel=0, line=0.006)


def inn(n):
    """A tall house for travellers, with a mug of cocoa on its sign and lamps in every window."""
    ground([1.45, 1.5, 1.6][n - 1])
    w, d = [1.35, 1.6, 1.8][n - 1], 1.2
    x, y = -0.2, 0.35
    stones(w, d, 0.7, x=x, y=y)
    F, R = Face("F", y - d / 2 - 0.04), Face("R", x + w / 2 + 0.04)
    F.door(x - 0.3, 0, 0.38, 0.64, trim="stonedark")
    F.window(x + 0.25, 0.26, 0.26, 0.26)
    R.window(y, 0.26, 0.3, 0.26)
    top = 0.7
    if n > 1:
        planks(w + 0.14, d + 0.14, 0.62, 0.7, "plaster", x=x, y=y, step=9)
        Fu, Ru = Face("F", y - d / 2 - 0.1), Face("R", x + w / 2 + 0.1)
        for u in ((-0.45, 0.0, 0.45) if n == 2 else (-0.6, -0.2, 0.2, 0.6)):
            Fu.window(x + u, 0.9, 0.2, 0.24)
        for u in (-0.3, 0.3):
            Ru.window(y + u, 0.9, 0.2, 0.24)
        Fu.box("beam", x, 0.68, w + 0.2, 0.09, 0.07)
        Ru.box("beam", y, 0.68, d + 0.2, 0.09, 0.07)
        top = 1.32
    gable(w + (0.14 if n > 1 else 0), d + (0.14 if n > 1 else 0), top, 0.78, "purple", 0.17, "plaster", x, y)
    Face("R", x + w / 2 + (0.1 if n > 1 else 0.03)).round_window(y, top + 0.26, 0.13)
    chimney(x - 0.35, y + 0.3, top + 0.3, 0.75, 0.28)
    if n == 3:
        chimney(x + 0.4, y + 0.3, top + 0.3, 0.6, 0.24, False)
        flag(x + w / 2 + 0.15, y, top + 0.85, 0.5, "gold")
    # The sign: a mug of something warm.
    sx, sy = 0.95, -0.85
    box("beam", sx, sy, 0, 0.1, 0.1, 1.2)
    u, v = (sx + sy) * math.sqrt(0.5), (sx - sy) * math.sqrt(0.5)
    facing("door", u, v + 0.09, 0.98, 0.56, 0.52, 0.06, line=INK)
    facing("red", u - 0.04, v + 0.15, 0.95, 0.24, 0.27, 0.04, line=0.008)
    facing("white", u - 0.04, v + 0.16, 1.1, 0.28, 0.1, 0.05, line=0.008)
    facing("red", u + 0.13, v + 0.15, 0.96, 0.08, 0.14, 0.03, line=0.008)
    # A table with a bench.
    cyl("beam", -0.7, -0.95, 0, 0.07, 0.3, seg=10)
    cyl("pale", -0.7, -0.95, 0.3, 0.33, 0.06, seg=20)
    for dx, dy in ((0.1, 0.05), (-0.12, -0.08)):
        cyl("red", -0.7 + dx, -0.95 + dy, 0.36, 0.05, 0.11, seg=10)
        ball("white", -0.7 + dx, -0.95 + dy, 0.48, 0.055, 0.6, line=0.006)
    for sx2, sy2 in ((-0.15, -1.1), (-1.15, -0.75)):
        cyl("log", sx2, sy2, 0, 0.12, 0.2, seg=12)
    barrel(0.95, -0.1, s=1.2)
    if n > 1:
        barrel(0.98, 0.3, s=1.1)


def stakes(r, m="gold"):
    pts = [(-r, -r), (r, -r), (r, r), (-r, r)]
    for x, y in pts:
        cyl("beam", x, y, 0, 0.055, 0.46, seg=10)
        ball(m, x, y, 0.49, 0.075)
    for i in range(4):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % 4]
        cyl("rope", (x0 + x1) / 2, (y0 + y1) / 2, 0.34, 0.022, 2 * r, rot=XROT if y0 == y1 else YROT, seg=8, bevel=0, line=0.01)


def hammer_sign(x, y, s=1.0):
    box("beam", x, y, 0, 0.11 * s, 0.11 * s, 1.0 * s)
    # Turned to face the camera, so the hammer reads at phone size.
    turn = Matrix.Translation((x, y, 1.15 * s)) @ Matrix.Rotation(math.pi / 4, 4, "Z")
    for m, w, d, h, off, tilt in (("pale", 0.95, 0.1, 0.72, (0, -0.1, 0), 0), ("beam", 0.09, 0.07, 0.5, (0.0, -0.19, -0.04), 0.6),
                                  ("iron", 0.36, 0.1, 0.17, (0.13, -0.2, 0.17), 0.6)):
        o = box(m, 0, 0, 0, w * s, d * s, h * s)
        o.matrix_world = turn @ Matrix.Translation([v * s for v in off]) @ Matrix.Rotation(tilt, 4, "Y")


def site():
    ground()
    stakes(1.05)
    hammer_sign(-0.1, 0.35, 1.25)
    for k in range(3):
        box("pale", 0.55 + 0.03 * k, -0.45, 0.085 * k, 0.32, 0.95, 0.075, rot=(0, 0, 0.12 * (k - 1)))
    for x, y, z in ((-0.62, -0.55, 0), (-0.3, -0.62, 0), (-0.46, -0.58, 0.17)):
        box("stone", x, y, z, 0.28, 0.24, 0.16)


def tower_site():
    ground()
    stones(1.5, 1.5, 0.2, rowh=0.2, brick=0.4)
    box("soil", 0, 0, 0.2, 1.2, 1.2, 0.02, line=0)
    stakes(1.1)
    hammer_sign(0, 0.05, 1.3)


# ---- places and people of the story ---------------------------------------------


def at(u, v):
    """Ground position `u` to the right of the picture and `v` toward the viewer."""
    k = math.sqrt(0.5)
    return (u + v) * k, (u - v) * k


def blob(m, u, v, z, ru, rv, rz, line=INK, turn=0.0):
    """A ball stretched along the picture: ru across, rv toward the viewer, rz up."""
    x, y = at(u, v)
    o = ball(m, 0, 0, 0, 1, line=line / max(ru, rv, rz))
    o.matrix_world = (Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Rotation(turn, 4, "Y")
                      @ Matrix.Diagonal((ru, rv, rz, 1)))
    return o


def facing(m, u, v, z, w, h, d=0.03, tilt=0.0, line=0):
    """A small plate that faces the viewer, for eyes and mouths."""
    x, y = at(u, v)
    o = box(m, 0, 0, 0, w, d, h, line=line, bevel=0.01)
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y")
    return o


def horn(m, u, v, z, r, h, tilt):
    x, y = at(u, v)
    o = cyl(m, 0, 0, 0, r, h, 0.01, seg=12, bevel=0)
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y") @ Matrix.Translation((0, 0, h / 2))
    return o


def scarecrow(x, y, straw=True):
    cyl("beam", x, y, 0, 0.045, 1.2, seg=8)
    box("beam", x, y, 0.72, 0.9, 0.06, 0.07)
    box("red", x, y, 0.42, 0.42, 0.2, 0.42)
    ball("sack", x, y, 1.05, 0.19)
    cyl("beam", x, y, 1.16, 0.3, 0.04, seg=18)
    cyl("beam", x, y, 1.18, 0.17, 0.2, 0.12, seg=18)
    for s in (-1, 1):
        ball("black", x + 0.13, y - 0.1 + s * 0.045, 1.08, 0.026, line=0)
        if straw:
            for j in (-1, 0, 1):
                cyl("wheat", x + s * 0.47, y + j * 0.03, 0.75, 0.018, 0.2, 0.004, rot=(j * 0.4, s * 1.4, 0), seg=6, bevel=0, line=0.006)


def patch(fenced=False):
    ground(1.5)
    crop_rows(-1.0, 1.0, -1.1, 0.35, ["leaf", "tomato", "pumpkin", "leaf"])
    scarecrow(-0.15, 0.75, fenced)
    sack(0.85, 0.75)
    if fenced:
        for a, b in (((-1.3, -1.3), (1.3, -1.3)), ((1.3, -1.3), (1.3, 1.3)), ((-1.3, 1.3), (1.3, 1.3)), ((-1.3, -1.3), (-1.3, 1.3))):
            fence(*a, *b, 7)
    else:
        for x, y, a in ((-1.2, -1.25, 0.3), (1.2, -0.6, 1.1), (-1.15, 0.9, -0.4)):
            box("white", x, y, 0, 0.5, 0.05, 0.05, rot=(0, 0, a))


def dragon_stone():
    """The stone under the hut, with a dragon's head and a flame carved in it."""
    ground(1.15)
    turn = Matrix.Rotation(math.pi / 4, 4, "Z")
    slab = prism("stone", [(-0.8, 0), (0.82, 0), (0.88, 1.2), (0.55, 1.75), (-0.1, 1.88), (-0.7, 1.6), (-0.86, 0.9)], 0.34, (0, 0, 0), bevel=0.06)
    slab.matrix_world = turn @ slab.matrix_world
    f = 0.04
    blob("wheat", 0.12, f, 1.1, 0.36, 0.05, 0.28)
    blob("wheat", -0.24, f, 1.0, 0.32, 0.05, 0.16)
    for tilt, u, z, h in ((0.75, 0.2, 1.24, 0.42), (0.35, 0.02, 1.3, 0.36)):
        horn("wheat", u, f, z, 0.07, h, tilt)
    for i in range(3):
        horn("wheat", 0.38 - i * 0.03, f, 1.06 - i * 0.16, 0.07, 0.24, 1.2 + i * 0.25)
    blob("dark", 0.0, 0.09, 1.16, 0.06, 0.03, 0.07, 0)
    blob("dark", -0.46, 0.09, 1.05, 0.03, 0.03, 0.03, 0)
    facing("dark", -0.28, 0.09, 0.9, 0.36, 0.03, tilt=0.12)
    for u, h in ((-0.2, 0.2), (0.0, 0.32), (0.2, 0.2)):
        horn("orange", u, f, 0.36, 0.1, h, 0)
    for x, y, r in ((-0.9, -0.6, 0.18), (0.75, -0.85, 0.14), (0.4, -1.0, 0.1), (-0.5, -0.9, 0.12)):
        ball("soil", x, y, 0.05, r, 0.7)


def dragon_lantern():
    ground(0.95)
    cyl("iron", 0, 0, 0, 0.42, 0.1, seg=8)
    cyl("glass", 0, 0, 0.1, 0.3, 0.62, seg=20, line=0)
    for i in range(6):
        a = i / 6 * math.tau
        cyl("iron", 0.35 * math.cos(a), 0.35 * math.sin(a), 0.1, 0.035, 0.64, seg=8)
    cyl("iron", 0, 0, 0.72, 0.44, 0.09, seg=8)
    blob("red", 0, 0, 1.0, 0.42, 0.4, 0.3)
    blob("red", -0.36, 0.22, 0.94, 0.32, 0.26, 0.17)
    blob("white", -0.3, 0.3, 0.83, 0.24, 0.2, 0.06)
    for u in (-0.55, -0.42):
        blob("black", u, 0.42, 1.0, 0.03, 0.03, 0.03, 0)
    blob("glass", -0.12, 0.37, 1.1, 0.09, 0.06, 0.09)
    blob("black", -0.13, 0.43, 1.1, 0.03, 0.03, 0.06, 0)
    horn("gold", 0.12, 0.2, 1.2, 0.08, 0.4, 0.6)
    horn("gold", 0.02, -0.15, 1.24, 0.08, 0.38, 0.4)
    for i in range(3):
        horn("orange", 0.32 + i * 0.04, 0.12, 1.12 - i * 0.14, 0.07, 0.2, 1.0 + i * 0.3)


def scale_plate():
    """One of Emberwing's scales, as big as a table and still warm."""
    ground(1.35, m="grass")
    pts = [(-0.95, 0.35), (-0.8, 0.8), (-0.3, 1.1), (0, 1.16), (0.3, 1.1), (0.8, 0.8), (0.95, 0.35), (0.7, -0.35), (0, -1.12), (-0.7, -0.35)]
    base = Matrix.Rotation(math.pi / 4, 4, "Z") @ Matrix.Translation((0, 0, 0.16)) @ Matrix.Rotation(-1.32, 4, "X")
    for m, k, off in (("ember", 1.0, 0.0), ("emberpale", 0.74, -0.05), ("ember", 0.5, -0.09), ("emberpale", 0.26, -0.13)):
        o = prism(m, [(x * k, z * k + (1 - k) * 0.35) for x, z in pts], 0.1, (0, 0, 0), bevel=0.03)
        o.matrix_world = base @ Matrix.Translation((0, off, 0))
    for u, v, r in ((-1.0, 0.45, 0.1), (1.05, 0.35, 0.08), (0.75, 0.85, 0.07)):
        blob("stone", u, v, 0.05, r, r, r * 0.7)


def cat_head(u, v, z, r, asleep):
    blob("fur", u, v, z, r * 1.1, r, r * 0.95)
    for s in (-1, 1):
        horn("fur", u + s * r * 0.62, v, z + r * 0.55, r * 0.38, r * 0.75, s * 0.25)
        horn("pink", u + s * r * 0.62, v + r * 0.2, z + r * 0.58, r * 0.2, r * 0.45, s * 0.25)
        if asleep:
            facing("black", u + s * r * 0.45, v + r * 0.93, z + r * 0.2, r * 0.36, r * 0.09, tilt=s * 0.25)
        else:
            blob("black", u + s * r * 0.42, v + r * 0.86, z + r * 0.22, r * 0.15, r * 0.12, r * 0.21, 0)
            blob("white", u + s * r * 0.42 - r * 0.04, v + r * 0.98, z + r * 0.33, r * 0.05, r * 0.03, r * 0.06, 0)
        blob("furpale", u + s * r * 0.2, v + r * 0.85, z - r * 0.16, r * 0.27, r * 0.24, r * 0.2, 0)
    blob("pink", u, v + r * 1.08, z + r * 0.05, r * 0.1, r * 0.08, r * 0.08, 0)
    for k in (-0.3, 0, 0.3):
        facing("orange", u + k * r, v + r * 0.62, z + r * 0.78, r * 0.1, r * 0.3, tilt=k * 0.4)


def kitten_scale():
    scale_plate()
    blob("fur", 0.12, 0.05, 0.52, 0.56, 0.4, 0.3)
    for u in (0.05, 0.28, 0.48):
        blob("orange", u, 0.1, 0.62, 0.05, 0.34, 0.215, 0)
    for i in range(7):
        a = 0.2 + i * 0.32
        blob("fur" if i < 6 else "furpale", 0.12 + 0.6 * math.cos(a), 0.05 + 0.46 * math.sin(a), 0.42, 0.11, 0.11, 0.1)
    cat_head(-0.42, 0.3, 0.6, 0.27, True)


def kitten():
    blob("fur", 0, 0, 0.36, 0.3, 0.26, 0.36)
    blob("furpale", 0, 0.16, 0.36, 0.18, 0.14, 0.26, 0)
    for s in (-1, 1):
        blob("furpale", s * 0.14, 0.26, 0.07, 0.1, 0.13, 0.07)
    for i in range(10):
        a = -1.4 + i * 0.29
        blob("fur" if i < 8 else "furpale", 0.34 + 0.2 * math.cos(a), -0.05, 0.3 + 0.24 * math.sin(a), 0.07, 0.07, 0.075)
    cat_head(0, 0.1, 0.86, 0.32, False)


def drum():
    cyl("red", 0, 0, 0, 0.5, 0.5, seg=28)
    for z in (0.0, 0.42):
        cyl("gold", 0, 0, z, 0.54, 0.1, seg=28)
    cyl("furpale", 0, 0, 0.5, 0.48, 0.05, seg=28, line=0.008)
    for i in range(12):
        a = i / 12 * math.tau
        box("rope", 0.51 * math.cos(a), 0.51 * math.sin(a), 0.08, 0.03, 0.05, 0.36, rot=(0.25 if i % 2 else -0.25, 0, a), line=0.006)


def ogre_face(u, v, z, r, asleep):
    blob("ogre", u, v, z, r * 1.08, r, r)
    for s in (-1, 1):
        blob("ogre", u + s * r * 1.08, v, z + r * 0.05, r * 0.3, r * 0.14, r * 0.26)
        blob("pink", u + s * r * 1.1, v + r * 0.12, z + r * 0.05, r * 0.16, r * 0.06, r * 0.15, 0)
        if asleep:
            facing("black", u + s * r * 0.42, v + r * 0.93, z + r * 0.18, r * 0.4, r * 0.09, tilt=-s * 0.2)
        else:
            blob("white", u + s * r * 0.36, v + r * 0.82, z + r * 0.24, r * 0.2, r * 0.13, r * 0.23, 0.008)
            blob("black", u + s * r * 0.33, v + r * 0.94, z + r * 0.23, r * 0.085, r * 0.06, r * 0.11, 0)
        facing("dark", u + s * r * 0.42, v + r * 0.84, z + r * 0.56, r * 0.48, r * 0.13, tilt=s * 0.15)
        horn("furpale", u + s * r * 0.24, v + r * 0.92, z - r * 0.48, r * 0.07, r * 0.2, 0)
    blob("ogrepale", u, v + r * 0.98, z - r * 0.02, r * 0.27, r * 0.24, r * 0.2)
    facing("black", u, v + r * 0.93, z - r * 0.46, r * 0.8, r * 0.09)


def nightcap(u, v, z, r):
    blob("gold", u, v, z, r * 0.95, r * 0.9, r * 0.2)
    blob("teal", u + r * 0.1, v, z + r * 0.3, r * 0.75, r * 0.7, r * 0.45)
    blob("teal", u + r * 0.65, v, z + r * 0.45, r * 0.5, r * 0.36, r * 0.28, turn=0.5)
    blob("gold", u + r * 1.12, v, z + r * 0.12, r * 0.2, r * 0.2, r * 0.2)


def bumble_asleep():
    """The ogre across the road, flat out under a patched blanket."""
    blob("grass", 0, 0, 0.0, 2.05, 0.95, 0.07)
    blob("ogre", 0.1, 0, 0.62, 0.92, 0.68, 0.62)
    blob("purple", 0.38, 0.03, 0.62, 0.86, 0.72, 0.64)
    for u, z, m in ((0.15, 0.85, "gold"), (0.62, 0.6, "teal"), (0.3, 0.45, "red")):
        facing(m, u, 0.76 if z > 0.7 else 0.78, z, 0.24, 0.22, 0.12, 0.2, 0.008)
    for v in (-0.3, 0.35):
        blob("ogre", 1.35, v, 0.32, 0.3, 0.24, 0.34)
        for k in range(3):
            blob("ogrepale", 1.44, v + 0.12, 0.62 - k * 0.12, 0.08, 0.08, 0.07)
    blob("sack", -1.18, -0.1, 0.24, 0.6, 0.55, 0.24)
    ogre_face(-1.0, 0.15, 0.72, 0.5, True)
    nightcap(-1.0, 0.02, 1.13, 0.48)
    blob("ogre", -0.38, 0.62, 0.52, 0.42, 0.2, 0.19, turn=-0.3)
    blob("ogrepale", -0.02, 0.72, 0.66, 0.19, 0.17, 0.16)


def bumble_awake():
    """The same ogre sitting beside the road with an empty bowl and a full belly."""
    blob("grass", 0, 0, 0.0, 1.35, 1.0, 0.07)
    blob("ogre", 0, 0, 0.72, 0.8, 0.66, 0.74)
    blob("dark", 0, 0, 0.32, 0.78, 0.66, 0.36)
    blob("ogrepale", 0, 0.42, 0.78, 0.5, 0.3, 0.46, 0)
    for s in (-1, 1):
        blob("ogre", s * 0.58, 0.6, 0.24, 0.27, 0.46, 0.24)
        blob("ogrepale", s * 0.62, 1.0, 0.3, 0.2, 0.12, 0.26)
    blob("ogre", -0.7, 0.42, 0.88, 0.2, 0.3, 0.36, turn=0.45)
    blob("ogre", 0.82, 0.12, 1.22, 0.2, 0.2, 0.48, turn=0.55)
    blob("ogrepale", 1.12, 0.12, 1.7, 0.2, 0.16, 0.22)
    blob("beam", -0.5, 0.82, 0.62, 0.34, 0.3, 0.2)
    blob("furpale", -0.5, 0.84, 0.74, 0.28, 0.24, 0.1, 0)
    ogre_face(0, 0.15, 1.72, 0.52, False)
    nightcap(0, 0.02, 2.15, 0.5)


# ---- the side quests: Old Quill and what the games are played with ----------------


VIEW = Vector((1, -1, 0.92)).normalized()


def flat(m, pts, d=0.1, off=0.0, bevel=0.03, line=INK):
    """An outline in the plane of the picture, `d` thick, with its back `off` toward the viewer."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, off)) for x, y in pts]
    hi = [bm.verts.new((x, y, off + d)) for x, y in pts]
    bm.faces.new(hi)
    bm.faces.new(lo[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    o = add(bm, m, bevel=bevel, line=line)
    o.matrix_world = VIEW.to_track_quat("Z", "Y").to_matrix().to_4x4()
    return o


def gem(m, pts, table=0.58):
    """A cut jewel seen from above: sloping facets round a flat top."""
    bm = bmesh.new()
    n = len(pts)
    rings = [[bm.verts.new((x * k, y * k, z)) for x, y in pts] for k, z in ((0.9, -0.1), (1.0, 0.0), (table, 0.3))]
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[2])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    o = add(bm, m, bevel=0.012, line=0.05)
    o.matrix_world = VIEW.to_track_quat("Z", "Y").to_matrix().to_4x4()
    shine = flat("white", [(-0.3, 0.2), (-0.16, 0.34), (-0.1, 0.28), (-0.24, 0.14)], 0.01, 0.3, 0, 0)
    return o, shine


def ngon(n, r=1.0, turn=0.0, sx=1.0, sy=1.0):
    return [(r * sx * math.cos(turn + i / n * math.tau), r * sy * math.sin(turn + i / n * math.tau)) for i in range(n)]


GEMS = {
    "ruby": ("ruby", ngon(6, 1.0, 0)),
    "topaz": ("topaz", [(0, 1.08), (0.8, 0), (0, -1.08), (-0.8, 0)]),
    "emerald": ("emerald", [(-0.45, 1), (0.45, 1), (0.8, 0.65), (0.8, -0.65), (0.45, -1), (-0.45, -1), (-0.8, -0.65), (-0.8, 0.65)]),
    "sapphire": ("sapphire", [(0, 1.15), (0.42, 0.45), (0.78, -0.2), (0.68, -0.68), (0.3, -0.95), (-0.3, -0.95), (-0.68, -0.68), (-0.78, -0.2), (-0.42, 0.45)]),
    "amethyst": ("amethyst", [(-0.98, 0.72), (0.98, 0.72), (0.86, 0.2), (0, -1.0), (-0.86, 0.2)]),
    "pearl": ("pearl", ngon(16, 0.92)),
}


def quill():
    """Old Quill, the Quest Master: a hooded storyteller on a log by a small fire, with a huge book."""
    blob("grass", 0.1, 0.1, 0, 1.5, 0.95, 0.06)
    x, y = at(-0.35, -0.1)
    cyl("log", x, y, 0.2, 0.2, 1.3, rot=(math.pi / 2, 0, 3 * math.pi / 4), seg=14)
    blob("purple", -0.35, 0, 0.55, 0.56, 0.48, 0.55)
    blob("purple", -0.35, 0.3, 0.26, 0.62, 0.42, 0.26)
    for u in (-0.6, -0.12):
        blob("dark", u, 0.68, 0.1, 0.13, 0.2, 0.1)
    # Hood, with the point falling back.
    blob("purple", -0.35, -0.06, 1.3, 0.44, 0.42, 0.46)
    horn("purple", -0.28, -0.12, 1.55, 0.3, 0.6, 0.6)
    blob("gold", -0.35, 0.2, 1.24, 0.37, 0.2, 0.39)
    blob("skin", -0.35, 0.3, 1.24, 0.31, 0.2, 0.33, 0)
    for s in (-1, 1):
        blob("gold", -0.35 + s * 0.13, 0.49, 1.29, 0.115, 0.03, 0.115, 0)
        blob("white", -0.35 + s * 0.13, 0.515, 1.29, 0.088, 0.03, 0.088, 0)
        blob("black", -0.35 + s * 0.12, 0.54, 1.29, 0.036, 0.03, 0.05, 0)
        facing("smoke", -0.35 + s * 0.14, 0.5, 1.45, 0.17, 0.045, 0.05, tilt=s * 0.25)
    blob("pink", -0.35, 0.53, 1.18, 0.06, 0.06, 0.05, 0)
    for s in (-1, 1):
        facing("dark", -0.35 + s * 0.055, 0.5, 1.085, 0.12, 0.03, tilt=s * 0.4)
    # A long feather in the hood.
    blob("white", -0.8, -0.05, 1.72, 0.07, 0.03, 0.3, turn=-0.45)
    # The book, open on the lap.
    for s in (-1, 1):
        o = box("red", 0, 0, 0, 0.46, 0.56, 0.05)
        p = box("furpale", 0, 0, 0, 0.42, 0.5, 0.08)
        x, y = at(-0.35 + s * 0.23, 0.55)
        for part, up in ((o, 0.0), (p, 0.06)):
            part.matrix_world = (Matrix.Translation((x, y, 0.62 + up)) @ Matrix.Rotation(math.pi / 4, 4, "Z")
                                 @ Matrix.Rotation(-0.55, 4, "X") @ Matrix.Rotation(-s * 0.16, 4, "Y"))
        for k in range(3):
            q = box("dark", 0, 0, 0, 0.28, 0.02, 0.01, line=0, bevel=0)
            q.matrix_world = part.matrix_world @ Matrix.Translation((0, 0.12 - k * 0.11, 0.045))
        blob("purple", -0.35 + s * 0.5, 0.38, 0.72, 0.15, 0.27, 0.16)
        blob("skin", -0.35 + s * 0.47, 0.62, 0.68, 0.09, 0.09, 0.08)
    # The fire.
    for i in range(7):
        a = i / 7 * math.tau
        blob("stone", 0.85 + 0.33 * math.cos(a), 0.45 + 0.33 * math.sin(a), 0.07, 0.11, 0.1, 0.09)
    for t in (-0.9, 0.9):
        horn("log", 0.85 - math.copysign(0.2, t), 0.45, 0.1, 0.06, 0.45, t)
    horn("ember", 0.85, 0.42, 0.1, 0.2, 0.62, 0.06)
    horn("fire", 0.8, 0.5, 0.1, 0.14, 0.44, -0.08)
    horn("glass", 0.88, 0.56, 0.1, 0.08, 0.28, 0.05)


def die():
    """A twenty-sided die, face on, with room for the number."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    top = max(bm.faces, key=lambda f: f.calc_center_median().z).normal.copy()
    q = top.rotation_difference(Vector((0, 0, 1)))
    bmesh.ops.rotate(bm, matrix=q.to_matrix(), verts=bm.verts)
    v = max((v.co for v in bm.verts), key=lambda c: (round(c.z, 3), c.y))
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2 - math.atan2(v.y, v.x), 3, "Z"), verts=bm.verts)
    o = add(bm, "amethyst", bevel=0.03, line=0.03)
    o.matrix_world = VIEW.to_track_quat("Z", "Y").to_matrix().to_4x4()


def rune_gate(shut=True):
    """An old stone doorway in the woods. Shut, bars of rune light close it."""
    turn = Matrix.Rotation(math.pi / 4, 4, "Z")
    blob("grass", 0, 0, 0, 1.75, 0.8, 0.06)
    parts = []
    for s in (-1, 1):
        for k in range(5):
            parts.append(box("stone" if (k + s) % 2 else "stonedark", s * 0.98, 0, k * 0.4, 0.48 + 0.05 * (k % 2), 0.5, 0.39, bevel=0.05))
        parts.append(box("stonedark", s * 0.98, 0, 0, 0.66, 0.66, 0.16, bevel=0.04))
    for i in range(7):
        a = math.pi * (i + 0.5) / 7
        parts.append(box("stone" if i % 2 else "stonedark", 0.98 * math.cos(a), 0, 2.0 + 0.98 * math.sin(a) - 0.2, 0.46, 0.5, 0.42, rot=(0, math.pi / 2 - a, 0), bevel=0.05))
    for o in parts:
        o.matrix_world = turn @ o.matrix_basis
    for s in (-1, 1):
        for z in (0.55, 1.0, 1.45):
            facing("rune" if shut else "stonedark", s * 0.98, 0.27, z, 0.05, 0.2, 0.02, tilt=s * 0.4)
            facing("rune" if shut else "stonedark", s * 0.98 + 0.05, 0.27, z + 0.04, 0.05, 0.14, 0.02, tilt=-s * 0.7)
    if shut:
        for u in (-0.52, -0.18, 0.18, 0.52):
            facing("rune", u, 0.1, 1.25 + (0.12 if abs(u) < 0.3 else 0), 0.07, 2.4 + (0.3 if abs(u) < 0.3 else 0), 0.05, line=0.012)
        for z in (0.7, 1.6):
            facing("rune", 0, 0.14, z, 1.5, 0.07, 0.05, line=0.012)
    for u, v, r in ((-1.45, 0.3, 0.16), (1.4, 0.35, 0.13)):
        blob("stone", u, v, 0.06, r, r, r * 0.7)
    blob("leaf", -1.0, 0.1, 2.35, 0.34, 0.3, 0.14)


def straw_man():
    ground(0.8, m="soil")
    scarecrow(0, 0, True)
    blob("wheat", 0.0, 0.35, 0.12, 0.42, 0.24, 0.14)


def carrot():
    blob("soil", 0, 0, 0, 0.42, 0.34, 0.12)
    blob("orange", 0, 0, 0.32, 0.24, 0.22, 0.36)
    for z in (0.3, 0.48):
        facing("ember", -0.08, 0.215, z, 0.13, 0.025)
    for t in (-0.55, -0.2, 0.2, 0.55):
        horn("leaf", 0, 0, 0.62, 0.075, 0.5, t)


def mound():
    """A hole in the vegetable bed. Whatever pops up is drawn over it."""
    blob("soil", 0, 0, 0, 0.62, 0.5, 0.16)
    blob("black", 0, 0.04, 0.1, 0.42, 0.3, 0.075, 0)


def rock(w, h, m="stone"):
    """A boulder that fills w by h squares of the sliding puzzle."""
    def edge(k):
        pts = []
        for i in range(28):
            a = i / 28 * math.tau
            c, s = math.cos(a), math.sin(a)
            rad = 1 / ((abs(c) ** 5 + abs(s) ** 5) ** 0.2)
            wob = 1 - 0.035 * rng.random()
            pts.append(((w / 2 - 0.05 - k) * rad * c * wob, (h / 2 - 0.05 - k) * rad * s * wob))
        return pts
    flat(m, edge(0), 0.14, 0, 0.05, 0.03)
    flat(m, edge(0.1), 0.1, 0.12, 0.05, 0)


def cracked(w, h):
    rock(w, h, "stone" if w > h else "stonedark")
    for _ in range(3):
        x, y, a = rng.uniform(-w / 2 + 0.35, w / 2 - 0.35), rng.uniform(-h / 2 + 0.35, h / 2 - 0.35), rng.uniform(0, 3)
        c, s = math.cos(a) * 0.14, math.sin(a) * 0.14
        flat("iron", [(x - c, y - s), (x + 0.02, y + 0.02), (x + c, y + s), (x + 0.05, y - 0.02)], 0.01, 0.225, 0, 0)


def dragon_block():
    """The carved stone of map 4, seen from above as it lies in the ground."""
    rock(1, 2, "plaster")
    z = 0.225
    head = [(-0.36, -0.02), (-0.3, 0.12), (-0.14, 0.2), (-0.04, 0.36), (0.06, 0.4), (0.3, 0.68), (0.24, 0.4), (0.38, 0.46), (0.28, 0.24),
            (0.38, 0.12), (0.27, 0.04), (0.34, -0.1), (0.2, -0.14), (0.18, -0.3), (-0.02, -0.28), (-0.06, -0.14), (-0.28, -0.22), (-0.3, -0.12), (-0.1, -0.03)]
    flat("orange", head, 0.03, z, 0.01, 0.014)
    flat("black", [(x + 0.02, y + 0.2) for x, y in ngon(10, 0.05)], 0.01, z + 0.04, 0, 0)
    flat("black", [(x - 0.26, y + 0.06) for x, y in ngon(8, 0.022)], 0.01, z + 0.04, 0, 0)
    for x, k in ((-0.18, 0.7), (0, 1), (0.18, 0.7)):
        flat("ember", [(x - 0.08, -0.72), (x + 0.08, -0.72), (x + 0.07, -0.6), (x, -0.72 + 0.34 * k), (x - 0.07, -0.6)], 0.03, z, 0.01, 0.01)



ALL = {
    "quill": quill, "die": die, "gate": rune_gate, "gate-open": lambda: rune_gate(False), "straw-man": straw_man,
    "carrot": carrot, "mound": mound, "dragon-block": dragon_block,
    **{f"rock-{w}x{h}": (lambda w=w, h=h: cracked(w, h)) for w, h in ((2, 1), (3, 1), (1, 2), (1, 3))},
    **{name: (lambda m=m, pts=pts: gem(m, pts)) for name, (m, pts) in GEMS.items()},
    "patch": patch, "patch-fenced": lambda: patch(True), "dragon-stone": dragon_stone, "dragon-lantern": dragon_lantern,
    "scale": scale_plate, "kitten-scale": kitten_scale, "kitten": kitten, "drum": drum,
    "bumble": bumble_asleep, "bumble-awake": bumble_awake,
    "hut": hut1, "hut-2": hut2, "hut-3": hut3,
    "farm": farm1, "farm-2": farm2, "farm-3": farm3,
    "shed": shed1, "shed-2": shed2, "shed-3": shed3,
    "workshop": workshop1, "workshop-2": workshop2, "workshop-3": workshop3,
    "mill": mill1, "mill-2": mill2, "mill-3": mill3,
    "tower": tower1,
    "tower-stone": lambda: stone_tower("stone", "roofblue", "beam", cap="steel", band="iron", coat="roofblue", helmet=True),
    "tower-brick": lambda: stone_tower("brick", "stonedark", "beam", cap="steel", band="red", coat="red", helmet=True),
    "tower-cement": lambda: stone_tower("cement", "blue", "stonedark", True, cap="gold", band="blue", coat="blue", helmet=True),
    **{name + (f"-{n}" if n > 1 else ""): (lambda f=f, n=n: f(n)) for n in (1, 2, 3) for name, f in (
        ("bakery", bakery), ("cottage", cottages), ("mason", mason), ("stable", stable),
        ("fountain", fountain), ("archery", archery), ("inn", inn))},
    "hall": hall, "site": site, "tower-site": tower_site,
}


SMALL = ("kitten", "drum", "carrot", "mound", "die", "dragon-block")


def stage():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.cycles.transparent_max_bounces = 24
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == "METAL"
        sc.cycles.device = "GPU"
    except (KeyError, TypeError):
        pass
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.world = bpy.data.worlds.new("sky")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.75, 0.85, 1.0, 1), 0.75
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 3.1, 0.12, (1.0, 0.93, 0.8)
    sun.rotation_euler = Vector((0.15, -0.75, 1.0)).to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(sun)
    return sc


def frame_up(sc, size):
    """Points the camera at everything in the scene. Tight, so the app can stand it on the ground by its bottom edge."""
    view = Vector((1, -1, 0.92)).normalized()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.rotation_euler = view.to_track_quat("Z", "Y").to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    bpy.context.view_layer.update()
    inv = cam.rotation_euler.to_matrix().transposed()
    pts = [inv @ (o.matrix_world @ v.co) for o in sc.objects if o.type == "MESH" and not o.hide_render for v in o.data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    w, h = hi.x - lo.x + 0.06, hi.y - lo.y + 0.06
    big = max(w, h)
    sc.render.resolution_x, sc.render.resolution_y = round(size * w / big), round(size * h / big)
    cam.data.ortho_scale = big
    mid = (lo + hi) / 2
    cam.location = cam.rotation_euler.to_matrix() @ Vector((mid.x, mid.y, hi.z + 5))


def snap(sc, path):
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.compression = 95
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def shoot(sc, name):
    frame_up(sc, 640 if name.startswith(("hut", "hall")) else 160 if name in GEMS else 256 if name in SMALL or name.startswith("rock") else 512)
    snap(sc, OUT / f"{name}.png")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    unknown = [n for n in args if n not in ALL]
    if unknown:
        sys.exit(f"No such building: {', '.join(unknown)}. Pick from {', '.join(ALL)}.")
    for name in args or ALL:
        rng.seed(name)
        scene = stage()
        ALL[name]()
        shoot(scene, name)


if __name__ == "__main__":
    main()
