"""Recolours the three pines for the colder maps.

  python3 scripts/build-seasons.py      (needs Pillow and numpy)

Reads assets/game/pine*.png and writes assets/game/pines/<season>-<look>.webp. The trunk keeps its colour.
Look 0 and 1 are the small pines, 2 the big bright one, as in `PINE_ART` in src/components/Forest.tsx.
"""
from pathlib import Path

import numpy as np
from PIL import Image

GAME = Path(__file__).resolve().parent.parent / "assets/game"
OUT = GAME / "pines"
# For each look, the leaf colour in the shade and in the light.
SEASONS = {
    "gold": [((38, 74, 30), (142, 164, 62)), ((22, 62, 38), (72, 132, 66)), ((122, 82, 18), (250, 206, 82))],
    "autumn": [((104, 46, 16), (226, 128, 48)), ((86, 62, 20), (196, 158, 62)), ((128, 34, 18), (240, 104, 52))],
    "frost": [((26, 74, 82), (128, 184, 180)), ((18, 58, 72), (88, 150, 158)), ((48, 104, 108), (196, 232, 226))],
    "snow": [((40, 82, 92), (150, 190, 196)), ((28, 66, 80), (112, 160, 172)), ((58, 104, 108), (178, 212, 212))],
}
# How much snow lies on the branches.
SNOW = {"frost": 0.35, "snow": 0.95}


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


OUT.mkdir(exist_ok=True)
for look, name in enumerate(("pine", "pine-deep", "pine-light")):
    art = Image.open(GAME / f"{name}.png").convert("RGBA").resize((310, 577), Image.LANCZOS)
    px = np.asarray(art).astype(np.float32)
    rgb, alpha = px[..., :3], px[..., 3:]
    leaf = smooth(rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]), 0, 14)[..., None]
    light = rgb.max(-1)
    solid = light[(alpha[..., 0] > 200) & (leaf[..., 0] > 0.5)]
    lo, hi = np.percentile(solid, (4, 97))
    t = np.clip((light - lo) / (hi - lo), 0, 1)
    ink = smooth(light, 20, lo + 12)[..., None]
    # Snow settles where the light does: the upper side of each layer of branches.
    lit = np.asarray(Image.fromarray((t * 255).astype(np.uint8)).resize((62, 115), Image.BOX).resize((310, 577), Image.BICUBIC)) / 255
    for season, colours in SEASONS.items():
        dark, bright = (np.array(c, np.float32) for c in colours[look])
        painted = dark + (bright - dark) * t[..., None]
        painted = rgb + (painted - rgb) * ink
        if season in SNOW:
            white = np.array((214, 228, 240), np.float32) + 34 * (t[..., None] - 0.5)
            painted = painted + (white - painted) * (smooth(lit, 0.38, 0.62) * SNOW[season])[..., None] * ink
        out = np.concatenate([rgb + (painted - rgb) * leaf, alpha], -1)
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA").save(OUT / f"{season}-{look}.webp", quality=88)
