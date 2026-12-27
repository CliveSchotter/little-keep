"""Makes the three sounds of the dragon stone scene, worked out here from sine waves and noise, so they belong to no recording.

  python3 scripts/build-scene-sounds.py [out folder]     (needs numpy, scipy and ffmpeg)

  stone-rumble.mp3   the ground shaking as the stone comes up
  stone-ring.mp3     the sword sliding out of the stone
  stone-fanfare.mp3  horns, when the sword is free and the name lights up
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "assets/game/sound"
rng = np.random.default_rng(4)


def band(sound, lo, hi):
    return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), sound)


def room(sound, wet=0.25):
    """A few soft echoes, so it doesn't sound like it was made in a box."""
    out = np.concatenate([sound, np.zeros(SR)])
    for delay, gain in ((0.031, 0.5), (0.057, 0.38), (0.093, 0.3), (0.151, 0.22), (0.233, 0.15), (0.347, 0.1)):
        d = int(delay * SR)
        out[d:] += wet * gain * np.concatenate([sound, np.zeros(SR)])[:len(out) - d]
    return out


def save(name, sound, peak=0.8):
    sound = sound / np.abs(sound).max() * peak
    fade = int(0.03 * SR)
    sound[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        wavfile.write(wav.name, SR, (sound * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-ac", "1", "-b:a", "96k", str(OUT / f"{name}.mp3")], check=True)
    print(name, round(len(sound) / SR, 2), "s")


def rumble(seconds=3.4):
    """Low shaking that a phone's small speaker can still play, with stones knocking in it."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    swell = np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 0.7
    low = band(rng.standard_normal(n), 70, 240) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t))
    grit = band(rng.standard_normal(n), 300, 900) * 0.18
    out = (low + grit) * swell
    for at in np.arange(0.3, seconds - 0.5, 0.27):
        i = int((at + rng.uniform(0, 0.12)) * SR)
        knock = band(rng.standard_normal(int(0.09 * SR)), 180, 1400) * np.exp(-np.arange(int(0.09 * SR)) / (0.018 * SR))
        out[i:i + len(knock)] += knock * rng.uniform(0.5, 1.1) * swell[i]
    return room(out, 0.2)


def ring(seconds=1.5):
    """Steel on stone: a short scrape, then the blade ringing."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    scrape = band(rng.standard_normal(n), 2500, 9000) * np.exp(-((t - 0.16) / 0.11) ** 2) * 0.5
    bell = sum(a * np.sin(2 * np.pi * f * (1 + 0.004 * np.exp(-t * 6)) * t) * np.exp(-t * d)
               for f, a, d in ((1870, 1.0, 3.2), (2790, 0.7, 3.8), (3940, 0.5, 4.6), (5230, 0.36, 5.4), (6890, 0.22, 6.5)))
    bell *= np.clip((t - 0.2) / 0.05, 0, 1)
    return room(scrape + bell * 0.5, 0.3)


def horn(freq, seconds, loud=1.0):
    """One brass note: bright as it starts, then rounder, with a slow tremble."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    bright = 0.55 + 0.45 * np.exp(-t * 5)
    wobble = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.3, 0, 1)
    phase = 2 * np.pi * freq * np.cumsum(wobble) / SR
    tone = sum(np.sin(k * phase) * bright ** (k - 1) / k ** 0.9 for k in range(1, 9) if k * freq < 9000)
    shape = np.clip(t / 0.035, 0, 1) * np.clip((seconds - t) / 0.09, 0, 1) * (0.82 + 0.18 * np.exp(-t * 3))
    return tone * shape * loud


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


def fanfare():
    """Three quick calls, a climb, and a long bright chord in C."""
    tune = [(0.0, 67, 0.13, 0.8), (0.15, 67, 0.13, 0.8), (0.3, 67, 0.13, 0.85), (0.45, 72, 0.5, 1.0), (0.95, 76, 0.24, 0.9),
            (1.2, 79, 0.24, 0.95), (1.45, 84, 2.2, 1.0),
            # the chord under the last note, and a low horn under the climb
            (1.45, 79, 2.2, 0.55), (1.45, 76, 2.2, 0.5), (1.45, 72, 2.2, 0.5), (1.45, 60, 2.2, 0.55), (1.45, 48, 2.2, 0.5),
            (0.45, 60, 0.5, 0.45), (0.95, 55, 0.5, 0.45)]
    out = np.zeros(int(4.0 * SR))
    for at, n, seconds, loud in tune:
        i = int(at * SR)
        h = horn(note(n), seconds, loud)
        out[i:i + len(h)] += h
    # A drum under the first call and the chord.
    for at in (0.0, 0.45, 1.45):
        i = int(at * SR)
        t = np.arange(int(0.5 * SR)) / SR
        out[i:i + len(t)] += 1.6 * np.sin(2 * np.pi * (95 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
    # Its last second dies away.
    end = int(3.65 * SR)
    out[end - SR:end] *= np.linspace(1, 0, SR) ** 1.5
    return room(band(out[:end], 90, 7000), 0.35)


OUT.mkdir(parents=True, exist_ok=True)
save("stone-rumble", rumble())
save("stone-ring", ring(), 0.6)
save("stone-fanfare", fanfare())
