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
    base: require('../../assets/game/towers/brick.webp'),
    guard: require('../../assets/game/towers/brick-guard.webp'),
    flag: require('../../assets/game/towers/brick-flag.webp'),
    boxes: boxes.brick,
  },
  {
    base: require('../../assets/game/towers/cement.webp'),
    guard: require('../../assets/game/towers/cement-guard.webp'),
    flag: require('../../assets/game/towers/cement-flag.webp'),
    boxes: boxes.cement,
  },
];

export const towerArt = (level: number) => TOWERS[Math.max(1, Math.min(TOWERS.length, level)) - 1];

export const GUARD_COLS = 8;
export const GUARD_ROWS = 5;
export const FLAG_FRAMES = 8;
const FLAG_MS = 110;

/** On watch: a long look to one side, a turn past the viewer, and a long look to the other. */
const LOOKS: [cell: number, ms: number][] = [
  [0, 700], [6, 700], [0, 500], [1, 90], [2, 90], [3, 90], [4, 90],
  [5, 700], [7, 700], [5, 500], [4, 90], [3, 900], [2, 90], [1, 90],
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

const DRAWN = 0;
const LOOSED = 1;
const REACHING = 2;
const DRAWING = 3;

/** The archer aiming `dir` eighths of a turn clockwise from the right of the picture. */
export function aimCell(dir: number, sinceShot: number, sinceSeen: number): number {
  const pose =
    sinceShot < 110 ? LOOSED : sinceShot < 230 ? REACHING : sinceShot < 340 || sinceSeen < 110 ? DRAWING : DRAWN;
  return GUARD_COLS + dir * 4 + pose;
}

/** Which of the eight directions points this way on the screen. */
export function aimDir(dx: number, dy: number): number {
  return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
}

export const flagFrame = (elapsed: number) => Math.floor(Math.max(0, elapsed) / FLAG_MS) % FLAG_FRAMES;
