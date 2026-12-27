import type { ImageSourcePropType } from 'react-native';
import type { MonsterKind } from '../game/monsters';
import type { HeroId } from './types';

export type ActorId = HeroId | MonsterKind;
export type ActorAction = 'idle' | 'walk' | 'chop' | 'attack';

/** Sheets drawn by scripts/animate-characters.py, and scripts/build-monsters.py for the goblin and the giant, and scripts/build-foes.py for the later ones: one row per action, eight frames across. */
export const ACTOR_SHEET: Record<ActorId, ImageSourcePropType> = {
  pip: require('../../assets/game/anim/pip.webp') as ImageSourcePropType,
  mira: require('../../assets/game/anim/mira.webp') as ImageSourcePropType,
  blink: require('../../assets/game/anim/blink.webp') as ImageSourcePropType,
  nana: require('../../assets/game/anim/nana.webp') as ImageSourcePropType,
  troll: require('../../assets/game/anim/troll.webp') as ImageSourcePropType,
  goblin: require('../../assets/game/anim/goblin.webp') as ImageSourcePropType,
  giant: require('../../assets/game/anim/giant.webp') as ImageSourcePropType,
  kobold: require('../../assets/game/anim/kobold.webp') as ImageSourcePropType,
  imp: require('../../assets/game/anim/imp.webp') as ImageSourcePropType,
  slime: require('../../assets/game/anim/slime.webp') as ImageSourcePropType,
  slimelet: require('../../assets/game/anim/slime.webp') as ImageSourcePropType,
  wisp: require('../../assets/game/anim/wisp.webp') as ImageSourcePropType,
  hobgoblin: require('../../assets/game/anim/hobgoblin.webp') as ImageSourcePropType,
  wolf: require('../../assets/game/anim/wolf.webp') as ImageSourcePropType,
  shaman: require('../../assets/game/anim/shaman.webp') as ImageSourcePropType,
};

/** The heroes with the keeper's sword in their hand, laid out like their other sheet. Made by scripts/animate-characters.py --sword. */
export const SWORD_SHEET: Record<HeroId, ImageSourcePropType> = {
  pip: require('../../assets/game/anim/pip-sword.webp') as ImageSourcePropType,
  mira: require('../../assets/game/anim/mira-sword.webp') as ImageSourcePropType,
  blink: require('../../assets/game/anim/blink-sword.webp') as ImageSourcePropType,
  nana: require('../../assets/game/anim/nana-sword.webp') as ImageSourcePropType,
};

/**
 * Where the hand round the hilt is on those, as shares of the hero's box the way they are painted, how many degrees the point
 * leans to the right, and how long the sword is. The same script prints these.
 */
export const SWORD_HOLD: Record<HeroId, { x: number; y: number; lean: number; long: number }> = {
  pip: { x: 0.26, y: 0.589, lean: -12, long: 0.521 },
  mira: { x: 0.732, y: 0.521, lean: 14, long: 0.521 },
  blink: { x: 0.253, y: 0.518, lean: -10, long: 0.479 },
  nana: { x: 0.744, y: 0.404, lean: 14, long: 0.391 },
};

/** Which way each painting holds its weapon: 1 is right. */
export const ACTOR_FACE: Record<ActorId, 1 | -1> = {
  pip: -1, mira: 1, blink: -1, nana: 1,
  troll: 1, goblin: 1, giant: 1, kobold: 1, imp: 1, slime: 1, slimelet: 1, wisp: 1, hobgoblin: 1, wolf: 1, shaman: 1,
};

/** For the red markers. */
export const MONSTER_FACE: Record<MonsterKind, ImageSourcePropType> = {
  troll: require('../../assets/game/troll.png') as ImageSourcePropType,
  goblin: require('../../assets/game/anim/goblin-face.webp') as ImageSourcePropType,
  giant: require('../../assets/game/anim/giant-face.webp') as ImageSourcePropType,
  kobold: require('../../assets/game/anim/kobold-face.webp') as ImageSourcePropType,
  imp: require('../../assets/game/anim/imp-face.webp') as ImageSourcePropType,
  slime: require('../../assets/game/anim/slime-face.webp') as ImageSourcePropType,
  slimelet: require('../../assets/game/anim/slime-face.webp') as ImageSourcePropType,
  wisp: require('../../assets/game/anim/wisp-face.webp') as ImageSourcePropType,
  hobgoblin: require('../../assets/game/anim/hobgoblin-face.webp') as ImageSourcePropType,
  wolf: require('../../assets/game/anim/wolf-face.webp') as ImageSourcePropType,
  shaman: require('../../assets/game/anim/shaman-face.webp') as ImageSourcePropType,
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
