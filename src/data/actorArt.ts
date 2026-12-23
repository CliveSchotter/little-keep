import type { ImageSourcePropType } from 'react-native';
import type { MonsterKind } from '../game/monsters';
import type { HeroId } from './types';

export type ActorId = HeroId | MonsterKind;
export type ActorAction = 'idle' | 'walk' | 'chop' | 'attack';

/** Sheets drawn by scripts/animate-characters.py, and scripts/build-monsters.py for the goblin and the giant: one row per action, eight frames across. */
export const ACTOR_SHEET: Record<ActorId, ImageSourcePropType> = {
  pip: require('../../assets/game/anim/pip.webp') as ImageSourcePropType,
  mira: require('../../assets/game/anim/mira.webp') as ImageSourcePropType,
  blink: require('../../assets/game/anim/blink.webp') as ImageSourcePropType,
  nana: require('../../assets/game/anim/nana.webp') as ImageSourcePropType,
  troll: require('../../assets/game/anim/troll.webp') as ImageSourcePropType,
  goblin: require('../../assets/game/anim/goblin.webp') as ImageSourcePropType,
  giant: require('../../assets/game/anim/giant.webp') as ImageSourcePropType,
};

/** Which way each painting holds its weapon: 1 is right. */
export const ACTOR_FACE: Record<ActorId, 1 | -1> = { pip: -1, mira: 1, blink: -1, nana: 1, troll: 1, goblin: 1, giant: 1 };

/** For the red markers. */
export const MONSTER_FACE: Record<MonsterKind, ImageSourcePropType> = {
  troll: require('../../assets/game/troll.png') as ImageSourcePropType,
  goblin: require('../../assets/game/anim/goblin-face.webp') as ImageSourcePropType,
  giant: require('../../assets/game/anim/giant-face.webp') as ImageSourcePropType,
};

export const SHEET_COLS = 8;
export const ACTIONS: Record<ActorAction, { row: number; frames: number }> = {
  idle: { row: 0, frames: 6 },
  walk: { row: 1, frames: 8 },
  chop: { row: 2, frames: 6 },
  attack: { row: 3, frames: 6 },
};
export const SHEET_ROWS = Object.keys(ACTIONS).length;

/** A frame is wider and taller than the character, to leave room for a raised axe. */
export const FRAME_SCALE = 512 / 384;
export const FRAME_LEFT = 64 / 384;
export const FRAME_TOP = 112 / 384;

/** Which frame shows `elapsed` ms into an action that takes `cycleMs`. `phase` (0 to 1) starts it part way in. */
export function frameAt(action: ActorAction, elapsed: number, cycleMs: number, phase = 0): number {
  const { frames } = ACTIONS[action];
  const turn = Math.max(0, elapsed) / cycleMs + phase;
  return Math.floor((turn - Math.floor(turn)) * frames) % frames;
}
