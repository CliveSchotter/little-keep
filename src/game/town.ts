import LANDS from '../data/lands.json';
import type { BuildingId } from '../data/types';
import { CAMP_COL, CAMP_ROW, MAP, campMineAt, cellKey, tileOf, type MineDef } from './world';

type Point = { x: number; y: number };
/** Where the wall runs, in % of the world. */
export type Ring = { l: number; r: number; t: number; b: number };
/** Ground round a mine that the wall takes in. `side` is its place among the wall's sides, and `door` the way in from the camp. */
export type Yard = Ring & { side: number; door: [number, number] };
/** A building's place. `w` is its footprint in % of the world: pictures must not be wider. */
export type Plot = Point & { w: number };
/** Everything with a plot of its own. The Storage Hall is always there, so it is no building. */
export type PlotId = Exclude<BuildingId, 'wall' | 'lookout'> | 'store';
type Placed<T> = Partial<Record<PlotId, T>> & Record<'castle' | 'farm' | 'store', T>;

/** What stays the same on a map however much of its town is built. */
export type Land = {
  n: number;
  ring: Ring;
  /** The middle of the walls, where raiders are headed. */
  centre: Point;
  /** The middle of the gate in the south wall. */
  gate: number;
  /** The buildings this town has room for. */
  plots: Placed<Plot>;
  /** The squares in front of them. The hall's takes what is on your back, the rest pay for the next level. */
  pads: Placed<Point>;
  /** Old Quill, by the campfire under the quest flag. `w` and `h` are all the ground his picture covers. */
  flag: Point & { w: number; h: number };
  /** Where the baker's boots stand, in a town with a bakery. `BAKER` is the ground her picture covers above them. */
  baker?: Point;
  /** Where the hero starts, and where the Camp button brings them. */
  home: Point;
  /** Where friends wait to be asked. */
  court: { id: 'mira' | 'blink' | 'nana'; x: number; y: number }[];
  /** The middle of the foot of the dragon stone, where it stands in its scene, and where the hero watches from. */
  stone: Point;
  stand: Point;
  /** The gold mine outside the gate, and the corners of its yard where the watch towers go. */
  mine: MineDef;
  posts: { i: number; x: number; y: number }[];
};

export type Town = Land & {
  /** The corners: top left, top right, bottom left, bottom right. */
  slots: { i: number; x: number; y: number }[];
  /** Map tiles the town reaches into. They never lie in fog. */
  tiles: string[];
  /** Mines the wall has grown out to. Each has a door to the camp on its north side. */
  yards: Yard[];
  /** How big everything on the field is drawn, see `drawScale`. */
  scale: number;
};

/**
 * One land for every map, each with a town of its own shape. The ground is painted from the same file by
 * scripts/build-ground.py, so what stands on it and what is painted under it always agree.
 */
export type LandData = {
  name: string;
  ring: Ring;
  gate: number;
  /** Which side of the gate the camp's mine is on: 1 is east. */
  side: number;
  plots: Record<string, number[]>;
  pads: Record<string, number[]>;
  quill: number[];
  baker?: number[];
  home: number[];
  court: Record<string, number[]>;
  stone: number[];
  /** Colours of the ground, and its trees: two small ones and the big one. */
  look: string;
  trees: string[];
  /** Painted, and kept clear of trees. */
  roads: number[][][];
  /** Brooks, as a width and the points they run through. They are shallow enough to walk through. */
  water?: [number, number[][]][];
  /** x, y, and how far they reach to the side and up. Nobody walks into them unless they are frozen. */
  lakes?: number[][];
  ice?: boolean;
  /** x, y and size of boulders. */
  rocks?: number[][];
  /** Wheat, as left, right, top and bottom. */
  fields?: number[][];
  /** Rings of toadstools. */
  rings?: number[][];
};

export const landData = (n: number): LandData => (LANDS as unknown as Record<string, LandData>)[n];

const WIDTH: Partial<Record<PlotId, number>> = { castle: 9.2, store: 9.4 };
const PLOT_W = 6.4;
/** The baker with her paddle and basket, in % of the world. */
export const BAKER = { w: 3.4, h: 4.6 };
const at = ([x, y]: number[]): Point => ({ x, y });
const each = <T,>(from: Record<string, number[]>, make: (p: Point, id: PlotId) => T) =>
  Object.fromEntries(Object.entries(from).map(([id, p]) => [id, make(at(p), id as PlotId)])) as Placed<T>;

function buildLand(n: number): Land {
  const d = landData(n);
  const { ring, gate, side } = d;
  const post = (i: number, dx: number) => ({ i, x: gate + side * dx, y: ring.b + YARD_H });
  return {
    n,
    ring,
    centre: { x: (ring.l + ring.r) / 2, y: (ring.t + ring.b) / 2 },
    gate,
    plots: each(d.plots, (p, id) => ({ ...p, w: WIDTH[id] ?? PLOT_W })),
    pads: each(d.pads, (p) => p),
    flag: { ...at(d.quill), w: 4.8, h: 5.7 },
    ...(d.baker ? { baker: at(d.baker) } : {}),
    home: at(d.home),
    court: (['mira', 'blink', 'nana'] as const).map((id) => ({ id, ...at(d.court[id]) })),
    stone: at(d.stone),
    stand: { x: d.stone[0] + 3.2, y: d.stone[1] - 0.7 },
    mine: campMineAt({ x: gate + side * 10, y: ring.b + 12.8 }),
    posts: [post(4, side > 0 ? YARD_NEAR : YARD_FAR), post(5, side > 0 ? YARD_FAR : YARD_NEAR)],
  };
}

/** A mine yard, measured from the gate and the south wall it hangs under. */
const YARD_NEAR = 4.2;
const YARD_FAR = 15.8;
const YARD_H = 18.1;
const YARD_DOOR = [5.14, 7.63];

const LAND: Record<number, Land> = {};
export function landOf(n: number): Land {
  return (LAND[n] ??= buildLand(n));
}

/**
 * The yard round each mine that the wall can take in, and the watch towers on its corners (by their place in `posts`).
 * It breaks and mends on its own, so another mine needs only another line here, with the next `side`.
 */
export const MINE_YARDS: { posts: number[]; side: number }[] = [{ posts: [0, 1], side: 4 }];

export function yardOf(n: number, i: number): Yard {
  const { posts, ring, gate } = landOf(n);
  const way = landData(n).side;
  const [p, q] = YARD_DOOR.map((dx) => gate + way * dx).sort((a, b) => a - b);
  return { l: posts[0].x, r: posts[1].x, t: ring.b, b: posts[0].y, side: MINE_YARDS[i].side, door: [p, q] };
}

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
  const land = landOf(n);
  const { l, r, t, b } = land.ring;
  const slots = [
    { i: 0, x: l, y: t },
    { i: 1, x: r, y: t },
    { i: 2, x: l, y: b },
    { i: 3, x: r, y: b },
  ];
  const yards = open.map((i) => yardOf(n, i));
  const from = tileOf(l, t);
  const to = tileOf(r, b);
  const tiles: string[] = [];
  for (let c = Math.min(from.c, CAMP_COL); c <= Math.min(MAP - 1, to.c); c++) {
    for (let row = Math.min(from.r, CAMP_ROW); row <= Math.min(MAP - 1, to.r); row++) tiles.push(cellKey(c, row));
  }
  for (const yard of yards) {
    for (const x of [yard.l, yard.r]) {
      const spot = tileOf(x, yard.b);
      const key = cellKey(spot.c, spot.r);
      if (!tiles.includes(key)) tiles.push(key);
    }
  }
  return { ...land, slots, tiles, yards, scale: drawScale(yards) };
}

const TOWNS: Record<string, Town> = {};

/** The town as it stands on a map, by the map's number and its `openYards`. The same object every time. */
export function townOf(n: number, yards: number[] = []): Town {
  return (TOWNS[`${n}:${yards}`] ??= buildTown(n, yards));
}

export function inRing(ring: Ring, p: Point): boolean {
  return p.x >= ring.l && p.x <= ring.r && p.y >= ring.t && p.y <= ring.b;
}

/** Inside the walls, mine yards included. */
export function inWalls(ring: Ring, yards: Ring[], p: Point): boolean {
  return inRing(ring, p) || yards.some((y) => inRing(y, p));
}
