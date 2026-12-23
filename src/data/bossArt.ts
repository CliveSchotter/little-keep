import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from '../game/spells';
import type { BossMoveId } from './miniGames';

/** Drawn by scripts/build-golem.py: a sheet of six frames across, in the rows idle, one fist, both fists, and single poses. */
export const GOLEM_SHEET = require('../../assets/game/boss/golem.webp') as ImageSourcePropType;
export const GOLEM_COLS = 6;
export const GOLEM_ROWS = 4;
/** The first cell of each act, how many it has, and how long it takes. One that lasts 0 ms holds still. */
export const GOLEM_ACTS = {
  idle: { from: 0, frames: 6, ms: 2600, loop: true },
  smash: { from: 6, frames: 6, ms: 900, loop: false },
  quake: { from: 12, frames: 6, ms: 1100, loop: false },
  hurt: { from: 18, frames: 1, ms: 0, loop: false },
  skin: { from: 19, frames: 1, ms: 0, loop: false },
  tired: { from: 20, frames: 1, ms: 0, loop: false },
  sit: { from: 21, frames: 1, ms: 0, loop: false },
  asleep: { from: 22, frames: 1, ms: 0, loop: false },
  wave: { from: 23, frames: 1, ms: 0, loop: false },
} as const;
export type GolemAct = keyof typeof GOLEM_ACTS;

export const ARENA_ART = require('../../assets/game/boss/arena.webp') as ImageSourcePropType;

/** Two rows of six-sided dice, 1 to 6: bone for the heroes and red for the boss. */
export const DICE_SHEET = require('../../assets/game/boss/dice.webp') as ImageSourcePropType;

export const SPARK_ART = require('../../assets/game/boss/spark.webp') as ImageSourcePropType;
export const MOVE_ART: Record<MoveId, ImageSourcePropType> = {
  attack: require('../../assets/game/boss/sword.webp') as ImageSourcePropType,
  fire: require('../../assets/game/boss/fire.webp') as ImageSourcePropType,
  shield: require('../../assets/game/boss/shield.webp') as ImageSourcePropType,
  heal: require('../../assets/game/boss/heart.webp') as ImageSourcePropType,
};
export const BOSS_MOVE_ART: Record<BossMoveId, ImageSourcePropType> = {
  fist: require('../../assets/game/boss/fist.webp') as ImageSourcePropType,
  rocks: require('../../assets/game/boss/rocks.webp') as ImageSourcePropType,
  skin: require('../../assets/game/boss/armour.webp') as ImageSourcePropType,
  quake: require('../../assets/game/boss/quake.webp') as ImageSourcePropType,
};
