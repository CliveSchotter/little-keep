import { LEVELS } from '../data/campaign';
import type { QuestId } from '../data/types';
import { levelsCleared, type ProgressSnap } from './progress';

/** A level ending that is watched on the field before its story card. */
export type SceneId = 'stone';

/** The map whose ending each scene is. */
export const SCENE_AFTER: Partial<Record<number, SceneId>> = { 4: 'stone' };

/**
 * The size of the dragon stone's whole picture, in % of the world: the boulder on its patch of ground, with room above
 * for the hilt of the sword. Where it stands is part of the map's `Land`.
 */
export const STONE = { w: 5, h: 6.27 };

/**
 * The keeper's sword, as shares of the stone's picture: where its own picture lies, and how far down the slit is that
 * it stands in. scripts/build-dragon-stone.py prints these.
 */
export const SWORD = { x: 0.2911, w: 0.4141, h: 0.531, slit: 0.3586 };

/** Seconds into the stone scene. Old Quill's lines are in src/data/sceneLines.json. */
export const STONE_SCENE = {
  rumble: 0.15,
  /** The stone comes up out of the ground, the sword in it. */
  rise: [1.4, 4.2],
  line1: [3, 7],
  close: [4.6, 5.4],
  /** The sword trembles, then slides up out of the stone. */
  pull: [7.2, 9.6],
  line2: [7.7, 10.5],
  /** It is free: a flash, the horns, and the dragon and the name light up. */
  flash: 9.6,
  raise: [9.6, 10.6],
  line3: [10.9, 18.8],
  /** The sword goes back into the stone, to wait there. */
  settle: [13, 13.8],
  wide: [13.9, 15.1],
  name: [15.1, 18.7],
  dusk: 19.1,
  end: 22.6,
} as const;

export type SceneState = ProgressSnap & {
  started: boolean;
  playing: QuestId | null;
  scene: SceneId | null;
  /** How many maps were won when the last ending scene was watched. */
  sceneSeenAt: number | null;
};

/** The scene that has to play now: a map with one has just been won, and its story card is still to come. */
export function sceneDue(s: SceneState): SceneId | undefined {
  if (!s.started || s.playing || s.scene) return undefined;
  if (levelsCleared(s) <= s.levelsSeen || s.sceneSeenAt === s.levelsSeen) return undefined;
  return SCENE_AFTER[LEVELS[s.levelsSeen]?.n ?? 0];
}

/** The dragon stone is out of the ground: map 4 is won, and its town not left yet. */
export function stoneStands(s: ProgressSnap): boolean {
  return s.levelsSeen === 3 && levelsCleared(s) >= 4;
}
