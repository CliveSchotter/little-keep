import { Asset } from 'expo-asset';
import { CAMP_TUNE, SOUNDS, TUNE_FADE_MS, type SoundName } from '../data/sounds';
import { soundReady } from '../game/sounds';
import { audioContext } from './webAudio';

let ctx: AudioContext | null = null;
const buffers: Partial<Record<SoundName, AudioBuffer>> = {};
const going = new Set<AudioBufferSourceNode>();
const last: Partial<Record<SoundName, number>> = {};
let tuneGain: GainNode | null = null;
let wanted = false;

async function load(file: number, on: AudioContext) {
  const answer = await fetch(Asset.fromModule(file).uri);
  if (!answer.ok) throw new Error(`Sound ${answer.status}`);
  return on.decodeAudioData(await answer.arrayBuffer());
}

/** Loads the sounds, so the first chop isn't late. */
export function getSoundsReady() {
  const made = ctx ? null : audioContext();
  if (!made) return;
  ctx = made;
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    load(SOUNDS[name].file, made).then(
      (buffer) => {
        buffers[name] = buffer;
      },
      () => undefined
    );
  }
  load(CAMP_TUNE.file, made).then(
    (buffer) => {
      const source = made.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      tuneGain = made.createGain();
      tuneGain.gain.value = 0;
      source.connect(tuneGain).connect(made.destination);
      source.start();
      setTune(wanted);
    },
    () => undefined
  );
}

export function playSound(name: SoundName) {
  const buffer = buffers[name];
  const now = Date.now();
  // While the browser holds the sound back, starts would pile up and all go off at the first tap.
  if (!ctx || ctx.state !== 'running' || !buffer || !soundReady(name, last[name], now)) return;
  last[name] = now;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = SOUNDS[name].volume;
  source.connect(gain).connect(ctx.destination);
  going.add(source);
  source.onended = () => going.delete(source);
  source.start();
}

export function stopSounds() {
  for (const source of going) source.stop();
  going.clear();
}

/** Brings the camp's tune in or lets it fade away. */
export function setTune(on: boolean) {
  wanted = on;
  if (!ctx || !tuneGain) return;
  const { gain } = tuneGain;
  const t = ctx.currentTime;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(on ? CAMP_TUNE.volume : 0, t, TUNE_FADE_MS / 4000);
}
