"""Cuts the fence into tiles for src/data/wallArt.ts, from the post pictures in assets/game.

  python3 scripts/build-fence-tiles.py

Stands in until the wall stages are redrawn. Any other set of pictures works the same way: per stage, a piece that
repeats along the north and south sides (-h) and one that repeats down the west and east sides (-v), each whole,
hurt and down, and a post for the sides of the gate.
"""
from pathlib import Path

from PIL import Image, ImageDraw

GAME = Path(__file__).resolve().parent.parent / "assets/game"
K = 4  # Pixels in the picture for each point on the screen.
POSTS = 4
POST_W, POST_H = 10, 26
# Size of a piece in points, and where the wall's line runs in it. The same numbers are in src/data/wallArt.ts.
H, H_LINE, H_STEP = (64, 32), 24, 16
V, V_STEP = (24, 72), 18
COLORS = {"wood": ("#6B4428", "#3A2414"), "stone": ("#8A929C", "#3E4450"), "brick": ("#B04A40", "#5A241E"), "cement": ("#B0B4B0", "#5A5E5A")}
# What became of each post: still up, leaning by some degrees, a stump, or lying down.
LOOKS = {"ok": ["up"] * 4, "hurt": ["up", 14, "stump", "up"], "down": ["stump", "flat", "stump", "stump"]}


def draw(name, look, flat_side):
    w, h = H if flat_side else V
    # Three in a row, so what sticks out of one piece carries on into the next. The middle one is kept.
    big = Image.new("RGBA", (w * K * (3 if flat_side else 1), h * K * (1 if flat_side else 3)))
    pen = ImageDraw.Draw(big)
    art = Image.open(GAME / f"fence-post-{name}.png").convert("RGBA").resize((POST_W * K, POST_H * K), Image.LANCZOS)
    fill, line = COLORS[name]
    fates = LOOKS[look]
    step = H_STEP if flat_side else V_STEP
    if look != "down":
        for i in range(-1, POSTS * 3 + 1):
            if fates[i % POSTS] == "stump":
                continue
            for off in (-5, 4):
                a, b = i * step - 1, (i + 1) * step + 1
                box = (a, H_LINE + off - 3, b, H_LINE + off + 3) if flat_side else (w / 2 + off - 3, a, w / 2 + off + 3, b)
                pen.rectangle([v * K for v in box], fill=fill)
                # Only the long edges are inked, so the joints don't show.
                x0, y0, x1, y1 = (v * K for v in box)
                for edge in ([(x0, y0), (x1, y0)], [(x0, y1), (x1, y1)]) if flat_side else ([(x0, y0), (x0, y1)], [(x1, y0), (x1, y1)]):
                    pen.line(edge, fill=line, width=K + 2)
    for i in range(POSTS * 3):
        fate = fates[i % POSTS]
        x, y = ((i + 0.5) * step, H_LINE) if flat_side else (w / 2, (i + 0.5) * step)
        foot = y + (4 if flat_side else 11)
        part = art
        if fate == "stump":
            part = art.crop((0, round(art.height * 0.66), art.width, art.height))
        elif fate == "flat":
            part = art.rotate(78, expand=True, resample=Image.BICUBIC)
        elif fate != "up":
            part = art.rotate(-fate, expand=True, resample=Image.BICUBIC)
        big.alpha_composite(part, (max(0, round(x * K - part.width / 2)), max(0, round(foot * K - part.height))))
    x, y = (w * K, 0) if flat_side else (0, h * K)
    big.crop((x, y, x + w * K, y + h * K)).save(GAME / f"walls/{name}-{'h' if flat_side else 'v'}-{look}.webp", quality=88)


for name in COLORS:
    for look in LOOKS:
        draw(name, look, True)
        draw(name, look, False)
