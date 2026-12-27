"""Draws the dragon stone of map 4: a boulder with the keeper's sword in it, in the look of the camp's buildings.

  pip install bpy pillow
  python3 scripts/build-dragon-stone.py <work folder> [size]
  cp <work folder>/*.webp assets/game/story/

Renders four PNGs with one camera, so the app can lay them over each other, and saves them as WebP:
  stone-asleep   the boulder, its carving dull
  stone-awake    the same with the dragon and the name alight
  sword          the sword alone, cut to its own size
  sword-glow     the sword alight
  dragon-stone   the stone alight with the sword in it, for the story card
It prints SWORD for src/game/scenes.ts: where the sword's picture lies in the stone's, and how far down the slit is.
The kit of parts, the light and the ink line are those of build-art.py. The letters are Cinzel Black (Open Font License).
"""
import json
import math
import os
import sys

import bpy  # noqa: F401  (has to come first: build-art.py needs it loaded)

HERE = os.path.dirname(os.path.abspath(__file__))
DEST = sys.argv[1] if len(sys.argv) > 1 else "."
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 1100
ART = os.path.join(HERE, "build-art.py")
_argv, sys.argv = sys.argv, ["build-art.py"]
exec(compile(open(ART).read().split('if __name__ == "__main__":')[0].replace("__file__", repr(ART)), ART, "exec"))
sys.argv = _argv

C.update(rock="#8B98AE", rockdark="#66728A", rockpale="#B4C0D0", step="#C9C3B4", stepdark="#A9A396", carve="#4A5468", lit="#FFC42A", litred="#FF6A1F",
         grip="#2B5FA8", blade="#E6EEF6", bladeedge="#B3C2D2", hot="#FFF6CF")
LIT = ("lit", "litred")
TURN = Matrix.Rotation(math.pi / 4, 4, "Z")


def glow(name, strength):
    m = mat(name)
    b = m.node_tree.nodes["Principled BSDF"]
    for link in list(b.inputs["Base Color"].links):
        m.node_tree.links.remove(link)
    col = rgb(C[name])
    b.inputs["Base Color"].default_value = col
    b.inputs["Emission Color"].default_value = col
    b.inputs["Emission Strength"].default_value = strength
    return m


def place(o, u, v, z, tilt=0.0, lean=0.0):
    """Stands a part made in x (across), y (away), z (up) in the picture: u across, v toward the viewer."""
    x, y = at(u, v)
    o.matrix_world = Matrix.Translation((x, y, z)) @ TURN @ Matrix.Rotation(tilt, 4, "Y") @ Matrix.Rotation(lean, 4, "X")
    return o


def plate(m, pts, depth, u, v, z, bevel=0.012, line=INK, tilt=0.0, lean=0.0):
    """An outline in the plane of the picture, `depth` thick, its front at `v`."""
    bm = bmesh.new()
    a = [bm.verts.new((px, 0, pz)) for px, pz in pts]
    b = [bm.verts.new((px, depth, pz)) for px, pz in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return place(add(bm, m, bevel=bevel, line=line), u, v, z, tilt, lean)


def boulder(m, pts, u=0.0, v=0.0, z=0.0, bevel=0.035, line=INK):
    """A rock with flat faces: the hull round a handful of points."""
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    hull = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in hull["geom_interior"] + hull["geom_unused"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
    bmesh.ops.dissolve_limit(bm, angle_limit=0.06, verts=bm.verts, edges=bm.edges)
    return place(add(bm, m, bevel=bevel, line=line), u, v, z)


def lump(w, d, h, n=9, seed=0, top=0.62, y0=0.0):
    """Points for a boulder w across, d deep and h high: a wide foot, a smaller crown."""
    r = random.Random(seed)
    pts = []
    for ring, (k, zz) in enumerate(((1.0, 0.0), (1.06, 0.34), (0.9, 0.72), (top, 1.0))):
        for i in range(n):
            a = (i + 0.5 * ring + r.uniform(-0.18, 0.18)) / n * math.tau
            rad = k * r.uniform(0.86, 1.0)
            pts.append((math.cos(a) * w / 2 * rad, y0 + d / 2 + math.sin(a) * d / 2 * rad, zz * h * r.uniform(0.94, 1.0) if ring else 0))
    return pts


def letters(text, m, u, v, z, height, depth=0.03, spacing=1.0):
    font = bpy.data.fonts.load(os.path.join(HERE, "dragon-stone", "cinzel-900.ttf"))
    cu = bpy.data.curves.new("text", "FONT")
    cu.body, cu.font, cu.align_x, cu.size, cu.extrude, cu.space_character = text, font, "CENTER", height / 0.7, depth / 2, spacing
    tmp = bpy.data.objects.new("text", cu)
    bpy.context.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    o = bpy.data.objects.new("letters", me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat(m))
    x, y = at(u, v)
    o.matrix_world = Matrix.Translation((x, y, z)) @ TURN @ Matrix.Rotation(math.pi / 2, 4, "X")
    return o


# A dragon's head from the side, looking left, jaws open: x across, z up, about one unit long.
HEAD = [(-0.52, 0.0), (-0.44, 0.1), (-0.14, 0.2), (0.0, 0.27), (0.08, 0.25), (0.56, 0.62), (0.24, 0.18), (0.32, 0.14), (0.62, 0.3), (0.36, 0.03),
        (0.42, -0.06), (0.54, -0.42), (0.18, -0.44), (0.1, -0.22), (0.0, -0.15), (-0.4, -0.22), (-0.46, -0.13), (-0.12, -0.06), (-0.47, -0.05)]
# One wing, spread to the right of the shield: three fingers and the skin between them.
WING = [(0.0, -0.06), (0.1, 0.16), (0.3, 0.36), (0.62, 0.48), (0.5, 0.3), (0.72, 0.26), (0.56, 0.12), (0.7, 0.0), (0.5, -0.04), (0.56, -0.2), (0.34, -0.14), (0.3, -0.28), (0.12, -0.16)]

# The boulder's front is flat and upright, `FRONT` toward the viewer, for the carving.
FRONT, FACE_W, FACE_LO, FACE_HI = 0.0, 1.5, 0.28, 1.62
TOP = 1.82
SLOT = (0.0, -0.46, TOP)  # where the sword goes in: u, v, z


def shard(m, w, d, h, u, v, lean, seed):
    """A standing splinter of rock with a slanted tip."""
    r = random.Random(seed)
    pts = [(sx * w / 2 * k, sy * d / 2 * k, z) for z, k in ((0, 1.0), (h * 0.55, 0.92)) for sx in (-1, 1) for sy in (-1, 1)]
    pts += [(r.uniform(-0.3, 0.3) * w, r.uniform(-0.2, 0.2) * d, h), (w * 0.3 * (1 if lean < 0 else -1), 0, h * 0.82)]
    o = boulder(m, pts, u, v, 0, 0.03)
    o.matrix_world = o.matrix_world @ Matrix.Rotation(lean, 4, "Y")
    return o


def stone(awake):
    gold, red = ("lit", "litred") if awake else ("carve", "carve")
    ground(1.5)
    # A dais of two worn steps.
    for r, z, h, m, turn in ((1.24, 0.0, 0.14, "stepdark", 0.2), (1.04, 0.14, 0.14, "step", 0.55)):
        o = cyl(m, 0, 0, z, r, h, seg=8, bevel=0.03)
        o.rotation_euler = (0, 0, turn)
    # A crown of standing splinters behind the boulder.
    shard("rockdark", 0.5, 0.42, 2.7, -0.5, -1.02, 0.1, 1)
    shard("rockdark", 0.46, 0.4, 2.3, 0.56, -1.0, -0.14, 2)
    shard("rockdark", 0.42, 0.38, 1.75, -1.12, -0.5, 0.26, 3)
    shard("rockdark", 0.4, 0.36, 1.5, 1.14, -0.46, -0.3, 4)
    # The boulder: a flat face for the carving, a level top for the sword, and a rough back.
    hw = FACE_W / 2
    body = [(-hw, 0, FACE_LO), (hw, 0, FACE_LO), (hw - 0.14, 0, FACE_HI), (-hw + 0.18, 0, FACE_HI),
            (-0.4, 0.2, TOP), (0.36, 0.18, TOP + 0.03), (0.42, 0.7, TOP), (-0.34, 0.74, TOP - 0.02),
            (-0.88, 0.06, 0.26), (0.88, 0.06, 0.26), (-0.94, 0.5, 0.26), (0.94, 0.5, 0.26), (-0.7, 0.98, 0.26), (0.72, 0.98, 0.26),
            (-0.96, 0.3, 0.9), (0.98, 0.34, 0.84), (-0.8, 0.84, 0.96), (0.82, 0.86, 0.9), (0, 1.04, 1.1), (-0.8, 0.46, 1.36), (0.66, 0.48, 1.56), (0.05, 0.92, 1.62)]
    boulder("rock", body, 0, 0.0, 0, 0.04)
    boulder("rockpale", lump(0.6, 0.46, 0.5, 7, 3), -1.0, 0.5, 0.0, 0.03)
    boulder("rockdark", lump(0.46, 0.4, 0.34, 7, 5), 1.06, 0.62, 0.0, 0.03)
    # The carving: a winged shield with the dragon's head, and the camp's name under it.
    f = FRONT + 0.012
    mid = 1.1
    plate(gold, ngon(32, 0.47), 0.035, 0, f + 0.01, mid, 0.008, 0)
    plate("rockdark", ngon(32, 0.39), 0.03, 0, f + 0.024, mid, 0.006, 0)
    plate(gold, [(x * 0.68 - 0.01, y * 0.68 - 0.03) for x, y in HEAD], 0.03, 0.0, f + 0.04, mid, 0.005, 0)
    plate("black", [(0.05 + x, 0.08 + y) for x, y in ngon(10, 0.034)], 0.01, 0, f + 0.05, mid, 0, 0)
    # Its fire, licking out of the ring.
    for x, z, k in ((-0.42, -0.12, 1.0), (-0.36, -0.2, 0.8), (-0.44, -0.02, 0.7)):
        plate(red, [(x + 0.06, z + 0.05 * k), (x - 0.16 * k, z), (x + 0.06, z - 0.05 * k)], 0.03, 0, f + 0.04, mid, 0.003, 0)
    # The name, on a slab that leans against the foot of the boulder.
    plate("stepdark", [(-0.92, 0), (0.92, 0), (0.86, 0.4), (-0.84, 0.42)], 0.16, 0, 0.52, 0.27, 0.03)
    letters("DRAGONHOLD", gold, 0, 0.52 + 0.014, 0.4, 0.15, spacing=1.04)
    # The slit the sword stands in, and the cracks its light runs down.
    su, sv, sz = SLOT
    place(box("lit" if awake else "black", 0, 0, 0, 0.36, 0.08, 0.012, line=0, bevel=0), su, sv, sz - 0.004)
    # Moss and grass, so it has lain here a long time.
    for u, v, z, r in ((-0.52, -0.3, TOP - 0.05, 0.17), (0.56, -0.62, TOP - 0.03, 0.15), (-0.86, -0.4, 0.98, 0.13), (0.9, -0.26, 0.86, 0.13), (0.62, 0.02, 1.58, 0.07)):
        blob("moss", u, v, z, r * 1.3, r, r * 0.5, INK)
    for u, v in ((-0.9, 0.94), (0.56, 1.0), (-0.2, 1.06), (1.34, 0.5), (-1.4, 0.36)):
        tuft(*at(u, v), s=1.2)


def sword(awake):
    su, sv, sz = SLOT
    steel, edge = ("hot", "lit") if awake else ("blade", "bladeedge")
    hilt = sz + 0.92  # how much blade shows above the stone
    tilt = -0.06
    parts = [
        plate(edge, [(-0.15, 0), (-0.14, -1.5), (0, -1.8), (0.14, -1.5), (0.15, 0)], 0.06, 0, 0, 0, 0.012),
        plate(steel, [(-0.06, 0), (-0.055, -1.42), (0, -1.58), (0.055, -1.42), (0.06, 0)], 0.02, 0, 0.014, 0, 0.006, 0),
        # The guard: two dragon wings swept up.
        plate("gold", [(-0.17, -0.03), (0.17, -0.03), (0.38, 0.02), (0.62, 0.2), (0.7, 0.44), (0.54, 0.26), (0.36, 0.18), (0.15, 0.17),
                       (-0.15, 0.17), (-0.36, 0.18), (-0.54, 0.26), (-0.7, 0.44), (-0.62, 0.2), (-0.38, 0.02)], 0.12, 0, 0.03, 0, 0.024),
        plate("ruby", ngon(6, 0.085, math.pi / 6), 0.03, 0, 0.045, 0.07, 0.01, 0.008),
        plate("grip", [(-0.075, 0.17), (0.075, 0.17), (0.065, 0.62), (-0.065, 0.62)], 0.11, 0, 0.025, 0, 0.024),
        plate("gold", ngon(8, 0.14, math.pi / 8), 0.13, 0, 0.035, 0.74, 0.024),
        plate("ruby", ngon(8, 0.06, math.pi / 8), 0.03, 0, 0.05, 0.74, 0.008, 0),
    ]
    for z in (0.26, 0.38, 0.5):
        parts.append(plate("gold", [(-0.085, z), (0.085, z), (0.085, z + 0.04), (-0.085, z + 0.04)], 0.12, 0, 0.03, 0, 0.006, 0))
    x, y = at(su, sv)
    move = Matrix.Translation((x, y, hilt)) @ TURN @ Matrix.Rotation(tilt, 4, "Y") @ TURN.inverted()
    for o in parts:
        o.matrix_world = move @ o.matrix_world
    return parts


def main():
    os.makedirs(DEST, exist_ok=True)
    info = {}
    for name in ("stone-asleep", "stone-awake", "sword", "sword-glow"):
        rng.seed("dragon-stone")
        sc = stage()
        glow("lit", 1.25), glow("litred", 1.3), glow("hot", 1.2)
        stone(name == "stone-awake")
        rock_parts = [o for o in sc.objects if o.type == "MESH"]
        blade = sword(name == "sword-glow")
        # One camera for all four: it frames the stone with the sword in it.
        frame_up(sc, SIZE)
        for o in (rock_parts if name.startswith("sword") else blade):
            o.hide_render = True
        snap(sc, os.path.join(DEST, name + ".png"))
        cam = sc.camera
        inv = cam.matrix_world.inverted()
        w, h, s = sc.render.resolution_x, sc.render.resolution_y, cam.data.ortho_scale
        x, y = at(SLOT[0], SLOT[1])
        p = inv @ Vector((x, y, SLOT[2]))
        info["slot"] = [round(0.5 + p.x / (s if w >= h else s * w / h), 4), round(0.5 - p.y / (s if h >= w else s * h / w), 4)]
    from PIL import Image
    pics = {n: Image.open(os.path.join(DEST, n + ".png")) for n in ("stone-asleep", "stone-awake", "sword", "sword-glow")}
    w, h = pics["sword"].size
    a, b = pics["sword"].getbbox(), pics["sword-glow"].getbbox()
    cut = (min(a[0], b[0]) - 4, 0, max(a[2], b[2]) + 4, max(a[3], b[3]) + 4)
    slit = info["slot"][1]
    card = pics["stone-awake"].copy()
    card.alpha_composite(pics["sword"].crop((0, 0, w, int(slit * h))))
    for name, pic in (("stone-asleep", pics["stone-asleep"]), ("stone-awake", pics["stone-awake"]), ("dragon-stone", card),
                      ("sword", pics["sword"].crop(cut)), ("sword-glow", pics["sword-glow"].crop(cut))):
        pic.save(os.path.join(DEST, name + ".webp"), quality=90, method=6)
    print("SWORD = " + json.dumps({"x": round(cut[0] / w, 4), "w": round((cut[2] - cut[0]) / w, 4), "h": round(cut[3] / h, 4), "slit": slit}))


main()
