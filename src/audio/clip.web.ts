import { Asset } from 'expo-asset';
import { audioContext } from './webAudio';

/** Clips that are loaded, still as mp3. Unpacked they are ten times as big, so that waits until one plays. */
const ready = new Map<number, ArrayBuffer>();
let source: AudioBufferSourceNode | null = null;
/** Goes up with every start and stop, so a clip that was still loading knows it is no longer wanted. */
let turn = 0;
/** A tap has just asked for sound, and the browser's answer isn't in yet. */
let asking = false;
/** A yes comes at once. One that comes later belongs to a later tap. */
const ANSWER_MS = 1000;

async function load(clip: number) {
  const had = ready.get(clip);
  if (had) return had;
  const answer = await fetch(Asset.fromModule(clip).uri);
  if (!answer.ok) throw new Error(`Clip ${answer.status}`);
  const bytes = await answer.arrayBuffer();
  ready.set(clip, bytes);
  return bytes;
}

export async function getClipsReady(clips: number[]) {
  // One that fails is tried again when it plays.
  for (const clip of clips) await load(clip).catch(() => undefined);
}

/** False while the browser would keep a clip silent that starts without a tap. */
export function clipsAwake() {
  return asking || audioContext()?.state === 'running';
}

/** Lets clips start by themselves later. Only works during a tap. */
export function wakeClips() {
  const ctx = audioContext();
  if (!ctx || ctx.state === 'running') return;
  // The answer comes a moment later, and what the tap opens asks at once.
  asking = true;
  const answered = () => {
    asking = false;
  };
  ctx.resume().then(answered, answered);
  setTimeout(answered, ANSWER_MS);
}

let listening = false;

/** For a clip that can't start in a tap, such as a line in a scene: touches anywhere wake the clips. */
export function wakeClipsOnTouch() {
  if (listening) return;
  listening = true;
  audioContext();
  document.addEventListener('visibilitychange', () => document.hidden && stopClip());
}

/** Plays a clip from its start, and stops the one before it. Call it during a tap, or once clipsAwake. */
export function playClip(clip: number) {
  stopClip();
  const ctx = audioContext();
  if (ctx) start(ctx, clip, turn).catch(() => undefined); // The words are on the screen either way.
}

async function start(ctx: AudioContext, clip: number, mine: number) {
  if (ctx.state !== 'running') {
    const asked = Date.now();
    await ctx.resume();
    if (Date.now() - asked > ANSWER_MS) return;
  }
  // Unpacking uses up what it is given, so it gets a copy.
  const buffer = await ctx.decodeAudioData((await load(clip)).slice(0));
  if (mine !== turn) return;
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}

export function stopClip() {
  turn += 1;
  source?.stop();
  source = null;
}
