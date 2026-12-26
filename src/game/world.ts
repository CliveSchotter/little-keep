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

export const CAMP = { x: 50, y: 50 };

/** Where the hero starts, and where the Camp button brings them: between the hut and the hall, off every square. */
export const HOME = { x: 46.2, y: 50.4 };

/**
 * Camp plots inside the tower ring.
 * `w` is the footprint as % of the whole 3×3 world — sprites must not exceed this.
 * The square that pays for each upgrade is in `PADS`, on the ground just below its building.
 */
export const PLOTS = {
  mill: { x: 40.9, y: 41.6, w: 6.4 },
  workshop: { x: 59.1, y: 41.6, w: 6.4 },
  farm: { x: 40.9, y: 53.2, w: 6.4 },
  castle: { x: 50, y: 43.4, w: 9.2 },
  hut: { x: 59.1, y: 53.2, w: 6.4 },
  // A little west of the middle, so its square fits beside it.
  store: { x: 49.2, y: 57, w: 9.4 },
  // The yards that open as the town grows, see `townOf`. Far enough out that they never crowd the first camp.
  bakery: { x: 32.4, y: 53.2, w: 6.4 },
  cottage: { x: 67.6, y: 53.2, w: 6.4 },
  mason: { x: 40.9, y: 29.5, w: 6.4 },
  stable: { x: 67.6, y: 41.6, w: 6.4 },
  fountain: { x: 50, y: 29.5, w: 6.4 },
  archery: { x: 59.1, y: 29.5, w: 6.4 },
  inn: { x: 32.4, y: 41.6, w: 6.4 },
} as const;

/**
 * Old Quill, by the campfire under the quest flag: on the village square in front of the hut, across from where the hero starts.
 * It is the only gap in the first camp that is big enough, so `w` and `h` are all the ground Quill's picture covers, in % of the
 * world, and `FLAG` is its middle. The tests keep it off every square, building and gate on every map.
 */
export const FLAG = { x: 53.87, y: 49.75, w: 4.8, h: 5.7 };

/** The corners of the first camp. Later maps have theirs further out, see `townOf`. */
export const TOWER_SLOTS = [
  { i: 0, x: 36.5, y: 36.5 },
  { i: 1, x: 63.5, y: 36.5 },
  { i: 2, x: 36.5, y: 63.5 },
  { i: 3, x: 63.5, y: 63.5 },
];

/** Side of an empty plot, of a corner without a tower, and of the square in front of a building, in % of the world. */
export const PLOT_SIZE = 5.6;
export const CORNER_SIZE = 4.4;
export const PAD_SIZE = 3.8;

/** The squares in front of buildings, not of towers: those are in `padFor`. The hall's takes what is on your back, the rest pay for the next level. */
export const PADS = {
  mill: { x: 40.9, y: 47.3 },
  workshop: { x: 59.1, y: 47.3 },
  farm: { x: 40.9, y: 59.2 },
  // A step west of the middle, to leave Old Quill room on the east side of the square.
  castle: { x: 49.5, y: 50.2 },
  hut: { x: 59.1, y: 59.2 },
  // Beside the hall and inside the wall. Right below the hall it would lie under the gate.
  store: { x: 55.2, y: 58 },
  bakery: { x: 32.4, y: 59.2 },
  cottage: { x: 67.6, y: 59.2 },
  mason: { x: 40.9, y: 35.4 },
  stable: { x: 67.6, y: 47.3 },
  fountain: { x: 50, y: 35.4 },
  archery: { x: 59.1, y: 35.4 },
  inn: { x: 32.4, y: 47.3 },
} as const;

/** Courtyard invite pads for unrecruited friends, clear of the hall, every square, Old Quill, and the joystick and action button on short screens. */
export const COURT_PADS: { id: 'mira' | 'blink' | 'nana'; x: number; y: number }[] = [
  { id: 'mira', x: 44.9, y: 46.4 },
  { id: 'blink', x: 45, y: 55.4 },
  { id: 'nana', x: 55.6, y: 44.4 },
];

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

/**
 * The gold mine just outside the south gate. The south wall never moves, so it is in the same place on every map,
 * and once it is found it stays found, like the rest of the camp.
 */
export const CAMP_MINE_ID = 'gold-camp';
const CAMP_MINE_AT = { x: 60, y: 76.3 };
const CAMP_MINE_COVER = mineCover(CAMP_MINE_AT, 'c');
export const CAMP_MINE: MineDef = {
  id: CAMP_MINE_ID,
  ...CAMP_MINE_AT,
  coins: 3,
  tile: cellKey(1, 2),
  cover: CAMP_MINE_COVER.map((t) => t.id),
};

/** Where the watch towers at the camp's mine stand: on the south corners of its yard. */
export const OUTPOST_SLOTS = [
  { i: 4, x: 54.2, y: 81.6 },
  { i: 5, x: 65.8, y: 81.6 },
];
export const OUTPOST_COST = { wood: 9, coins: 9 };
/** What each of those towers adds to every dig at that mine. */
export const OUTPOST_COINS = 2;

/** Coins one dig pays. */
export function digCoins(mine: MineDef, outposts: boolean[]): number {
  return mine.coins + (mine.id === CAMP_MINE_ID ? OUTPOST_COINS * outposts.filter(Boolean).length : 0);
}

/** The big pines. `FOREST` adds the smaller ones around them; every pine there can be chopped. */
export const TREES: TreeDef[] = [...FOREST_TREES, ...mineCover(FIRST_MINE), ...CAMP_MINE_COVER];

/** The gold vein of map 1, hidden under the north-woods cluster. Other maps have theirs elsewhere, see `forestOf`. */
export const MINES: MineDef[] = [
  {
    id: 'gold-n',
    ...FIRST_MINE,
    coins: 10,
    tile: cellKey(1, 0),
    cover: ['cover-n0', 'cover-n1', 'cover-n2'],
  },
  CAMP_MINE,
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
/** How much wood, and how many coins, fit on your back before you must go to the Storage Hall. Each has its own room in the pack. */
export const CARRY_MAX = 20;

export type Load = { carryingWood: number; carryingCoins: number };

/** Room left in the pack for each. */
export function carryRoom(s: Load) {
  return { wood: Math.max(0, CARRY_MAX - s.carryingWood), coins: Math.max(0, CARRY_MAX - s.carryingCoins) };
}

/** 0 to 1, how much of everything the hero can carry is on their back. Only a pack full of both is a full load. */
export function carryLoad(s: Load): number {
  return Math.min(1, (s.carryingWood + s.carryingCoins) / (CARRY_MAX * 2));
}

/** What to say when there is no room for wood or for coins, or null while there is room for both. */
export function fullText(s: Load): string | null {
  const { wood, coins } = carryRoom(s);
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
