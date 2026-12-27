"""Records Old Quill's tales from src/data/quillTales.json, and what he says in the ending scenes from
src/data/sceneLines.json, and about the cards in trees from src/data/findLines.json, into assets/game/voice, over a soft lute.

  python3 scripts/build-quill-voice.py --model model.onnx --voices voices [--out assets/game/voice] [clip ...]

Needs ffmpeg and `pip install kokoro-onnx numpy scipy soundfile pedalboard`.
The voice is Kokoro-82M v1.0 (Apache-2.0), a mix of its voices `am_santa` and `am_michael`, made a little lower and
rougher. `--model` is `model_quantized.onnx` from onnx-community/Kokoro-82M-v1.0-ONNX, and `--voices` the `voices`
folder of the npm package kokoro-js 1.2.1. The lute is worked out here, so it belongs to no other recording.

After changing what Quill says in src/data/miniGames.ts, change quillTales.json too and record those clips again.
"""
import argparse
import json
import re
import subprocess
import tempfile
import zlib
from pathlib import Path

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx.tokenizer import Tokenizer
from pedalboard import Compressor, HighpassFilter, Limiter, LowShelfFilter, Pedalboard, Reverb
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = Path(__file__).resolve().parent.parent
SR = 24000
MIX = {"am_santa": 0.65, "am_michael": 0.35}
SPEED = 0.98
PITCH = 0.88
ROUGH = 0.25
PAUSE = 0.5
# Seconds of lute before he speaks. A line about the die waits until it has stopped rolling (ROLL_MS in DieRoll.tsx).
LEAD_TALE, LEAD_DIE = 0.9, 1.35
# A line in a scene is timed by the scene (SCENE_LEAD in src/data/quillVoice.ts), so it starts almost at once.
LEAD_SCENE = 0.5
BARS = [
    [38, 57, 62, 65, 69, 65], [36, 55, 60, 64, 67, 64], [34, 53, 58, 62, 65, 62], [33, 52, 57, 61, 64, 61],
    [38, 57, 62, 65, 74, 69], [43, 55, 58, 62, 67, 62], [33, 52, 57, 64, 61, 57], [38, 57, 62, 66, 69, 62],
]
STEP = 0.36

ap = argparse.ArgumentParser()
ap.add_argument("--model", required=True)
ap.add_argument("--voices", type=Path, required=True)
ap.add_argument("--out", type=Path, default=ROOT / "assets/game/voice")
ap.add_argument("clips", nargs="*")
args = ap.parse_args()

tokenizer = Tokenizer()
session = ort.InferenceSession(args.model)
style = sum(w * np.fromfile(args.voices / f"{n}.bin", np.float32).reshape(-1, 1, 256) for n, w in MIX.items())


def say(text):
    tokens = tokenizer.tokenize(tokenizer.phonemize(text, "en-us"))
    out = session.run(None, {
        "input_ids": np.array([[0, *tokens, 0]], np.int64),
        "style": style[len(tokens)],
        "speed": np.array([SPEED / PITCH], np.float32),
    })[0]
    sound = np.asarray(out).squeeze()
    loud = np.flatnonzero(np.abs(sound) > 0.012)
    sound = sound[max(0, loud[0] - 600):loud[-1] + 1800]
    # Played slower, so it is lower and has a bigger chest.
    return np.interp(np.arange(0, len(sound) - 1, PITCH), np.arange(len(sound)), sound)


def age(sound, rng):
    """A slight shake and some gravel."""
    n = len(sound)
    t = np.arange(n) / SR
    knots = np.arange(0, t[-1] + 0.2, 0.08)
    shake = np.interp(t, knots, rng.normal(size=len(knots)))
    sound = np.interp(np.arange(n) + (np.sin(2 * np.pi * 5.1 * t) * 2.2 + shake * 2) * ROUGH, np.arange(n), sound)
    grit = sosfilt(butter(2, [25, 70], "band", fs=SR, output="sos"), rng.normal(size=n))
    sound = sound * (1 + 0.38 * ROUGH * np.clip(grit / grit.std(), -2, 2))
    drive = 1 + 3 * ROUGH
    return 0.7 * sound + 0.39 * np.tanh(sound * drive) / drive


def pluck(note, seconds, rng):
    """One string, by Karplus and Strong."""
    period = SR / (440 * 2 ** ((note - 69) / 12)) - 0.5
    size = int(period)
    part = period - size
    n = int(seconds * SR)
    burst = rng.uniform(-1, 1, size)
    burst = np.convolve(np.r_[burst, burst], np.ones(5) / 5, "same")[:size]
    y = np.zeros(n)
    y[:size] = burst - np.roll(burst, size // 5)
    for i in range(size + 2, n):
        y[i] += 0.996 * (0.5 * (1 - part) * y[i - size] + 0.5 * y[i - size - 1] + 0.5 * part * y[i - size - 2])
    y[-2400:] *= np.linspace(1, 0, 2400)
    return y


def lute(seconds, rng):
    """Plays until `seconds`, then lets a last chord ring."""
    out = np.zeros(int((seconds + 2.6) * SR))
    strings = {}

    def add(note, at, loud):
        if note not in strings:
            strings[note] = pluck(note, 2.6, rng)
        i = int(at * SR)
        out[i:i + len(strings[note])] += strings[note][:len(out) - i] * loud

    steps = max(1, round(seconds / STEP))
    for k in range(steps):
        add(BARS[k // 6 % 8][k % 6], k * STEP + rng.uniform(0, 0.018), (1 if k % 6 == 0 else 0.62) * rng.uniform(0.85, 1.1))
    for j, note in enumerate([38, 50, 57, 62, 66]):
        add(note, steps * STEP + j * 0.05, 0.7)
    out[-12000:] *= np.linspace(1, 0, 12000)
    out = sosfilt(butter(2, [70, 4200], "band", fs=SR, output="sos"), out)
    return out / np.abs(out).max()


def level(sound):
    return sound * 0.13 / np.sqrt((sound[np.abs(sound) > 0.02] ** 2).mean())


def record(clip, text):
    rng = np.random.default_rng(zlib.crc32(clip.encode()))
    parts = []
    for sentence in re.split(r"(?<=[.!?:])\s+", text):
        parts += [age(say(sentence), rng), np.zeros(int(PAUSE * SR))]
    voice = level(np.concatenate(parts[:-1])).astype(np.float32)
    voice = level(Pedalboard([HighpassFilter(65), LowShelfFilter(180, 2), Compressor(-20, 2.2, 5, 120)])(voice, SR))
    lead = int((LEAD_SCENE if clip.startswith("scene-") or clip == "find" else LEAD_DIE if "-" in clip else LEAD_TALE) * SR)
    music = lute((lead + len(voice)) / SR + 0.3, rng)
    talking = np.zeros(len(music))
    talking[lead - 4000:lead + len(voice)] = 1
    fade = np.hanning(12000)
    music *= 0.125 - 0.058 * fftconvolve(talking, fade / fade.sum(), "same")
    music[lead:lead + len(voice)] += voice
    sound = Pedalboard([Reverb(room_size=0.22, wet_level=0.07, dry_level=0.95), Limiter(-3, 120)])(music.astype(np.float32), SR)
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, sound * 0.8, SR, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-ar", "44100", "-b:a", "64k", args.out / f"{clip}.mp3"], check=True)
    print(clip, round(len(sound) / SR, 1), "s", flush=True)


tales = {**json.loads((ROOT / "src/data/quillTales.json").read_text()), **json.loads((ROOT / "src/data/sceneLines.json").read_text()), **json.loads((ROOT / "src/data/findLines.json").read_text())}
for clip in args.clips or tales:
    record(clip, tales[clip])
