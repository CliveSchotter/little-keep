"""The archers of the guard towers, modelled for scripts/build-art.py and moved by scripts/build-tower-anim.py.

Every tower level has its own: a hooded ranger, a knight, a masked rogue and an elf with a magic bow.
Points are (right, forward, up), seen from the archer, with their feet at zero and their head near 1.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

COLORS = dict(
    face="#F2BC8C", facedark="#B97A4E", elfface="#FBD9BC", hairbrown="#6A3A1E", hairblack="#2B2430", hairsilver="#EDF1FA",
    moss="#3F8F3A", mossdark="#28632E", leather="#8C5428", leatherdark="#4E2D1A", mail="#8794A6", plate="#D3DDE8",
    royal="#2C6FD6", royaldark="#1B459A", crimson="#CC2B32", crimsondark="#8A1826", night="#3A3346",
    ivory="#FFF6E2", azure="#2AA7E0", bowwood="#A65E22", bowpale="#F4DFA8", eyewhite="#FFFFFF",
    gilt="#FFC636", featherred="#F0442F", featherwhite="#FFF8EA",
)

KINDS = {
    "ranger": dict(skin="face", hair="hairbrown", coat="moss", dark="mossdark", trim="leather", cape="mossdark", hood="moss",
                   sleeve="ivory", glove="leather", metal="gilt", bow="bowwood", tip="gilt", feather="featherred", eye="#2D6B2A"),
    "knight": dict(skin="face", hair="hairbrown", coat="royal", dark="royaldark", trim="gilt", cape="royal", helm="plate",
                   sleeve="mail", glove="plate", metal="plate", bow="leatherdark", tip="plate", feather="featherwhite", eye="#1D3F86"),
    "rogue": dict(skin="facedark", hair="hairblack", coat="night", dark="crimsondark", trim="crimson", cape="crimson", hood="crimson",
                  mask="night", sleeve="night", glove="leatherdark", metal="plate", bow="hairblack", tip="crimson", feather="featherred", eye="#7A1420"),
    "elf": dict(skin="elfface", hair="hairsilver", coat="ivory", dark="azure", trim="gilt", cape="azure", ears=True, circlet=True,
                sleeve="azure", glove="gilt", metal="gilt", bow="bowpale", tip="gilt", feather="azure", eye="#1277B8", magic=True),
}

SCALE = 1.5
LINE = 0.0085


def mix(a, b, t):
    return a + (b - a) * t


def glow(kit):
    """The light of the magic bow."""
    if "glow" not in kit.MATS:
        m = bpy.data.materials.new("glow")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = kit.rgb("#5FE3FF")
        b.inputs["Emission Color"].default_value = kit.rgb("#5FE3FF")
        b.inputs["Emission Strength"].default_value = 1.5
        kit.MATS["glow"] = m


def iris(kit, name, color):
    if name not in kit.C:
        kit.C[name] = color


def draw(kit, at, z, kind="ranger", look=0.0, turn=None, pull=0.0, kick=0.0, reach=0.0, arrow=True, wave=0.0, gust=0.0,
         breath=0.0, scout=0.0, scale=SCALE):
    """An archer standing at `at`, height `z`.

    On watch, `look` turns the head from -1 to 1 and `scout` lifts a hand to the brow. With `turn` set they
    aim that way: 0 faces the viewer and a quarter turn the right of the picture. `pull` draws the string,
    `kick` throws the bow forward after a shot, and `reach` takes the right hand back to the quiver.
    `wave` is where the cape is in its ripple, 0 to 1, and `gust` lifts it.
    """
    kit.C.update(COLORS)
    glow(kit)
    k = KINDS[kind]
    iris(kit, f"eye-{kind}", k["eye"])
    aiming = turn is not None
    root = Matrix.Translation((at[0], at[1], z)) @ Matrix.Rotation(math.pi / 4 + (turn if aiming else 0.25), 4, "Z") @ Matrix.Scale(scale, 4)
    up = 0.008 * breath
    # Archers stand side on: the left shoulder points at the target.
    side = 0.95 if aiming else 0.3
    body = root @ Matrix.Rotation(side, 4, "Z")
    count = [0]

    def keep(o, frame, name=None):
        # The paint of a part follows its name, so the same part keeps its colour from frame to frame.
        count[0] += 1
        o.name = f"archer-{name or count[0]}"
        o.matrix_world = frame @ o.matrix_world
        return o

    def solid(bm, m, line=LINE, thick=0.0, frame=body, name=None, sub=0):
        o = kit.add(bm, m, bevel=0, line=0)
        for p in o.data.polygons:
            p.use_smooth = True
        if sub:
            mod = o.modifiers.new("round", "SUBSURF")
            mod.levels = mod.render_levels = sub
        if thick:
            mod = o.modifiers.new("thick", "SOLIDIFY")
            mod.thickness, mod.offset = thick, 0
        if line:
            mod = o.modifiers.new("ink", "SOLIDIFY")
            mod.thickness, mod.offset, mod.use_flip_normals = line, 1, True
            mod.material_offset, mod.use_rim = 1, False
        return keep(o, frame, name)

    def lump(m, p, r, frame=body, line=LINE, tilt=None, name=None):
        o = kit.ball(m, 0, 0, 0, 1, line=line / max(r))
        o.matrix_world = Matrix.Translation((p[0], -p[1], p[2])) @ (tilt or Matrix()) @ Matrix.Diagonal((*r, 1))
        return keep(o, frame, name)

    def rod(m, a, b, r, r2=None, frame=body, line=LINE, name=None, seg=12):
        a, b = Vector((a[0], -a[1], a[2])), Vector((b[0], -b[1], b[2]))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=max(1e-4, (b - a).length))
        o = solid(bm, m, line, 0, Matrix(), name)
        o.matrix_world = frame @ Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
        return o

    def tube(m, points, radii, frame=root, line=LINE, name=None, seg=10):
        """One smooth tapering piece through the points."""
        points = [Vector((p[0], -p[1], p[2])) for p in points]
        bm = bmesh.new()
        loops, across = [], None
        for i, p in enumerate(points):
            way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            across = way.orthogonal() if across is None else across
            across = (across - way * across.dot(way)).normalized()
            other = way.cross(across)
            loops.append([bm.verts.new(p + (across * math.cos(a) + other * math.sin(a)) * radii[i]) for a in [j * math.tau / seg for j in range(seg)]])
        for a, b in zip(loops, loops[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
        return solid(bm, m, line, 0, frame, name)

    def lathe(m, rings, frame=body, line=LINE, thick=0.0, seg=24):
        """A body of ovals: (height, half width, half depth, forward shift)."""
        bm = bmesh.new()
        loops = [[bm.verts.new((rx * math.cos(a), -(ry * math.sin(a) + f), h)) for a in [i * math.tau / seg for i in range(seg)]]
                 for h, rx, ry, f in rings]
        for a, b in zip(loops, loops[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], a[j], b[j], b[i]))
        if not thick:
            bm.faces.new(loops[0][::-1])
            bm.faces.new(loops[-1])
        return solid(bm, m, line, thick, frame)

    def limb(m, a, b, hint, one, two, r, cuff=None):
        """An arm from a to b that bends toward `hint`."""
        a, b, hint = Vector(a), Vector(b), Vector(hint)
        d = b - a
        reachable = min(d.length, (one + two) * 0.995)
        n = d.normalized()
        b = a + n * reachable
        along = (one * one - two * two + reachable * reachable) / (2 * reachable)
        out = math.sqrt(max(0, one * one - along * along))
        side_ = (hint - n * hint.dot(n)).normalized()
        e = a + n * along + side_ * out
        rod(m, a, e, r * 1.12, r, frame=root)
        lump(m, e, (r * 1.02,) * 3, frame=root)
        rod(m, e, b, r, r * 0.8, frame=root)
        if cuff:
            rod(cuff, e.lerp(b, 0.35), e.lerp(b, 0.92), r * 1.2, r * 1.12, frame=root)
        return b

    # ---- legs and coat
    for s in (-1, 1):
        rod(k["dark"], (s * 0.08, 0, 0.34), (s * 0.13, 0.02, 0.1), 0.075, 0.055)
        rod("leatherdark", (s * 0.13, 0.02, 0.2), (s * 0.135, 0.02, 0.02), 0.075, 0.062)
        lump("leatherdark", (s * 0.135, 0.06, 0.035), (0.062, 0.1, 0.045))
    lathe(k["dark"], [(0.2, 0.215, 0.18, 0), (0.3, 0.18, 0.145, 0), (0.42 + up, 0.142, 0.112, 0)], thick=0.014)
    lathe(k["coat"], [(0.25, 0.2, 0.165, 0), (0.34, 0.168, 0.132, 0), (0.42 + up, 0.142, 0.112, 0), (0.5 + up, 0.158, 0.122, 0),
                      (0.6 + up, 0.185, 0.13, 0.005), (0.67 + up, 0.18, 0.12, 0), (0.72 + up, 0.12, 0.09, 0), (0.75 + up, 0.06, 0.06, 0)])
    # Trim down the front, and a belt with a buckle and a pouch.
    for h, f in ((0.5, 0.124), (0.57, 0.132), (0.64, 0.128)):
        lump(k["trim"], (0, f, h + up), (0.024, 0.014, 0.036), line=0)
    lathe("leatherdark", [(0.395 + up, 0.156, 0.126, 0), (0.45 + up, 0.156, 0.126, 0)])
    lump(k["metal"], (0, 0.126, 0.422 + up), (0.042, 0.018, 0.038))
    lump("leather", (0.13, 0.075, 0.37 + up), (0.045, 0.04, 0.05))
    # The strap of the quiver.
    strap = [mix(-1.1, 1.1, i / 12) for i in range(13)]
    tube("leather", [(0.168 * math.sin(a), 0.02 + 0.12 * math.cos(a), 0.575 + 0.115 * a + up) for a in strap], [0.022] * 13, body, 0.006)

    # ---- quiver
    qa, qb = (0.02, -0.17, 0.34 + up), (0.17, -0.2, 0.78 + up)
    rod("leather", qa, qb, 0.058, 0.072)
    rod(k["trim"], Vector(qa).lerp(Vector(qb), 0.9), qb, 0.08, 0.08)
    for i, (dx, dy, dh) in enumerate(((-0.03, 0, 0.14), (0.03, 0.02, 0.17), (0.0, -0.03, 0.12), (0.045, -0.02, 0.14))):
        a = Vector(qb) + Vector((dx, dy, -0.02))
        b = a + Vector((0.32 * dh, 0, dh))
        rod("bowpale", a, b, 0.008, line=0.004)
        for flat in ((0.026, 0.006, 0.045), (0.006, 0.026, 0.045)):
            lump(k["feather"], a.lerp(b, 0.78), flat, line=0.005)

    # ---- cape: hangs from the shoulders, ripples with `wave` and streams back with `gust`
    rows, cols = 12, 14
    bm = bmesh.new()
    grid = []
    for r in range(rows + 1):
        t = r / rows
        line = []
        for c in range(cols + 1):
            u = c / cols * 2 - 1
            wide = mix(0.17, 0.3 + 0.05 * gust, t ** 0.8)
            ripple = math.sin(math.tau * (t * 0.8 - wave) + u * 2.2) * 0.045 * t + math.cos(u * 9 + 0.6) * 0.022 * t
            back = 0.085 + 0.1 * t + (0.4 * gust + 0.06) * t ** 1.4 + ripple - 0.13 * abs(u) ** 2.2 * (1 - 0.55 * t)
            drop = 0.7 - 0.5 * t + 0.27 * gust * t ** 1.6 + 0.02 * math.sin(math.tau * (t - wave)) * t
            ragged = 0.02 * math.cos(u * 14) * (r == rows)
            line.append(bm.verts.new((u * wide + 0.035 * math.sin(math.tau * (t * 0.6 - wave)) * t, back, drop + up + ragged)))
        grid.append(line)
    for r in range(rows):
        for c in range(cols):
            bm.faces.new((grid[r][c], grid[r + 1][c], grid[r + 1][c + 1], grid[r][c + 1]))
    solid(bm, k["cape"], thick=0.02)
    # A shoulder cloth that closes at the throat with a brooch.
    lathe(k["cape"], [(0.625 + up, 0.215, 0.15, -0.015), (0.68 + up, 0.195, 0.135, -0.01), (0.735 + up, 0.12, 0.1, 0), (0.77 + up, 0.075, 0.075, 0.005)], thick=0.016)
    lump(k["metal"] if not k.get("magic") else "glow", (0, 0.125, 0.665 + up), (0.034, 0.022, 0.034))
    if not k.get("hood"):
        for s in (-1, 1):
            tilt = Matrix.Rotation(s * 0.45, 4, "Y")
            lump(k["metal"], (s * 0.205, 0, 0.665 + up), (0.088, 0.098, 0.062), tilt=tilt)
            lump(k["trim"], (s * 0.232, 0, 0.625 + up), (0.082, 0.092, 0.04), tilt=tilt)
    else:
        for s in (-1, 1):
            lump("leatherdark", (s * 0.2, 0, 0.64 + up), (0.075, 0.085, 0.06))

    # ---- head
    nod = -0.1 if aiming else 0
    head = root @ Matrix.Translation((0.02 if aiming else 0, 0, 0.885 + up)) @ Matrix.Rotation(0 if aiming else look * 0.85, 4, "Z") @ Matrix.Rotation(-nod, 4, "X")
    H = dict(frame=head)
    skin = k["skin"]
    rod(skin, (0, 0, 0.72 + up), (0, 0, 0.82 + up), 0.055, frame=root)
    lump(skin, (0, 0, 0.015), (0.15, 0.145, 0.148), **H)
    lump(skin, (0, 0.035, -0.065), (0.112, 0.105, 0.085), line=LINE * 0.8, **H)
    lump(skin, (0, 0.15, -0.035), (0.018, 0.024, 0.024), line=0.004, **H)
    for s in (-1, 1):
        # The far eye narrows along the arrow.
        shut = 0.55 if aiming and pull > 0.3 and s < 0 else 1
        lump("eyewhite", (s * 0.06, 0.124, 0.008), (0.036, 0.022, 0.036 * shut), line=0.004, **H)
        lump(f"eye-{kind}", (s * 0.056, 0.14, 0.006), (0.022, 0.013, 0.029 * shut), line=0, **H)
        lump("black", (s * 0.055, 0.147, 0.006), (0.012, 0.009, 0.018 * shut), line=0, **H)
        lump("eyewhite", (s * 0.055 - 0.008, 0.154, 0.018), (0.006, 0.004, 0.007), line=0, **H)
        rod(k["hair"] if k["hair"] != "hairsilver" else "mail", (s * 0.022, 0.15, 0.042), (s * 0.098, 0.122, 0.068), 0.012, 0.007, line=0, **H)
        if k.get("ears"):
            rod(skin, (s * 0.135, 0.0, 0.0), (s * 0.275, -0.05, 0.085), 0.036, 0.004, **H)
        elif not k.get("hood"):
            lump(skin, (s * 0.148, 0.0, -0.005), (0.022, 0.032, 0.036), **H)
    if k.get("mask"):
        lathe(k["mask"], [(-0.15, 0.075, 0.09, 0.03), (-0.1, 0.122, 0.122, 0.03), (-0.045, 0.152, 0.152, 0.008), (-0.03, 0.15, 0.15, 0.006)], frame=head)
    else:
        rod("leatherdark", (-0.028, 0.128, -0.082), (0.03, 0.128, -0.078), 0.006, line=0, **H)

    if k.get("hood"):
        # A deep hood: a shell with an open face and a point that falls back.
        bm = bmesh.new()
        seg, rings = 26, 13
        shell = []
        for r in range(rings + 1):
            t = r / rings
            a = mix(1.02, math.pi, t)
            line = []
            for i in range(seg):
                b = i * math.tau / seg
                rr = 0.196 * math.sin(a) ** 0.75
                fwd = 0.19 * math.cos(a)
                tall = 1.12 if math.sin(b) > 0 else 1.02
                peak = 0.05 * max(0, math.sin(b)) ** 5 * (1 - t) if r < 4 else 0
                tail = 0.13 * max(0, t - 0.55) ** 1.2
                line.append(bm.verts.new((rr * math.cos(b), -(fwd + peak - tail * 1.1), 0.012 + rr * tall * math.sin(b) + tail * 0.35)))
            shell.append(line)
        for a, b in zip(shell, shell[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], a[j], b[j], b[i]))
        solid(bm, k["hood"], thick=0.022, frame=head)
        tube(k["trim"], [shell_point(i, seg) for i in range(seg + 1)], [0.015] * (seg + 1), line=0.006, **H)
        for x, h, r in ((-0.09, 0.1, 0.045), (-0.03, 0.125, 0.045), (0.04, 0.12, 0.045), (0.1, 0.09, 0.04)):
            lump(k["hair"], (x, 0.095, h), (r, 0.05, 0.036), line=0.005, **H)
        if kind == "ranger":
            rod("featherwhite", (0.17, -0.02, 0.1), (0.24, -0.16, 0.3), 0.034, 0.004, **H)
            rod("featherred", (0.165, 0.0, 0.08), (0.27, -0.1, 0.24), 0.03, 0.004, **H)
    elif k.get("helm"):
        lathe(k["helm"], [(0.045, 0.168, 0.165, -0.004), (0.1, 0.166, 0.163, -0.004), (0.155, 0.13, 0.128, -0.004), (0.19, 0.08, 0.08, -0.004), (0.205, 0.02, 0.02, -0.004)], frame=head)
        lathe(k["trim"], [(0.04, 0.178, 0.175, -0.004), (0.075, 0.178, 0.175, -0.004)], frame=head)
        rod(k["trim"], (0, 0.172, 0.07), (0, 0.176, -0.03), 0.017, 0.012, line=0.005, **H)
        for s in (-1, 1):
            lump(k["helm"], (s * 0.14, 0.035, -0.05), (0.03, 0.065, 0.085), **H)
        # The plume sweeps back over the helmet.
        plume = []
        for i in range(11):
            t = i / 10
            sway = 0.05 * math.sin(math.tau * (t * 0.7 - wave)) * t
            plume.append((sway, 0.04 - 0.34 * t - 0.1 * gust * t, 0.22 + 0.1 * math.sin(t * 2.6) - 0.16 * t * t + 0.1 * gust * t))
        tube(k["feather"], plume, [0.02, 0.045, 0.058, 0.064, 0.066, 0.064, 0.06, 0.052, 0.04, 0.026, 0.006], **H)
        lump(k["trim"], (0, 0.03, 0.21), (0.03, 0.035, 0.03), line=0.005, **H)
    else:
        # Long hair, parted in the middle, that streams with the cape.
        lump(k["hair"], (0, -0.03, 0.05), (0.168, 0.16, 0.145), **H)
        for s in (-1, 1):
            for i in range(3):
                lump(k["hair"], (s * (0.05 + 0.045 * i), 0.115 - 0.035 * i, 0.105 - 0.022 * i), (0.042, 0.035, 0.05), line=0.004, **H)
            rod(k["hair"], (s * 0.145, 0.035, 0.05), (s * 0.158, 0.045, -0.2), 0.03, 0.01, **H)
        for i in (-1, 0, 1):
            sway = 0.05 * math.sin(math.tau * (0.3 - wave) + i)
            lock = []
            for j in range(9):
                t = j / 8
                lock.append((i * (0.075 + 0.03 * t) + sway * t, -0.09 - 0.1 * math.sin(t * 1.6) - 0.24 * gust * t * t, 0.06 - 0.44 * t + 0.2 * gust * t * t))
            tube(k["hair"], lock, [0.07, 0.075, 0.078, 0.076, 0.07, 0.06, 0.046, 0.028, 0.006], **H)
        lathe(k["trim"], [(0.05, 0.176, 0.17, -0.02), (0.075, 0.175, 0.169, -0.02)], frame=head, line=0.006)
        lump("glow", (0, 0.156, 0.066), (0.024, 0.016, 0.032), line=0.005, **H)

    # ---- bow and arms, in the frame of the shot
    def shoulder(s):
        turned = Matrix.Rotation(side, 3, "Z") @ Vector((s * 0.19, 0, 0))
        return Vector((turned.x, -turned.y, 0.645 + up))

    anchor = Vector((0.085, 0.11, 0.8 + up))
    rest = Vector((-0.02, 0.36, 0.69 + up))
    if aiming:
        grip = Vector((-0.045, 0.6 + 0.03 * kick, 0.655 + up - 0.02 * kick))
        ahead = (grip - anchor).normalized()
        # Facing the viewer the bow leans well over, clear of the face.
        cant = 0.42 + 0.5 * max(0, math.cos(turn)) ** 6 + 0.25 * kick
        size = 0.47
    else:
        grip = Vector((-0.33, 0.2, 0.5 + up))
        ahead = Vector((-0.35, 0.9, 0.05)).normalized()
        cant = -0.12
        size = 0.47
    level = Vector((0, 0, 1))
    tall = (level - ahead * level.dot(ahead)).normalized()
    tall = (tall * math.cos(cant) + ahead.cross(tall) * math.sin(cant)).normalized()
    bend = pull

    def on_bow(t):
        """The bow's curve, -1 to 1, with tips that sweep forward again."""
        a = abs(t)
        back = 0.21 * (1 + 0.55 * bend) * a ** 1.7 - 0.12 * max(0, a - 0.72) / 0.28 * (1 - 0.35 * bend)
        return grip + tall * (t * size * (1 - 0.1 * bend)) - ahead * back

    ts = [i / 12 for i in range(-12, 13)]
    tube(k["bow"], [on_bow(t) for t in ts], [0.032 - 0.014 * abs(t) for t in ts])
    if k.get("magic"):
        for s in (-1, 1):
            ts = [s * mix(0.3, 0.68, i / 6) for i in range(7)]
            tube("glow", [on_bow(t) for t in ts], [0.035 - 0.012 * abs(t) for t in ts], line=0.004)
    for t in (-1, 1):
        lump(k["tip"], on_bow(t), (0.026,) * 3, frame=root)
        lump(k["tip"], on_bow(t * 0.24), (0.032, 0.032, 0.024), frame=root)
    rod("leatherdark", on_bow(-0.14), on_bow(0.14), 0.034, frame=root)
    tied = [on_bow(-0.93), on_bow(0.93)]
    middle = (tied[0] + tied[1]) / 2
    held = middle.lerp(anchor, pull) if pull > 0 else middle + ahead * 0.05 * kick
    for i, t in enumerate(tied):
        rod("glow" if k.get("magic") else "featherwhite", t, held, 0.0065, frame=root, line=0.003)

    left = limb(k["sleeve"], shoulder(-1), grip, (-0.6, 0, -1), 0.25, 0.25, 0.052, k["glove"])
    lump(k["glove"] if k["glove"] != "gilt" else skin, left, (0.047,) * 3, frame=root)
    if aiming:
        quiver = Vector((0.23, -0.13, 0.98 + up))
        loose = Vector((0.2, 0.0 - 0.1 * kick, 0.84 + up))
        hand = held.lerp(quiver, reach) if reach else (loose if not arrow and pull == 0 else held)
        if reach:
            hand += Vector((0.12 * math.sin(math.pi * reach), 0, 0.05 * math.sin(math.pi * reach)))
        hint = (0.9, -0.7, 0.35)
    else:
        low, brow = Vector((0.27, 0.1, 0.42 + up)), Vector((0.13, 0.2, 0.96 + up))
        hand = low.lerp(brow, scout) + Vector((0.12 * math.sin(math.pi * scout), 0, 0))
        hint = (0.9, -0.5, 0.1 - 0.4 * (1 - scout))
    right = limb(k["sleeve"], shoulder(1), hand, hint, 0.24, 0.24, 0.052, k["glove"])
    flat = (0.062, 0.04, 0.028) if scout > 0.6 else (0.045,) * 3
    lump(k["glove"] if k["glove"] != "gilt" else skin, right, flat, frame=root)

    # The arrow comes last, so leaving it out does not rename the other parts.
    if arrow:
        if aiming and reach < 0.35:
            tail, point = right, ahead
        elif aiming:
            tail, point = right + Vector((0, 0, 0.0)), Vector((mix(0.1, -0.3, reach), mix(0.9, 0.2, reach), mix(0.5, -0.9, reach))).normalized()
            tail = tail - point * 0.1
        else:
            return
        far = tail + point * 0.56
        rod("glow" if k.get("magic") else "bowpale", tail, far, 0.011, frame=root, line=0.005, name="shaft")
        rod("glow" if k.get("magic") else "steel", far, far + point * 0.11, 0.036, 0.002, frame=root, name="point")
        for i, turn_ in enumerate((0, math.pi / 2)):
            q = point.to_track_quat("Z", "Y").to_matrix()
            w = q @ Vector((math.cos(turn_), math.sin(turn_), 0))
            for j, s in enumerate((-1, 1)):
                rod(k["feather"], tail + point * 0.03 + w * s * 0.026, tail + point * 0.13, 0.016, 0.004, frame=root, line=0.004, name=f"vane-{i}{j}")


def shell_point(i, seg):
    """A point on the rim of the hood."""
    b = i * math.tau / seg
    rr = 0.196 * math.sin(1.02) ** 0.75
    tall = 1.12 if math.sin(b) > 0 else 1.02
    return (rr * math.cos(b), 0.19 * math.cos(1.02) + 0.05 * max(0, math.sin(b)) ** 5, 0.012 + rr * tall * math.sin(b))
