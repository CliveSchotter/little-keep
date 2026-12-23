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

/** Plays a clip from its start, and stops the one before it. Call it during a tap. */
export function playClip(clip: number) {
  if (!audio) {
    audio = new Audio();
    document.addEventListener('visibilitychange', () => document.hidden && stopClip());
  }
  audio.src = ready.get(clip) ?? Asset.fromModule(clip).uri;
  // Refused without a tap, or stopped before it began. The words are on the card either way.
  audio.play().catch(() => undefined);
}

export function stopClip() {
  audio?.pause();
}
