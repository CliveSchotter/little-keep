/** Cut from free recordings by scripts/build-sounds.py, which also says where each one comes from. */
export const SOUNDS = {
  chop: { file: require('../../assets/game/sound/chop.mp3') as number, volume: 0.8 },
  fall: { file: require('../../assets/game/sound/fall.mp3') as number, volume: 0.9 },
  coin: { file: require('../../assets/game/sound/coin.mp3') as number, volume: 0.45 },
  coins: { file: require('../../assets/game/sound/coins.mp3') as number, volume: 0.7 },
  build: { file: require('../../assets/game/sound/build.mp3') as number, volume: 1 },
  horn: { file: require('../../assets/game/sound/horn.mp3') as number, volume: 0.45 },
  // The dragon stone scene. Worked out by scripts/build-scene-sounds.py, not recorded.
  stoneRumble: { file: require('../../assets/game/sound/stone-rumble.mp3') as number, volume: 0.9 },
  stoneRing: { file: require('../../assets/game/sound/stone-ring.mp3') as number, volume: 0.5 },
  stoneFanfare: { file: require('../../assets/game/sound/stone-fanfare.mp3') as number, volume: 0.7 },
};
export type SoundName = keyof typeof SOUNDS;

export const CAMP_TUNE = { file: require('../../assets/game/sound/camp.mp3') as number, volume: 0.4 };
/** How long the tune takes to come and go, so a raid doesn't cut it off. */
export const TUNE_FADE_MS = 1200;
