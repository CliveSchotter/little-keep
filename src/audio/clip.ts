import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

let player: AudioPlayer | null = null;

/** Clips are part of the app here, so there is nothing to fetch. The browser version loads them. */
export function getClipsReady(_clips: number[]) {}

/** Only a browser has to be woken by a tap before it speaks by itself. */
export function wakeClipsOnTouch() {}
export function wakeClips() {}
export function clipsAwake() {
  return true;
}

/** Plays a clip from its start, and stops the one before it. */
export function playClip(clip: number) {
  if (player) player.replace(clip);
  else {
    // A phone on silent stays silent.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    player = createAudioPlayer(clip);
  }
  player.play();
}

export function stopClip() {
  player?.pause();
}
