import { CAMP_COL, CAMP_ROW, MAP, OUTPOST_SLOTS, TOWER_SLOTS, cellKey, tileOf } from './world';

/** Where the wall runs, in % of the world. */
export type Ring = { l: number; r: number; t: number; b: number };
/** Ground round a mine that the wall takes in. `side` is its place among the wall's sides, and `door` the way in from the camp. */
export type Yard = Ring & { side: number; door: [number, number] };
export type Town = {
  ring: Ring;
  /** The corners, in the order of `TOWER_SLOTS`: top left, top right, bottom left, bottom right. */
  slots: { i: number; x: number; y: number }[];
  /** Map tiles the town reaches into. They never lie in fog. */
  tiles: string[];
  /** Mines the wall has grown out to. Each has a door to the camp on its north side. */
  yards: Yard[];
  /** How big everything on the field is drawn, see `drawScale`. */
  scale: number;
};

const CAMP_RING: Ring = { l: TOWER_SLOTS[0].x, r: TOWER_SLOTS[1].x, t: TOWER_SLOTS[0].y, b: TOWER_SLOTS[2].y };

/**
 * How far the wall reaches from each map on. The south side stays, with the gate.
 * The yards inside are drawn clear of trees by scripts/build-ground.py (`--town`), so keep the two in step.
 */
const GROWTH: { from: number; ring: Partial<Ring> }[] = [
  { from: 2, ring: { l: 27.5 } },
  { from: 3, ring: { r: 72.5 } },
  { from: 4, ring: { t: 24.5 } },
];

/**
 * The yard round each mine that the wall can take in, and the watch towers on its corners (by their place in `OUTPOST_SLOTS`).
 * A yard hangs under the south wall, east of the gate, and breaks and mends on its own, so another mine needs only another line here, with the next `side`.
 */
export const MINE_YARDS: { posts: number[]; ring: Yard }[] = [
  { posts: [0, 1], ring: { l: OUTPOST_SLOTS[0].x, r: OUTPOST_SLOTS[1].x, t: CAMP_RING.b, b: OUTPOST_SLOTS[0].y, side: 4, door: [55.14, 57.63] } },
];

/**
 * How big buildings, walls, trees, heroes and monsters are drawn. Once the wall takes in a mine the camp opens up:
 * everything is drawn smaller on the same land, so there is more ground between it. Places, walking, ranges and raids don't change.
 */
export const OPEN_SCALE = 0.78;
export function drawScale(yards: unknown[]): number {
  return yards.length ? OPEN_SCALE : 1;
}

/** The four sides of the camp, and one for every mine yard there can be. */
export const WALL_SIDES = 4 + MINE_YARDS.length;

/** The yards inside the wall: there is a wall, and every watch tower of the yard stands. */
export function openYards(outposts: boolean[] | undefined, wall: number): number[] {
  if (wall < 1) return [];
  return MINE_YARDS.flatMap((yard, i) => (yard.posts.every((p) => outposts?.[p]) ? [i] : []));
}

function buildTown(n: number, open: number[]): Town {
  const ring = GROWTH.filter((g) => n >= g.from).reduce<Ring>((all, g) => ({ ...all, ...g.ring }), CAMP_RING);
  const { l, r, t, b } = ring;
  const slots = [
    { i: 0, x: l, y: t },
    { i: 1, x: r, y: t },
    { i: 2, x: l, y: b },
    { i: 3, x: r, y: b },
  ];
  const yards = open.map((i) => MINE_YARDS[i].ring);
  const from = tileOf(l, t);
  const to = tileOf(r, b);
  const tiles: string[] = [];
  for (let c = Math.min(from.c, CAMP_COL); c <= Math.min(MAP - 1, to.c); c++) {
    for (let row = Math.min(from.r, CAMP_ROW); row <= Math.min(MAP - 1, to.r); row++) tiles.push(cellKey(c, row));
  }
  for (const yard of yards) {
    for (const x of [yard.l, yard.r]) {
      const at = tileOf(x, yard.b);
      const key = cellKey(at.c, at.r);
      if (!tiles.includes(key)) tiles.push(key);
    }
  }
  return { ring, slots, tiles, yards, scale: drawScale(yards) };
}

const TOWNS: Record<string, Town> = {};

/** The town as it stands on a map, by the map's number and its `openYards`. The same object every time. */
export function townOf(n: number, yards: number[] = []): Town {
  return (TOWNS[`${n}:${yards}`] ??= buildTown(n, yards));
}

export function inRing(ring: Ring, p: { x: number; y: number }): boolean {
  return p.x >= ring.l && p.x <= ring.r && p.y >= ring.t && p.y <= ring.b;
}

/** Inside the walls, mine yards included. */
export function inWalls(ring: Ring, yards: Ring[], p: { x: number; y: number }): boolean {
  return inRing(ring, p) || yards.some((y) => inRing(y, p));
}

/** Room inside the walls, to tell whether they move out on a map. */
export function ringArea(n: number): number {
  const { l, r, t, b } = townOf(n).ring;
  return (r - l) * (b - t);
}
