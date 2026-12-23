import { Asset } from 'expo-asset';

/** One element for every clip: after a tap has started it once, iPhone browsers let it start again. */
let audio: HTMLAudioElement | null = null;
/** Clips that are loaded, as blob links. Safari won't stream from a server that can't send part of a file. */
const ready = new Map<number, string>();

export async function getClipsReady(clips: number[]) {
  for (const clip of clips) {
    if (ready.has(clip)) continue;
    try {
      const answer = await fetch(Asset.fromModule(clip).uri);
      if (answer.ok) ready.set(clip, URL.createObjectURL(await answer.blob()));
    } catch {
      // Not loaded, so playClip uses the file's own address.
    }
  }
}

/** A tenth of a second of silence, as an mp3 like the clips. */
const HUSH =
  'data:audio/mpeg;base64,//tQxAADwAABpAAAACAAADSAAAAETEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsRdg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tSxKGDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+1LEoYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7UsShg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

/** A tap has started the element, so it may start by itself from now on. */
let awake = false;

function element() {
  if (!audio) {
    audio = new Audio();
    document.addEventListener('visibilitychange', () => document.hidden && stopClip());
  }
  return audio;
}

function start(src: string) {
  const el = element();
  el.src = src;
  el.play().then(
    () => {
      awake = true;
    },
    (why: DOMException) => {
      // Refused without a tap, or stopped before it began. The words are on the screen either way.
      if (why.name === 'NotAllowedError') awake = false;
    }
  );
}

/** False while the browser would keep a clip silent that starts without a tap. */
export function clipsAwake() {
  return awake;
}

/** Starts the element on silence, so clips can start by themselves later. Only works during a tap. */
export function wakeClips() {
  if (awake) return;
  start(HUSH);
  // The answer comes a moment later, and what the tap opens asks at once. A refusal still sets it back.
  awake = true;
}

let listening = false;

/**
 * For a clip that can't start in a tap, such as a line in a scene: touches anywhere wake the clips. It goes on listening,
 * because a drag doesn't count as a tap, and the first touch of a game is often on the joystick.
 */
export function wakeClipsOnTouch() {
  if (listening) return;
  listening = true;
  for (const kind of ['touchend', 'click'] as const) {
    document.addEventListener(kind, () => !awake && !playing() && start(HUSH), true);
  }
}

const playing = () => Boolean(audio && !audio.paused);

/** Plays a clip from its start, and stops the one before it. Call it during a tap, or once clipsAwake. */
export function playClip(clip: number) {
  start(ready.get(clip) ?? Asset.fromModule(clip).uri);
}

export function stopClip() {
  audio?.pause();
}
