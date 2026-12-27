"""Cuts the game's sounds (assets/game/sound) out of free recordings. Everything here is CC0, free for any use.

python3 scripts/build-sounds.py <folder with the downloads>      needs numpy, and ffmpeg

Save the downloads in one folder under these names:
  axe.mp3    https://freesound.org/s/419928/  Chopping wood, by 14FPanskaSilovsky_Petr
  tree.ogg   https://opengameart.org/content/tree-chop-fall-thud  by kheetor
  gold.wav   https://opengameart.org/content/sack-of-gold  by Amarikah
  work.mp3   https://freesound.org/s/673083/  Woodworking, by Lukeo135
  horn.mp3   https://freesound.org/s/512490/  Distant War Horn, by DeVern
  camp.mp3   https://opengameart.org/content/medieval-exploration  by RandomMind
The Freesound files are the site's own mp3 previews, which need no account.
"""
import os
import subprocess
import sys

import numpy as np

IN = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'game', 'sound')
SR = 44100


def load(name, a=0.0, b=None, rate=1.0):
    """`rate` under 1 plays it slower and deeper."""
    slow = f'aresample={SR},asetrate={int(SR * rate)},aresample={SR}'
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', os.path.join(IN, name), '-af', slow, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True,
    ).stdout
    x = np.frombuffer(raw, np.float32).copy()
    return x[int(a * SR):int(b * SR) if b else None]


def fade(x, start=0.004, end=0.1):
    x = x.copy()
    n, m = int(start * SR), min(int(end * SR), len(x))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 2
    return x


def save(name, x, peak=0.85, kbps=96):
    x = x * peak / np.abs(x).max()
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
         '-b:a', f'{kbps}k', '-map_metadata', '-1', os.path.join(OUT, f'{name}.mp3')],
        input=x.astype(np.float32).tobytes(), check=True,
    )
    print(name, round(len(x) / SR, 2), 's')


# One heavy blow, slowed so the axe sounds big.
axe = load('axe.mp3', rate=0.8)
at = 4.25 / 0.8
save('chop', fade(axe[int((at - 0.03) * SR):int((at + 0.75) * SR)], 0.002, 0.35))

# The last blow and the landing. Most of the creak between them goes, because a tree falls in half a second here.
tree = load('tree.ogg', rate=0.8)
crack, land = fade(tree[:int(0.5 * SR)], 0.004, 0.3), fade(tree[int(1.66 * SR):], 0.12, 0.3) * 3
fall = np.zeros(int(0.28 * SR) + len(land), np.float32)
fall[:len(crack)] += crack
fall[int(0.28 * SR):] += land
save('fall', fall)

# The whole bag for paying and storing, and its jingle for a coin picked up.
save('coins', fade(load('gold.wav', 0.1)))
save('coin', fade(load('gold.wav', 0.88, 1.5), 0.004, 0.25))

save('build', fade(load('work.mp3', 1.1, 7.0), 0.01, 0.2))
save('horn', fade(load('horn.mp3', 0, 7.5), 0.02, 1))

# The whole tune. It ends by itself, so it can simply start again.
save('camp', fade(load('camp.mp3', 1.0, 233), 0.05, 1), peak=0.8, kbps=72)
