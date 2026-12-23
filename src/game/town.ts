import { CAMP_COL, CAMP_ROW, MAP, TOWER_SLOTS, cellKey, tileOf } from './world';

/** Where the wall runs, in % of the world. */
export type Ring = { l: number; r: number; t: number; b: number };
export type Town = {
  ring: Ring;
  /** The corners, in the order of `TOWER_SLOTS`: top left, top right, bottom left, bottom right. */
  slots: { i: number; x: number; y: number }[];
  /** Map tiles the town reaches into. They never lie in fog. */
  tiles: string[];
};

const CAMP_RING: Ring = { l: TOWER_SLOTS[0].x, r: TOWER_SLOTS[1].x, t: TOWER_SLOTS[0].y, b: TOWER_SLOTS[2].y };

/**
 * How far the wall reaches from each map on. The south side stays, with the gate and the flag.
 * The yards inside are drawn clear of trees by scripts/build-ground.py (`--town`), so keep the two in step.
 */
const GROWTH: { from: number; ring: Partial<Ring> }[] = [
  { from: 2, ring: { l: 27.5 } },
  { from: 3, ring: { r: 72.5 } },
  { from: 4, ring: { t: 24.5 } },
];

function buildTown(n: number): Town {
  const ring = GROWTH.filter((g) => n >= g.from).reduce<Ring>((all, g) => ({ ...all, ...g.ring }), CAMP_RING);
  const { l, r, t, b } = ring;
  const slots = [
    { i: 0, x: l, y: t },
    { i: 1, x: r, y: t },
    { i: 2, x: l, y: b },
    { i: 3, x: r, y: b },
  ];
  const from = tileOf(l, t);
  const to = tileOf(r, b);
  const tiles: string[] = [];
  for (let c = Math.min(from.c, CAMP_COL); c <= Math.min(MAP - 1, to.c); c++) {
    for (let row = Math.min(from.r, CAMP_ROW); row <= Math.min(MAP - 1, to.r); row++) tiles.push(cellKey(c, row));
  }
  return { ring, slots, tiles };
}

const TOWNS: Record<number, Town> = {};

/** The town as it stands on a map, by the map's number. The same object every time. */
export function townOf(n: number): Town {
  return (TOWNS[n] ??= buildTown(n));
}

export function inRing(ring: Ring, p: { x: number; y: number }): boolean {
  return p.x >= ring.l && p.x <= ring.r && p.y >= ring.t && p.y <= ring.b;
}

/** How much further the middle of the longest wall is from its corners than around the first camp. */
export function wallGrowth(ring: Ring): number {
  const half = (r: Ring) => Math.max(r.r - r.l, r.b - r.t) / 2;
  return half(ring) - half(CAMP_RING);
}

/** Room inside the walls, to tell whether they move out on a map. */
export function ringArea(n: number): number {
  const { l, r, t, b } = townOf(n).ring;
  return (r - l) * (b - t);
}
