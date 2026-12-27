import { LEVELS } from '../data/campaign';
import type { QuestId } from '../data/types';
import { levelsCleared, type ProgressSnap } from './progress';

/** A level ending that is watched on the field before its story card. */
export type SceneId = 'stone';

/** The map whose ending each scene is. */
export const SCENE_AFTER: Partial<Record<number, SceneId>> = { 4: 'stone' };

/** The size of the dragon stone's whole picture, in % of the world. Where it stands is part of the map's `Land`. */
export const STONE = { w: 4, h: 5.86 };

/** Seconds into the stone scene. Old Quill's lines are in src/data/sceneLines.json. */
export const STONE_SCENE = {
  rumble: 0,
  rise: [2.2, 5.6],
  line1: [3, 6.6],
  close: [6.8, 7.4],
  moss: [7.6, 8.8],
  light: [9.6, 11.2],
  line2: [9.4, 13.6],
  wide: [12.8, 14],
  name: [14, 16.6],
  dusk: 17,
  end: 20.6,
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
