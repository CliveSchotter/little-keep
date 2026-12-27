"""Animates the painted heroes and the troll into sprite sheets.

  python3 -m venv .expo/art && .expo/art/bin/pip install pillow numpy opencv-python-headless
  .expo/art/bin/python scripts/animate-characters.py [--out assets/game/anim] [--sword] [name ...]

With --sword it makes the heroes' second sheets, <name>-sword.webp, in which they hold the keeper's sword of the dragon
stone. It then prints SWORD_HOLD for src/data/actorArt.ts.

Each painting in assets/game is cut into legs, body and weapon arm, and the pieces are posed
frame by frame. A sheet has one row per action (idle, walk, chop, attack) and eight columns.
src/data/actorArt.ts says how many frames each row uses, so keep the two in step.
"""
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets/game"
args = sys.argv[1:]
OUT = SRC / "anim"
if "--out" in args:
    at = args.index("--out")
    OUT = Path(args[at + 1]).resolve()
    del args[at:at + 2]

SWORD = "--sword" in args
if SWORD:
    args.remove("--sword")

BOX = 384  # the paintings
PAD_X, PAD_Y = 64, 112  # room around them for a raised axe
CANVAS = 512
FRAME = 256
COLS = 8
ROWS = (("idle", 6), ("walk", 8), ("chop", 6), ("attack", 6))
INK = (43, 24, 14, 255)

# Polygons are in painting pixels. `face` is where the weapon points: 1 right, -1 left.
RIGS = {
    "pip": dict(
        face=-1, hip=(180, 282),
        legs=[([(137, 280), (176, 280), (176, 299), (183, 302), (182, 326), (176, 332), (177, 360), (160, 366), (102, 366),
                (102, 342), (126, 330), (125, 304), (137, 298)], (157, 268)),
              ([(196, 280), (232, 280), (247, 293), (254, 300), (264, 322), (259, 330), (278, 345), (278, 373), (230, 373),
                (217, 360), (219, 334), (207, 330), (206, 310)], (222, 266))],
        fill=[(137, 280), (250, 280), (250, 297), (137, 297)],
        over=[(0, 0), (384, 0), (384, 384), (258, 300), (243, 290), (222, 279), (172, 288), (164, 285), (128, 272), (112, 292), (0, 292)],
        arm=[(40, 84), (82, 84), (114, 180), (122, 200), (138, 200), (147, 212), (144, 234), (128, 246), (118, 244), (122, 264),
             (98, 264), (84, 250), (78, 222), (58, 218), (58, 200), (40, 130)],
        hand=[(80, 214), (100, 206), (122, 205), (138, 200), (147, 212), (144, 234), (128, 246), (112, 243), (98, 252), (82, 244)],
        arm_fill=[(130, 196), (150, 196), (150, 240), (130, 246)],
        pivot=(142, 206), grip=(100, 226), axe=-18,
        sway=[((150, 285), 45, 5, 2), ((285, 300), 30, 5, 2)], head=((190, 80), 95),
    ),
    "mira": dict(
        face=1, hip=(190, 258),
        legs=[([(150, 256), (190, 256), (181, 285), (178, 306), (165, 328), (163, 361), (121, 361), (121, 344), (129, 325), (130, 300),
                (129, 284), (146, 280)], (168, 248)),
              ([(197, 256), (230, 256), (230, 278), (235, 284), (233, 306), (236, 320), (255, 332), (255, 347), (225, 348), (193, 341),
                (195, 304), (189, 294), (190, 280), (199, 278)], (212, 248))],
        fill=[(125, 256), (236, 256), (236, 292), (200, 300), (182, 300), (128, 296)],
        over=[(0, 0), (384, 0), (384, 250), (242, 248), (230, 257), (208, 261), (182, 258), (162, 249), (157, 259), (144, 257), (130, 240),
              (0, 240)],
        arm=[(280, 52), (300, 52), (315, 120), (311, 165), (294, 190), (293, 216), (278, 238), (262, 254), (240, 264), (229, 262),
             (229, 254), (245, 245), (257, 233), (264, 214), (262, 206), (240, 198), (235, 188), (243, 175), (262, 182), (276, 182),
             (277, 165), (288, 150), (297, 125), (289, 95), (282, 88), (280, 75)],
        hand=[(235, 188), (243, 175), (262, 182), (276, 183), (292, 192), (292, 206), (282, 216), (272, 212), (262, 206), (240, 198)],
        erase=[(286, 80), (283, 92), (252, 180), (243, 178), (278, 82)],
        arm_fill=[(228, 230), (262, 222), (262, 262), (230, 264)],
        pivot=(240, 184), grip=(281, 200), axe=14, string=((284, 84), (236, 258)),
        sway=[((75, 265), 60, 8, 3), ((250, 285), 35, 5, 2), ((95, 190), 30, 4, 2)], head=((185, 75), 85),
    ),
    "blink": dict(
        face=-1, hip=(190, 312), hover=True, mend=True,
        legs=[([(143, 308), (178, 308), (179, 354), (150, 363), (116, 363), (116, 341), (134, 332), (143, 332), (139, 318)], (160, 298)),
              ([(219, 325), (257, 314), (259, 326), (266, 356), (263, 365), (227, 365), (226, 340), (217, 334)], (238, 300))],
        fill=[(143, 306), (180, 306), (180, 318), (143, 318)],
        over=[(0, 0), (384, 0), (384, 384), (262, 322), (258, 314), (222, 325), (212, 326), (180, 312), (140, 308), (115, 330), (0, 330)],
        arm=[(20, 55), (98, 55), (103, 128), (103, 165), (98, 182), (115, 190), (118, 212), (117, 232), (102, 232), (97, 213), (82, 206), (82, 188),
             (70, 206), (20, 206)],
        hand=[(83, 186), (98, 183), (115, 190), (118, 210), (104, 214), (90, 212)],
        arm_fill=[(97, 190), (120, 190), (120, 234), (97, 234)],
        pivot=(114, 206), grip=(97, 199), axe=-8,
        sway=[((310, 150), 55, 9, 6), ((280, 225), 35, 6, 5), ((140, 165), 25, -5, 4), ((300, 80), 35, 3, 4)], head=((190, 110), 85),
    ),
    "nana": dict(
        face=1, hip=(190, 314),
        legs=[([(134, 312), (168, 312), (169, 330), (167, 354), (158, 368), (140, 373), (121, 366), (123, 345), (130, 338), (128, 322)],
               (152, 300)),
              ([(200, 314), (238, 312), (238, 326), (255, 340), (255, 353), (240, 358), (198, 350)], (218, 300))],
        fill=[(134, 310), (238, 310), (238, 314), (134, 314)],
        over=[(0, 0), (384, 0), (384, 384), (290, 330), (238, 315), (200, 322), (166, 317), (128, 306), (90, 330), (0, 330)],
        arm=[(219, 160), (232, 152), (243, 157), (250, 168), (262, 169), (274, 185), (271, 204), (255, 208), (242, 203), (240, 196),
             (220, 180)],
        arm_fill=[(217, 150), (245, 150), (275, 170), (275, 209), (238, 209), (217, 182)],
        pivot=(262, 194), grip=(228, 164), axe=20, arm_rest=0,
        sway=[((280, 290), 50, 6, 1), ((265, 235), 35, 5, 2), ((120, 100), 30, 3, 2), ((120, 260), 45, 3, 2)], head=((190, 75), 85),
    ),
    "troll": dict(
        face=1, hip=(192, 308),
        legs=[([(127, 308), (187, 308), (189, 338), (176, 350), (146, 357), (95, 350), (95, 330), (127, 318)], (158, 296)),
              ([(210, 308), (271, 308), (273, 319), (300, 336), (299, 350), (256, 358), (209, 347), (206, 325)], (242, 296))],
        fill=[(127, 306), (272, 306), (272, 312), (127, 312)],
        over=[(0, 0), (384, 0), (384, 384), (290, 330), (278, 312), (190, 316), (112, 306), (95, 326), (0, 330)],
        arm=[(268, 160), (290, 154), (306, 163), (331, 210), (335, 250), (331, 292), (318, 302), (290, 306), (281, 296), (275, 280),
             (276, 263), (285, 250), (284, 225), (270, 202), (262, 176)],
        arm_fill=[(258, 160), (292, 150), (292, 250), (278, 282), (272, 282), (272, 236), (258, 210)],
        pivot=(284, 180), sway=[((192, 45), 50, 3, 2)], head=((192, 100), 90),
    ),
}


def poly(points):
    m = Image.new("L", (BOX * 4, BOX * 4))
    ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    return np.asarray(m.resize((BOX, BOX), Image.LANCZOS)).astype(np.float32) / 255


def mend(im):
    """Fills the see-through holes that keying left inside the lines (the wizard's hat, robe and shoes)."""
    a = im[..., 3]
    clear = (a < 60).astype(np.uint8)
    # Only a one pixel gap in the outline separates some holes from the background.
    shut = cv2.erode(clear, np.ones((3, 3), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(shut)
    outside = labels[0, 0]
    holes = np.zeros_like(clear)
    for i in range(1, n):
        if i != outside and 12 < stats[i, cv2.CC_STAT_AREA] < 3000:
            holes |= (labels == i).astype(np.uint8)
    if not holes.any():
        return im
    holes = cv2.dilate(holes, np.ones((5, 5), np.uint8)) & (a < 250)
    out = im.copy()
    out[..., :3] = cv2.inpaint(im[..., :3], holes, 6, cv2.INPAINT_TELEA)
    out[..., 3][holes > 0] = 255
    return out


def cut(im, mask):
    """Premultiplied copy of the part under a mask."""
    f = im.astype(np.float32) / 255
    f[..., 3] *= mask
    f[..., :3] *= f[..., 3:]
    return f


def lengthen(leg, top, more=16):
    """Carries the cut edge of a leg up under the clothes, so no gap opens when it swings."""
    out = leg.copy()
    for x in range(BOX):
        rows = np.flatnonzero(leg[:, x, 3] > 0.9)
        if len(rows) and rows[0] < top + 14:
            y = rows[0] + 1
            if y > top + 6 or leg[y + 2, x, :3].sum() < 0.6:
                continue
            out[max(0, y - more):y, x] = leg[y + 2, x]
    return out


def place(layer):
    out = np.zeros((CANVAS, CANVAS, 4), np.float32)
    out[PAD_Y:PAD_Y + BOX, PAD_X:PAD_X + BOX] = layer
    return out


def turn(layer, deg, pivot, dx=0.0, dy=0.0, sx=1.0, sy=1.0):
    """Clockwise turn about a point given in painting pixels, then a shift."""
    px, py = pivot[0] + PAD_X, pivot[1] + PAD_Y
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    a, b, d, e = c * sx, -s * sy, s * sx, c * sy
    m = np.float32([[a, b, px - a * px - b * py + dx], [d, e, py - d * px - e * py + dy]])
    return cv2.warpAffine(layer, m, (CANVAS, CANVAS), flags=cv2.INTER_LINEAR)


def bend(layer, pushes):
    """Moves soft round areas: capes, wings, hair and the head."""
    ys, xs = np.mgrid[0:CANVAS, 0:CANVAS].astype(np.float32)
    mx, my = xs.copy(), ys.copy()
    for (cx, cy), r, dx, dy in pushes:
        w = np.exp(-(((xs - cx - PAD_X) ** 2 + (ys - cy - PAD_Y) ** 2) / (r * r)) ** 2)
        mx -= w * dx
        my -= w * dy
    return cv2.remap(layer, mx, my, cv2.INTER_LINEAR)


def stack(*layers):
    out = np.zeros((CANVAS, CANVAS, 4), np.float32)
    for la in layers:
        out = la + out * (1 - la[..., 3:])
    return out


def drawn(fn, blur=0):
    """Line art painted at four times the size, in canvas pixels."""
    k = 4
    im = Image.new("RGBA", (CANVAS * k, CANVAS * k))
    fn(ImageDraw.Draw(im), lambda pts: [((x + PAD_X) * k, (y + PAD_Y) * k) for x, y in pts], k)
    f = np.asarray(im.resize((CANVAS, CANVAS), Image.LANCZOS)).astype(np.float32) / 255
    f[..., :3] *= f[..., 3:]
    return cv2.GaussianBlur(f, (0, 0), blur) if blur else f


def axe(grip, face, tilt):
    """A woodcutter's axe held at `grip`, blade toward `face`."""
    gx, gy = grip

    def at(pts):
        c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
        return [(gx + face * x * c - y * s, gy + face * x * s + y * c) for x, y in pts]

    def fn(d, p, k):
        def shape(pts, fill, w=3.4):
            q = p(at(pts))
            d.polygon(q, fill=fill)
            d.line(q + q[:2], fill=INK, width=round(w * k), joint="curve")
        shape([(-6, 34), (6, 34), (5, -108), (-5, -108)], (168, 100, 47, 255))
        d.line(p(at([(-1.5, 28), (-1.5, -70)])), fill=(214, 146, 84, 255), width=3 * k)
        head = [(-15, -102), (-15, -76), (8, -76), (22, -70), (40, -56), (47, -76), (47, -100), (38, -120), (22, -106), (8, -102)]
        shape(head, (150, 164, 180, 255))
        d.polygon(p(at([(33, -63), (40, -58), (45, -76), (45, -100), (38, -116), (32, -110), (37, -90)])), fill=(232, 240, 247, 255))
        d.polygon(p(at([(-12, -99), (8, -99), (20, -103), (20, -98), (8, -93), (-12, -93)])), fill=(196, 208, 220, 255))
    return drawn(fn)


# The keeper's sword as scripts/build-dragon-stone.py paints it, hilt up: where a hand goes round it, and where its point is.
BLADE_ART, BLADE_GRIP, BLADE_TIP = SRC / "story/sword.webp", (163, 108), (195, 523)
# For each hero: how far the sword leans forward from their arm, how far the arm is held out to keep it off their face, and
# how long the sword is, in painting pixels. A swing has to stay inside the frame.
HOLD = {"pip": (12, 0, 200), "mira": (14, 0, 200), "blink": (10, 0, 184), "nana": (-66, 80, 150)}


def keeper_sword(grip, face, lean, long):
    """The keeper's sword held at `grip`, point up and leaning `lean` degrees forward."""
    art = np.asarray(Image.open(BLADE_ART).convert("RGBA")).astype(np.float32) / 255
    art[..., :3] *= art[..., 3:]
    # Its line is thin for a picture this small.
    line = cv2.dilate(art[..., 3], np.ones((7, 7), np.uint8))[..., None]
    art = art + np.concatenate([np.ones_like(art[..., :3]) * np.float32(INK[:3]) / 255, np.ones_like(line)], -1) * line * (1 - art[..., 3:])
    k = long / art.shape[0]
    # From the way it points in its picture, down, to the way it has to point.
    down = math.degrees(math.atan2(BLADE_TIP[0] - BLADE_GRIP[0], -(BLADE_TIP[1] - BLADE_GRIP[1])))
    a = math.radians(lean * face - down)
    c, s_ = math.cos(a) * k, math.sin(a) * k
    gx, gy = grip[0] + PAD_X, grip[1] + PAD_Y
    m = np.float32([[c, -s_, gx - c * BLADE_GRIP[0] + s_ * BLADE_GRIP[1]], [s_, c, gy - s_ * BLADE_GRIP[0] - c * BLADE_GRIP[1]]])
    art = cv2.GaussianBlur(art, (0, 0), 0.9)
    return cv2.warpAffine(art, m, (CANVAS, CANVAS), flags=cv2.INTER_AREA)


def ahead(r, at):
    """How far forward of straight up a point lies, seen from the shoulder, and how far away."""
    x, y = (at[0] - r["pivot"][0]) * r["face"], at[1] - r["pivot"][1]
    return math.degrees(math.atan2(x, -y)) % 360, math.hypot(x, y)


def swoosh(center, r, a0, a1, tint, width=30):
    """The streak a swing leaves, thick at the leading end."""
    def fn(d, p, k):
        n = 26
        outer, inner = [], []
        for i in range(n + 1):
            t = i / n
            a = math.radians(a0 + (a1 - a0) * t)
            outer.append((center[0] + r * math.sin(a), center[1] - r * math.cos(a)))
            q = r - width * t ** 0.8
            inner.append((center[0] + q * math.sin(a), center[1] - q * math.cos(a)))
        d.polygon(p(outer + inner[::-1]), fill=tint)
    return drawn(fn, 1.2)


def glow(at, r, tint, shape):
    x, y = at

    def star(n, big, small):
        return [(x + (big if i % 2 == 0 else small) * math.sin(math.pi * i / n), y - (big if i % 2 == 0 else small) * math.cos(math.pi * i / n))
                for i in range(2 * n)]

    def heart(s):
        pts = []
        for i in range(40):
            t = i / 40 * math.tau
            pts.append((x + s * 16 * math.sin(t) ** 3, y - s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))))
        return pts

    def halo(d, p, k):
        (cx, cy), = p([(x, y)])
        d.ellipse((cx - r * k, cy - r * k, cx + r * k, cy + r * k), fill=tint + (150,))

    def core(d, p, k):
        q = p(star(4, r * 1.25, r * 0.3) if shape == "star" else heart(r / 19))
        d.polygon(q, fill=(255, 250, 225, 255) if shape == "star" else (246, 92, 98, 255))
        d.line(q + q[:2], fill=(255, 201, 58, 255) if shape == "star" else (122, 28, 36, 255), width=3 * k, joint="curve")
    return stack(drawn(halo, r * 0.3), drawn(core))


def rig(name):
    r = dict(RIGS[name], name=name, sword=SWORD)
    im = np.asarray(Image.open(SRC / f"{name}.png").convert("RGBA")).copy()
    if r.get("mend"):
        im = mend(im)
    legs = [poly(p) for p, _ in r["legs"]]
    arm = poly(r["arm"])
    gone = np.clip(sum(legs) + arm + (poly(r["erase"]) if "erase" in r else 0), 0, 1)
    body = im.copy()
    body[..., 3] = (body[..., 3] * (1 - gone)).astype(np.uint8)
    # What the painting never showed: the body behind the arm and the cape behind the legs.
    solid = im[..., 3] > 200
    fill = ((poly(r["fill"]) + poly(r["arm_fill"])) > 0.5) & (gone > 0.02) & solid
    hidden = (cv2.dilate((gone > 0.02).astype(np.uint8), np.ones((5, 5), np.uint8)) | (im[..., 3] < 200)).astype(np.uint8)
    body[..., :3] = cv2.inpaint(im[..., :3], hidden, 5, cv2.INPAINT_TELEA)
    keep = (gone < 0.02)[..., None]
    body[..., :3] = np.where(keep, im[..., :3], body[..., :3])
    body[..., 3][fill] = 255
    r["body"] = place(cut(body, np.ones((BOX, BOX), np.float32)))
    r["over"] = place(cut(body, poly(r["over"])))
    r["leg_art"] = [place(lengthen(cut(im, m), min(y for _, y in p))) for m, (p, _) in zip(legs, r["legs"])]
    r["arm_art"] = place(cut(im, arm))
    r["hand_art"] = place(cut(im, poly(r["hand"]))) if "hand" in r else r["arm_art"]
    return r


def pose(r, legs=((0, 0), (0, 0)), dy=0.0, lean=0.0, squash=0.0, arm=0.0, reach=0.0, sway=0.0, nod=(0, 0), tool=None, under=None,
         draw=None):
    """One frame. Angles count forward, the way the weapon points."""
    f, hip = r["face"], r["hip"]
    pushes = [(c, rad, dx * sway, dy_ * sway) for c, rad, dx, dy_ in r["sway"]] + [(*r["head"], nod[0] * f, nod[1])]
    shape = dict(pivot=hip, deg=lean * f, dy=dy, sx=1 + squash * 0.7, sy=1 - squash)

    def torso(layer):
        return turn(layer, shape["deg"], hip, 0, dy, shape["sx"], shape["sy"])
    limbs = [turn(art, a * f, piv, 0, -up + dy * 0.35) for art, (_, piv), (a, up) in zip(r["leg_art"], r["legs"], legs)]
    arm_art = r["arm_art"]
    if r.get("sword") and tool is None:
        tool, arm = "sword", arm + HOLD[r["name"]][1]
        arm_art = stack(keeper_sword(r["grip"], f, HOLD[r["name"]][0], HOLD[r["name"]][2]), r["hand_art"])
    if tool == "axe":
        arm_art = stack(axe(r["grip"], f, r["axe"]), r["hand_art"])
    if "string" in r and tool is None:
        top, low = r["string"]
        nock = ((top[0] + low[0]) / 2 - (draw or 0), (top[1] + low[1]) / 2 + 12)

        def line(d, p, k):
            d.line(p([top, nock, low]), fill=(250, 240, 214, 255), width=round(2.4 * k), joint="curve")
            if draw:
                tip = (nock[0] + 92, nock[1] + 6)
                d.line(p([nock, tip]), fill=INK, width=8 * k)
                d.line(p([nock, tip]), fill=(214, 160, 92, 255), width=4 * k)
                d.polygon(p([(tip[0] - 4, tip[1] - 10), (tip[0] + 18, tip[1] + 1), (tip[0] - 4, tip[1] + 11)]), fill=(214, 226, 236, 255), outline=INK)
        arm_art = stack(arm_art, drawn(line))
    if under is not None:
        arm_art = stack(arm_art, under)
    arm_art = turn(arm_art, arm * f, r["pivot"], reach * f, 0)
    return stack(torso(bend(r["body"], pushes)), *limbs, torso(bend(r["over"], pushes)), torso(arm_art))


def idle(r, name):
    for i in range(6):
        t = i / 6 * math.tau
        up = math.sin(t)
        lift = 7 * up if r.get("hover") else 0
        legs = ((2 * up, lift), (-2 * up, lift)) if r.get("hover") else ((0, 0), (0, 0))
        yield pose(r, legs, dy=-lift, squash=0.016 * up, arm=2.5 * math.sin(t - 0.8), sway=0.5 * math.sin(t - 1), nod=(0, 2.2 * up))


def walk(r, name):
    big = {"troll": (17, 15, 6), "nana": (20, 13, 5), "blink": (13, 5, 0)}.get(name, (25, 16, 5))
    swing, lift, bounce = big
    for i in range(8):
        t = i / 8 * math.tau
        fly = 9 + 5 * math.sin(t) if r.get("hover") else 0
        legs = [(swing * math.sin(p) - (6 if fly else 0), max(0, math.cos(p)) * lift + fly) for p in (t, t + math.pi)]
        yield pose(r, legs, dy=-abs(math.cos(t)) * bounce - fly, lean=6 + (3 * math.sin(t) if name == "troll" else 1.2 * math.sin(t)),
                   squash=0.02 * math.cos(2 * t + math.pi), arm=-9 * math.sin(t) - (4 if name != "nana" else 0),
                   sway=1.0 + 0.6 * math.sin(2 * t) if not fly else 1.4 * math.sin(2 * t), nod=(1.5, 2.5 * math.cos(2 * t)))


SWING = ((-10, -4), (-28, -9), (-34, -11), (28, 6), (88, 13), (78, 9))


def chop(r, name):
    """Up over the shoulder, down hard, then a beat where the blade sticks."""
    if name == "troll":
        yield from attack(r, name)
        return
    f, tilt = r["face"], math.radians(r["axe"])
    gx, gy = r["grip"]
    blade = (gx + f * 40 * math.cos(tilt) + 88 * math.sin(tilt), gy + f * 40 * math.sin(tilt) - 88 * math.cos(tilt))
    base, far = ahead(r, blade)
    for i, (arm, lean) in enumerate(SWING):
        if name == "nana":
            arm += 26
        out = pose(r, ((-7 * (lean > 0), 0), (6 * (lean > 0), 0)), lean=lean, squash=(0, -0.02, -0.03, 0, 0.05, 0.03)[i], arm=arm,
                   sway=(-0.5, -1, -1, 0.6, 1.5, 0.8)[i], nod=(lean * 0.3, 2 * (i == 4)), tool="axe")
        if i in (3, 4):
            end = base + arm + lean
            out = stack(swoosh(r["pivot"], far + 8, (end - 62) * f, end * f, (255, 255, 255, 185), 34), out)
        yield out


def attack(r, name):
    f = r["face"]
    px, py = r["pivot"]
    if name == "pip" or r.get("sword"):
        tip = (56, 94)
        if r.get("sword"):
            lean, out = math.radians(HOLD[name][0]), HOLD[name][2] * 0.74
            tip = (r["grip"][0] + f * out * math.sin(lean), r["grip"][1] - out * math.cos(lean))
        base, far = ahead(r, tip)
        base += HOLD[name][1] if r.get("sword") else 0
        for i, (arm, lean) in enumerate(((-12, -4), (-32, -8), (18, 5), (78, 13), (70, 10), (24, 3))):
            out = pose(r, ((-9 * (lean > 4), 0), (7 * (lean > 4), 0)), lean=lean, arm=arm, reach=(0, -3, 6, 12, 10, 4)[i] * (name in ("pip", "mira")),
                       sway=(-0.4, -1, 0.5, 1.5, 1, 0.4)[i], nod=(lean * 0.3, 0))
            if i in (2, 3):
                end = base + arm + lean
                out = stack(swoosh((px - 8, py), far + 6, (end - (45 if i == 2 else 75)) * f, end * f, (232, 247, 255, 215), 46), out)
            yield out
    elif name == "mira":
        for i, (arm, pull) in enumerate(((-8, 10), (-12, 26), (-12, 40), (-10, 0), (-6, 0), (-2, 0))):
            yield pose(r, lean=(-2, -4, -5, 3, 2, 0)[i], arm=arm, reach=(2, 5, 7, 9, 5, 2)[i], draw=pull or None,
                       sway=(0, -0.3, -0.5, 1.2, 0.8, 0.3)[i], nod=(-1, 0))
    elif name == "blink":
        for i, (arm, size) in enumerate(((-14, 0), (-30, 14), (-34, 22), (24, 40), (34, 30), (14, 12))):
            under = glow((70, 131), size, (255, 176, 240), "star") if size else None
            up = (4, 8, 11, 5, 3, 1)[i]
            yield pose(r, ((-5, up), (4, up)), dy=-up, lean=(-3, -7, -8, 7, 6, 2)[i], arm=arm, under=under, sway=(-1, 1, -1, 1, -1, 0)[i])
    elif name == "nana":
        for i, (arm, size) in enumerate(((10, 0), (34, 16), (62, 24), (84, 34), (80, 26), (36, 10))):
            under = glow((214, 146), size, (255, 190, 196), "heart") if size else None
            yield pose(r, lean=(-2, -4, -3, 5, 4, 1)[i], arm=arm, reach=(0, 0, 3, 8, 7, 2)[i], under=under, sway=(-0.3, -0.6, 0, 1.2, 0.8, 0.2)[i])
    else:
        for i, (arm, lean, squash) in enumerate(((-45, -5, -0.02), (-110, -11, -0.05), (-135, -13, -0.05), (-60, 7, 0.02), (-14, 15, 0.09), (-6, 8, 0.04))):
            out = pose(r, ((0, 0), (0, 9 * (i in (1, 2)))), lean=lean, squash=squash, arm=arm, sway=0, nod=(lean * 0.4, 0))
            if i == 3:
                out = stack(out, swoosh((px, py), 138, 35, 100, (255, 246, 214, 185), 34))
            yield out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in args or (HOLD if SWORD else RIGS):
        r = rig(name)
        sheet = np.zeros((FRAME * len(ROWS), FRAME * COLS, 4), np.float32)
        for row, (action, count) in enumerate(ROWS):
            frames = list({"idle": idle, "walk": walk, "chop": chop, "attack": attack}[action](r, name))
            assert len(frames) == count, (name, action)
            for col, fr in enumerate(frames):
                small = cv2.resize(fr, (FRAME, FRAME), interpolation=cv2.INTER_AREA)
                sheet[row * FRAME:(row + 1) * FRAME, col * FRAME:(col + 1) * FRAME] = small
        a = np.clip(sheet[..., 3:], 0, 1)
        rgb = np.where(a > 0.003, sheet[..., :3] / np.maximum(a, 0.003), 0)
        im = Image.fromarray((np.clip(np.concatenate([rgb, a], -1), 0, 1) * 255).round().astype(np.uint8), "RGBA")
        file = OUT / (f"{name}-sword.webp" if SWORD else f"{name}.webp")
        im.save(file, quality=88, alpha_quality=95, method=6)
        print(name, file.stat().st_size // 1024, "KB")
        if SWORD:
            lean, out, long = HOLD[name]
            f, (px, py), (gx, gy) = r["face"], r["pivot"], r["grip"]
            c, s_ = math.cos(math.radians(out * f)), math.sin(math.radians(out * f))
            x, y = px + c * (gx - px) - s_ * (gy - py), py + s_ * (gx - px) + c * (gy - py)
            print(f"  {name}: {{ x: {x / BOX:.3f}, y: {y / BOX:.3f}, lean: {(lean + out) * f}, long: {long / BOX:.3f} }},")


main()
