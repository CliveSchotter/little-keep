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

/** Run from the trolls on three lanes. */
export type RunRules = {
  /** How long a run lasts when it goes well. */
  seconds: number;
  /** Screens per second, at the start and at the end. */
  speed: [number, number];
  /** Seconds between two rows of things in the way, at the start and at the end. */
  gap: [number, number];
  /** Chance that a row blocks two lanes and not one, at the start and at the end. */
  double: [number, number];
  /** Logs on the sled. Every bump costs one, and the last one ends the run. */
  logs: number;
  /** A lost log lies on the path after every so many rows. */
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
    story: 'You are pulling a sled of firewood to the village, and trolls have smelled the wood. Run!',
    how: 'Tap left or right to change lanes. Every bump costs a log. Lose them all and the trolls catch you.',
    won: 'You made it! The village has firewood for tonight.',
    lost: 'The trolls ran off with the wood, very pleased. Nobody is hurt, and there is more wood in the shed.',
    rules: { seconds: 30, speed: [0.42, 0.7], gap: [1.25, 0.8], double: [0.2, 0.75], logs: 3, logEvery: 8 },
  },
};

/** After every lost run the next one is a little slower, down to this share of the speed. */
export const EASIER_STEP = 0.1;
export const EASIEST = 0.6;
