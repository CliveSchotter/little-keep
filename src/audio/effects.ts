import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { CAMP_TUNE, SOUNDS, TUNE_FADE_MS, type SoundName } from '../data/sounds';
import { soundReady } from '../game/sounds';

const players: Partial<Record<SoundName, AudioPlayer>> = {};
const last: Partial<Record<SoundName, number>> = {};
let tune: AudioPlayer | null = null;
let fading: ReturnType<typeof setInterval> | undefined;

/** Loads the sounds, so the first chop isn't late. */
export function getSoundsReady() {
  if (tune) return;
  // A phone on silent stays silent, and the player's own music goes on.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    const player = createAudioPlayer(SOUNDS[name].file);
    player.volume = SOUNDS[name].volume;
    players[name] = player;
  }
  tune = createAudioPlayer(CAMP_TUNE.file);
  tune.loop = true;
  tune.volume = 0;
}

export function playSound(name: SoundName) {
  const player = players[name];
  const now = Date.now();
  if (!player || !soundReady(name, last[name], now)) return;
  last[name] = now;
  player.seekTo(0).catch(() => undefined);
  player.play();
}

export function stopSounds() {
  for (const player of Object.values(players)) player.pause();
}

/** Brings the camp's tune in or lets it fade away. It goes on where it left off. */
export function setTune(on: boolean) {
  if (!tune) return;
  const player = tune;
  clearInterval(fading);
  if (on) player.play();
  const step = (CAMP_TUNE.volume * 60) / TUNE_FADE_MS;
  fading = setInterval(() => {
    player.volume = Math.max(0, Math.min(CAMP_TUNE.volume, player.volume + (on ? step : -step)));
    if (on ? player.volume < CAMP_TUNE.volume : player.volume > 0) return;
    clearInterval(fading);
    if (!on) player.pause();
  }, 60);
}
