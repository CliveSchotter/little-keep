/** 3×3 overworld — camp in the center, pine forests around it. */

export const MAP = 3;
export const CAMP_COL = 1;
export const CAMP_ROW = 1;

export function cellKey(c: number, r: number) {
  return `${c},${r}`;
}

export function tileOf(xPct: number, yPct: number) {
  const c = Math.min(MAP - 1, Math.max(0, Math.floor((xPct / 100) * MAP)));
  const r = Math.min(MAP - 1, Math.max(0, Math.floor((yPct / 100) * MAP)));
  return { c, r };
}

export function tileOrigin(c: number, r: number) {
  return { x: (c / MAP) * 100, y: (r / MAP) * 100 };
}

export function localToWorld(c: number, r: number, lx: number, ly: number) {
  return {
    x: ((c + lx) / MAP) * 100,
    y: ((r + ly) / MAP) * 100,
  };
}

export function startRevealed(): string[] {
  return [cellKey(CAMP_COL, CAMP_ROW)];
}

export type TreeDef = { id: string; x: number; y: number; wood: number; tile: string };
export type EnemyDef = { id: string; x: number; y: number; coins: number };
export type MineDef = { id: string; x: number; y: number; coins: number; tile: string; cover: string[] };

/** Side of an empty plot, of a corner without a tower, and of the square in front of a building, in % of the world. */
export const PLOT_SIZE = 5.6;
export const CORNER_SIZE = 4.4;
export const PAD_SIZE = 3.8;

/** Early / mid / late look. Size stays the plot — art changes, it does not grow out of tile. */
export function buildingPhase(level: number, maxLevel: number): 1 | 2 | 3 {
  if (level <= 1) return 1;
  if (level >= maxLevel) return 3;
  return 2;
}

export const TOWER_COST = { wood: 8, coins: 8 };
export const FORT_COST = { wood: 16, coins: 16 };
/** What the towers are made of. The walls between them have names of their own, see `WALL_NAMES`. */
export const FORT_NAMES = ['', 'wood', 'stone', 'ironthorn', 'moonstone'] as const;

const FOREST_LAYOUT: { c: number; r: number; trees: [number, number][] }[] = [
  { c: 0, r: 0, trees: [[0.22, 0.28], [0.48, 0.2], [0.72, 0.32], [0.3, 0.55], [0.62, 0.58], [0.4, 0.78], [0.78, 0.72]] },
  { c: 1, r: 0, trees: [[0.18, 0.3], [0.42, 0.18], [0.7, 0.26], [0.28, 0.58], [0.58, 0.5], [0.78, 0.68], [0.48, 0.8]] },
  { c: 2, r: 0, trees: [[0.24, 0.22], [0.55, 0.3], [0.78, 0.2], [0.32, 0.52], [0.68, 0.55], [0.2, 0.75], [0.6, 0.78]] },
  { c: 0, r: 1, trees: [[0.2, 0.22], [0.45, 0.18], [0.28, 0.48], [0.18, 0.7], [0.5, 0.62], [0.38, 0.82], [0.68, 0.78]] },
  { c: 2, r: 1, trees: [[0.3, 0.2], [0.62, 0.18], [0.78, 0.4], [0.55, 0.52], [0.28, 0.6], [0.7, 0.72], [0.42, 0.82]] },
  { c: 0, r: 2, trees: [[0.22, 0.24], [0.5, 0.2], [0.78, 0.32], [0.3, 0.5], [0.62, 0.48], [0.2, 0.75], [0.58, 0.78]] },
  { c: 1, r: 2, trees: [[0.2, 0.22], [0.48, 0.28], [0.75, 0.2], [0.32, 0.52], [0.65, 0.55], [0.22, 0.78], [0.7, 0.75]] },
  { c: 2, r: 2, trees: [[0.28, 0.2], [0.55, 0.28], [0.78, 0.22], [0.22, 0.5], [0.6, 0.52], [0.4, 0.75], [0.72, 0.78]] },
];

const FOREST_TREES: TreeDef[] = FOREST_LAYOUT.flatMap((tile, ti) =>
  tile.trees.map(([lx, ly], i) => {
    const p = localToWorld(tile.c, tile.r, lx, ly);
    return {
      id: `p${ti}-${i}`,
      x: p.x,
      y: p.y,
      wood: 3 + (i % 2),
      tile: cellKey(tile.c, tile.r),
    };
  })
);

/** Trees stacked on the gold vein — chop them to uncover the mine. */
export function mineCover(at: { x: number; y: number }, name = 'n'): TreeDef[] {
  const tree = (id: string, dx: number, dy: number, wood: number) => {
    const p = { x: at.x + dx / MAP, y: at.y + dy / MAP };
    const t = tileOf(p.x, p.y);
    return { id, ...p, wood, tile: cellKey(t.c, t.r) };
  };
  return [tree(`cover-${name}0`, 0, -4, 4), tree(`cover-${name}1`, 6, 2, 3), tree(`cover-${name}2`, -5, 3, 4)];
}

const FIRST_MINE = localToWorld(1, 0, 0.5, 0.44);

/** The gold mine just outside the gate of every town, see `Town`. */
export const CAMP_MINE_ID = 'gold-camp';
/** The trees on it have the same names on every map. */
export const campMineCover = (at: { x: number; y: number }) => mineCover(at, 'c');

export function campMineAt(at: { x: number; y: number }): MineDef {
  const t = tileOf(at.x, at.y);
  return { id: CAMP_MINE_ID, x: at.x, y: at.y, coins: 3, tile: cellKey(t.c, t.r), cover: campMineCover(at).map((c) => c.id) };
}

/** Where it is on map 1. */
const FIRST_CAMP_MINE = { x: 60, y: 76.3 };

export const OUTPOST_COST = { wood: 9, coins: 9 };
/** What each of those towers adds to every dig at that mine. */
export const OUTPOST_COINS = 2;

/** Coins one dig pays. */
export function digCoins(mine: MineDef, outposts: boolean[]): number {
  return mine.coins + (mine.id === CAMP_MINE_ID ? OUTPOST_COINS * outposts.filter(Boolean).length : 0);
}

/** The big pines. `FOREST` adds the smaller ones around them; every pine there can be chopped. */
export const TREES: TreeDef[] = [...FOREST_TREES, ...mineCover(FIRST_MINE), ...campMineCover(FIRST_CAMP_MINE)];

/** The gold vein of map 1, hidden under the north-woods cluster. Other maps have theirs elsewhere, see `forestOf`. */
export const MINES: MineDef[] = [
  {
    id: 'gold-n',
    ...FIRST_MINE,
    coins: 10,
    tile: cellKey(1, 0),
    cover: ['cover-n0', 'cover-n1', 'cover-n2'],
  },
  campMineAt(FIRST_CAMP_MINE),
];

export function mineIsOpen(mine: MineDef, chopped: Record<string, boolean> | string[]) {
  const has = Array.isArray(chopped) ? (id: string) => chopped.includes(id) : (id: string) => !!chopped[id];
  return mine.cover.every(has);
}

export const MINE_REACH = 5.4;
export const MINE_MS = 640;
export const MINE_COOL_MS = 2800;

/** Hero pace at full push with an empty back, in % of the world per second. */
export const WALK_SPEED = 18;
/** How much of that pace a full back takes away. */
const LOAD_DRAG = 0.42;

/** `push` is how far the stick is pushed and `load` how full the back is, both 0 to 1. `pace` is the stable's help. */
export function walkSpeed(push: number, load: number, pace = 1): number {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return WALK_SPEED * pace * clamp(push) * (1 - LOAD_DRAG * clamp(load));
}

export const HORDE_SPEED = 4.5;
export const CHOP_REACH = 5.2;
/** A small pine is only cut on the walk when its trunk is this close to the path. */
export const PATH_REACH = 1.6;
export const HUT_REACH = 7;
/** How much wood, and how many coins, fit on the back of a hero at level 1 before you must go to the Storage Hall. Each has its own room in the pack. */
export const CARRY_MAX = 20;
/** One more of each fits with every hero level. `doubled` is for a power that makes the pack twice as big. */
export function carryMax(level = 1, doubled = false): number {
  return (CARRY_MAX + Math.max(0, level - 1)) * (doubled ? 2 : 1);
}

export type Load = { carryingWood: number; carryingCoins: number };

/** Room left in the pack for each. `max` is what the hero can carry, see `carryMax`. */
export function carryRoom(s: Load, max = CARRY_MAX) {
  return { wood: Math.max(0, max - s.carryingWood), coins: Math.max(0, max - s.carryingCoins) };
}

/** 0 to 1, how much of everything the hero can carry is on their back. Only a pack full of both is a full load. */
export function carryLoad(s: Load, max = CARRY_MAX): number {
  return Math.min(1, (s.carryingWood + s.carryingCoins) / (max * 2));
}

/** What to say when there is no room for wood or for coins, or null while there is room for both. */
export function fullText(s: Load, max = CARRY_MAX): string | null {
  const { wood, coins } = carryRoom(s, max);
  if (wood && coins) return null;
  return !wood && !coins ? 'Your backpack is full.' : `Your backpack is full of ${wood ? 'coins' : 'wood'}.`;
}
export const PICK_REACH = 3.4;
export const MAGNET_REACH = 6.5;
export const STACK_MS = 140;
export const DESTACK_MS = 90;
/** A square fills in this many steps, `PAY_MS` apart, whatever it costs. */
export const PAY_STEPS = 16;
export const PAY_MS = 90;
/** How long the hero must stand still before a square starts taking anything. */
export const STAND_MS = 260;
export const FLY_MS = 420;
/** How high a thrown piece rises on its way, in % of the world. */
const FLY_ARC = 4;
/** The parts of the way that a thrown piece's path is drawn through. */
export const FLY_STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

/** Where a thrown piece is at each of `FLY_STEPS`: it leaves `from`, rises and comes down at `to`. */
export function flyPath(from: { x: number; y: number }, to: { x: number; y: number }) {
  return FLY_STEPS.map((t) => ({
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - 4 * FLY_ARC * t * (1 - t),
  }));
}

export function distPct(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(ax - bx, ay - by);
}

export function spawnEdge(wave: number): { x: number; y: number } {
  const side = wave % 4;
  if (side === 0) return { x: 8 + (wave % 5) * 4, y: 8 };
  if (side === 1) return { x: 92, y: 10 + (wave % 5) * 5 };
  if (side === 2) return { x: 12 + (wave % 5) * 5, y: 92 };
  return { x: 8, y: 18 + (wave % 5) * 5 };
}
