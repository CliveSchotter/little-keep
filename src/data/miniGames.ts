import type { ImageSourcePropType } from 'react-native';
import type { QuestId } from './types';
import { siteArt } from './buildingArt';

/** Turn the path stones until a path runs from the camp to the other side. */
export type RoadRules = {
  cols: number;
  rows: number;
  /** How many stones the shortest and longest answer may use. */
  route: [number, number];
  /** What has to be picked up on the way, in any order. */
  stops: ('flour' | 'wood')[];
};

/** Ride a sled away from the trolls on three lanes. */
export type RunRules = {
  /** How long a run lasts when it goes well. */
  seconds: number;
  /** Screens per second, at the start and at the end. */
  speed: [number, number];
  /** Seconds between two rows of things in the way, at the start and at the end. A jump takes `jump` of them. */
  gap: [number, number];
  /** Chance that a row blocks two lanes and not one, at the start and at the end. */
  double: [number, number];
  /** Chance that something low lies in the free lane too, so steering is not enough. */
  low: [number, number];
  /** Chance that a row is a fallen tree across the whole road, which has to be jumped. */
  bar: [number, number];
  /** Seconds in the air. */
  jump: number;
  /** Logs on the sled. Every bump costs one, and the last one ends the run. */
  logs: number;
  /** A lost log lies on the road after every so many rows. */
  logEvery: number;
};

type Words = {
  /** What is going on, told before it starts. */
  story: string;
  how: string;
  won: string;
};

export type MiniGame = Words &
  ({ kind: 'road'; rules: RoadRules; goal: string; goalArt: ImageSourcePropType } | { kind: 'run'; rules: RunRules; lost: string });

/** Quests with a game in them. A quest that isn't here is done with one tap, as before. */
export const MINI_GAMES: Partial<Record<QuestId, MiniGame>> = {
  baker: {
    kind: 'road',
    story: 'The cold wind has blown the path stones around, and nobody can get to the bakery.',
    how: 'Tap a stone to turn it. Make one path from the camp to the bakery that picks up the flour and the firewood.',
    won: 'The oven is hot, and the whole village smells of warm bread!',
    goal: 'Bakery',
    goalArt: siteArt('castle', 2),
    rules: { cols: 5, rows: 5, route: [9, 14], stops: ['flour', 'wood'] },
  },
  sled: {
    kind: 'run',
    story: 'You are riding a sled of firewood down to the village, and trolls have smelled the wood. Go!',
    how: 'Swipe left or right to steer and up to jump, or use the buttons. Steer round rocks, pines and trolls. Jump over ice and fallen trees. Every bump costs a log, and with none left the trolls catch you.',
    won: 'You made it! The village has firewood for tonight.',
    lost: 'The trolls ran off with the wood, very pleased. Nobody is hurt, and there is more wood in the shed.',
    rules: {
      seconds: 40,
      speed: [1.15, 2.3],
      gap: [1.1, 0.68],
      double: [0.4, 0.95],
      low: [0.1, 0.4],
      bar: [0.12, 0.3],
      jump: 0.6,
      logs: 3,
      logEvery: 9,
    },
  },
};

/** After every lost run the next one is a little slower, down to this share of the speed. */
export const EASIER_STEP = 0.1;
export const EASIEST = 0.6;
