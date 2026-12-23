import type { ImageSourcePropType } from 'react-native';
import boxes from '../../assets/game/towers/boxes.json';

type Box = { x: number; y: number; w: number; h: number };
export type TowerArt = {
  base: ImageSourcePropType;
  guard: ImageSourcePropType;
  flag: ImageSourcePropType;
  /** Where the archer and the flag go, as parts of the tower's picture. */
  boxes: { aspect: number; guard: Box; flag: Box };
};

/** Drawn by scripts/build-tower-anim.py: the empty tower, and sheets of its archer and flag. */
const TOWERS: TowerArt[] = [
  {
    base: require('../../assets/game/towers/wood.webp'),
    guard: require('../../assets/game/towers/wood-guard.webp'),
    flag: require('../../assets/game/towers/wood-flag.webp'),
    boxes: boxes.wood,
  },
  {
    base: require('../../assets/game/towers/stone.webp'),
    guard: require('../../assets/game/towers/stone-guard.webp'),
    flag: require('../../assets/game/towers/stone-flag.webp'),
    boxes: boxes.stone,
  },
  {
    base: require('../../assets/game/towers/ironthorn.webp'),
    guard: require('../../assets/game/towers/ironthorn-guard.webp'),
    flag: require('../../assets/game/towers/ironthorn-flag.webp'),
    boxes: boxes.ironthorn,
  },
  {
    base: require('../../assets/game/towers/moonstone.webp'),
    guard: require('../../assets/game/towers/moonstone-guard.webp'),
    flag: require('../../assets/game/towers/moonstone-flag.webp'),
    boxes: boxes.moonstone,
  },
];

export const towerArt = (level: number) => TOWERS[Math.max(1, Math.min(TOWERS.length, level)) - 1];

export const GUARD_COLS = 8;
export const GUARD_ROWS = 10;
export const FLAG_FRAMES = 8;
const FLAG_MS = 110;

/** On watch: the archer breathes with the cape stirring, then looks round with a hand to the brow. */
const BREATH_MS = 150;
const BREATHS = 3;
const SCOUT: [cell: number, ms: number][] = [
  [8, 90], [9, 140], [10, 700], [11, 110], [12, 110], [13, 110], [14, 800], [13, 110], [15, 100],
];
const LOOKS: [cell: number, ms: number][] = [
  ...Array.from({ length: BREATHS * 8 }, (_, i): [number, number] => [i % 8, BREATH_MS]),
  ...SCOUT,
];
export const WATCH_MS = LOOKS.reduce((sum, [, ms]) => sum + ms, 0);

export function watchCell(elapsed: number): number {
  let t = ((elapsed % WATCH_MS) + WATCH_MS) % WATCH_MS;
  for (const [cell, ms] of LOOKS) {
    if (t < ms) return cell;
    t -= ms;
  }
  return LOOKS[0][0];
}

/** Each direction's row: loose, follow through, reach back, take an arrow, bring it round, draw, full draw, strain. */
const POSE_MS = [70, 80, 60, 60, 60, 60];
const REACH = 2;
const DRAWN = 6;
const STRAIN_MS = 170;
/** From loosing one arrow to having the next at full draw. It fits between two shots of a lone tower. */
export const RELOAD_MS = POSE_MS.reduce((sum, ms) => sum + ms, 0);

/** The archer aiming `dir` eighths of a turn clockwise from the right of the picture. */
export function aimCell(dir: number, sinceShot: number, sinceSeen: number): number {
  const row = (2 + dir) * GUARD_COLS;
  // A troll just came in range: start by reaching for an arrow, unless one has already been shot at it.
  const [first, since] = sinceSeen < sinceShot ? [REACH, sinceSeen] : [0, sinceShot];
  let t = Math.max(0, since);
  for (let pose = first; pose < DRAWN; pose++) {
    if (t < POSE_MS[pose]) return row + pose;
    t -= POSE_MS[pose];
  }
  return row + DRAWN + (Math.floor(t / STRAIN_MS) % 2);
}

/** Which of the eight directions points this way on the screen. */
export function aimDir(dx: number, dy: number): number {
  return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
}

export const flagFrame = (elapsed: number) => Math.floor(Math.max(0, elapsed) / FLAG_MS) % FLAG_FRAMES;
