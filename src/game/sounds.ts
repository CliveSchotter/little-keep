import type { SoundName } from '../data/sounds';
import type { Foe } from './combat';
import { raidsOut } from './raids';

/** The least time between two of the same sound. Coins and small pines come in handfuls. */
export const SOUND_GAP_MS: Record<SoundName, number> = { chop: 150, fall: 450, coin: 500, coins: 1500, build: 1500, horn: 5000, stoneRumble: 3000, stoneRing: 2000, stoneFanfare: 4000 };

export function soundReady(name: SoundName, last: number | undefined, now: number): boolean {
  return last === undefined || now - last >= SOUND_GAP_MS[name];
}

type Moment = { music: boolean; started: boolean; playing: string | null; scene: string | null; foes: Foe[] };

/** The camp's tune rests during a raid, a quest and a scene. */
export function tuneOn(s: Moment): boolean {
  return s.music && s.started && !s.playing && !s.scene && raidsOut(s.foes).size === 0;
}
