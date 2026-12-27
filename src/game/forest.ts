import { LEVELS, type MapDef, type Point } from '../data/campaign';
import {
  CAMP_COL,
  CAMP_ROW,
  CHOP_REACH,
  MINES,
  PATH_REACH,
  TREES,
  campMineCover,
  cellKey,
  distPct,
  mineCover,
  tileOf,
  tileOrigin,
  type MineDef,
  type TreeDef,
} from './world';
import { nearRoad, onFeature } from './terrain';
import { landOf, yardOf, type Ring } from './town';

/**
 * Every pine in the forest. All of them can be chopped, one tree per chop.
 * The big bright ones are `TREES`; the smaller ones between them fall faster and give less wood.
 */
export type PineLook = 0 | 1 | 2;
export type ForestPine = {
  id: string;
  /** One of `TREES`: a big pine. */
  main: boolean;
  wood: number;
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  look: PineLook;
};

const SMALL_WOOD = 1;
const STEP_X = 3.5;
const STEP_Y = 2.7;
const TRUNK_GAP = 2.3;
/** No small pine stands right in front of a big one, or it would hide it. */
const FRONT_X = 2;
const FRONT_Y = 4.6;

/** Same answer on every device and every launch. */
function noise(a: number, b: number, salt: number) {
  const n = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

const camp = tileOrigin(CAMP_COL, CAMP_ROW);
const campEnd = tileOrigin(CAMP_COL + 1, CAMP_ROW + 1);

/** Pines stand up from their trunk, so the south side needs the widest margin. */
export function inCampClearing(x: number, y: number, ring: Ring) {
  const first = landOf(1).ring;
  return (
    x > camp.x - 1.6 + (ring.l - first.l) &&
    x < campEnd.x + 1.6 + (ring.r - first.r) &&
    y > camp.y - 0.6 + (ring.t - first.t) &&
    y < campEnd.y + 4 + (ring.b - first.b)
  );
}

function lookOf(roll: number): PineLook {
  return roll < 0.65 ? 1 : 0;
}

/** Room around the gold for its art, with the most to the south, where a tall pine would cover it. */
function hidesMine(mines: MineDef[], x: number, y: number) {
  return mines.some((m) => distPct(x, y, m.x, m.y) < 2.6 || (Math.abs(x - m.x) < 4.6 && y > m.y && y < m.y + 9));
}

/** Open ground on both sides of the camp's mine. */
function besideMine({ mine }: { mine: Point }, x: number, y: number) {
  return [-5.8, 5.8].some((dx) => Math.abs(x - mine.x - dx) < 3.2 && y > mine.y - 2 && y < mine.y + 7);
}

/** Pines rise from their trunk, so those just south of a tower or a wall would hide it. */
const onOutpost = (posts: Point[], x: number, y: number) => posts.some((o) => Math.abs(x - o.x) < 3.6 && y > o.y - 3 && y < o.y + 7);
const inYard = ({ l, r, t, b }: Ring, x: number, y: number) => x > l - 2 && x < r + 2 && y > t && y < b + 5.5;

function crowdsTree(trees: TreeDef[], x: number, y: number) {
  return trees.some(
    (t) => distPct(x, y, t.x, t.y) < TRUNK_GAP || (Math.abs(x - t.x) < FRONT_X && y > t.y && y < t.y + FRONT_Y)
  );
}

/** The pines of one map, and the gold and marked trees among them. */
export type Forest = {
  /** Back to front, ready to paint in order. */
  pines: ForestPine[];
  byId: Map<string, ForestPine>;
  mines: MineDef[];
  /** Trees standing on the map's spot, to be chopped first. */
  cover: string[];
};

/** A pine rises this far above its trunk, so the ones south of a place need to stand back. */
const PINE_RISE = 4;

function nearSpot(map: MapDef, x: number, y: number) {
  const { spot } = map;
  if (!spot) return false;
  const south = Math.max(spot.y, spot.pad?.y ?? spot.y) + PINE_RISE + 2.6;
  const north = Math.min(spot.y, spot.pad?.y ?? spot.y) - spot.w * 0.45;
  return Math.abs(x - spot.x) < spot.w * 0.5 + 2.4 && y > north && y < south;
}

/** Map 1 keeps the woods every earlier save was played in, tree for tree. */
function mapTrees(n: number, map: MapDef): { trees: TreeDef[]; mines: MineDef[]; cover: string[] } {
  if (n === 1) return { trees: TREES, mines: MINES, cover: [] };
  const tileAt = (p: Point) => {
    const t = tileOf(p.x, p.y);
    return cellKey(t.c, t.r);
  };
  const land = landOf(n);
  const over = [...mineCover(map.mine), ...campMineCover(land.mine)];
  const mines = [{ id: 'gold-n', ...map.mine, coins: 10, tile: tileAt(map.mine), cover: mineCover(map.mine).map((t) => t.id) }, land.mine];
  const spot = map.spot;
  const { ring } = land;
  const cover: TreeDef[] = (spot?.cover ?? []).map(([dx, dy], i) => {
    const p = { x: spot!.x + dx, y: spot!.y + dy };
    return { id: `spot-${i}`, ...p, wood: 4, tile: tileAt(p) };
  });
  const trees: TreeDef[] = [];
  TREES.filter((t) => !t.id.startsWith('cover')).forEach((t, i) => {
    const x = Math.max(4, Math.min(96, t.x + (noise(i, n, 11) - 0.5) * 9));
    const y = Math.max(6, Math.min(97, t.y + (noise(i, n, 12) - 0.5) * 8));
    if (inCampClearing(x, y, ring) || nearRoad(n, x, y) || onFeature(n, x, y) || nearSpot(map, x, y)) return;
    if (mines.some((m) => distPct(x, y, m.x, m.y) < 6.5) || hidesMine(mines, x, y) || besideMine(land, x, y)) return;
    if (trees.some((o) => distPct(o.x, o.y, x, y) < 4)) return;
    trees.push({ ...t, x, y, tile: tileAt({ x, y }) });
  });
  return { trees: [...trees, ...over, ...cover], mines, cover: cover.map((t) => t.id) };
}

function buildForest(n: number): Forest {
  const map = LEVELS[n - 1].map;
  const { trees, mines, cover } = mapTrees(n, map);
  const salt = (n - 1) * 20;
  const land = landOf(n);
  const pines: ForestPine[] = trees.map((t, i) => ({
    id: t.id,
    main: true,
    wood: t.wood,
    x: t.x,
    y: t.y,
    scale: 1.14,
    flip: i % 2 === 1,
    look: 2,
  }));
  const rows = Math.ceil(100 / STEP_Y);
  const cols = Math.ceil(100 / STEP_X);
  for (let r = 1; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = (c + (r % 2) * 0.5 + (noise(c, r, salt + 1) - 0.5) * 0.7) * STEP_X;
      const y = (r + (noise(c, r, salt + 2) - 0.5) * 0.7) * STEP_Y;
      if (inCampClearing(x, y, land.ring)) continue;
      if (hidesMine(mines, x, y) || besideMine(land, x, y) || crowdsTree(trees, x, y)) continue;
      if (nearRoad(n, x, y) || onFeature(n, x, y) || nearSpot(map, x, y)) continue;
      pines.push({
        id: `g${r}-${c}`,
        main: false,
        wood: SMALL_WOOD,
        x,
        y,
        scale: 0.66 + noise(c, r, salt + 3) * 0.3,
        flip: noise(c, r, salt + 4) > 0.5,
        look: lookOf(noise(c, r, salt + 5)),
      });
    }
  }
  pines.sort((a, b) => a.y - b.y);
  return { pines, byId: new Map(pines.map((p) => [p.id, p])), mines, cover };
}

const FORESTS: Record<string, Forest> = {};

/**
 * The woods of a map, by its number. Finding the camp's mine (`mineFound`) clears the ground for its watch towers,
 * and every mine yard inside the wall is cleared as a whole.
 */
export function forestOf(n: number, mineFound = false, yards: number[] = []): Forest {
  return (FORESTS[`${n}:${mineFound}:${yards}`] ??= mineFound ? thinned(forestOf(n), n, yards) : buildForest(n));
}

function thinned(woods: Forest, n: number, yards: number[]): Forest {
  const { posts } = landOf(n);
  const walled = yards.map((i) => yardOf(n, i));
  const pines = woods.pines.filter((p) => !onOutpost(posts, p.x, p.y) && !walled.some((yard) => inYard(yard, p.x, p.y)));
  return { ...woods, pines, byId: new Map(pines.map((p) => [p.id, p])) };
}

const FIRST = forestOf(1);
/** The woods of map 1. */
export const FOREST: ForestPine[] = FIRST.pines;

export function pineById(id: string, woods: Forest = FIRST): ForestPine | undefined {
  return woods.byId.get(id);
}

function nearest(woods: Forest, x: number, y: number, chopped: Record<string, boolean>, reachOf: (p: ForestPine) => number) {
  let best: ForestPine | undefined;
  let near = Infinity;
  for (const p of woods.pines) {
    if (chopped[p.id]) continue;
    const d = distPct(x, y, p.x, p.y);
    if (d <= reachOf(p) && d < near) {
      near = d;
      best = p;
    }
  }
  return best;
}

/** The closest pine still standing within reach, big or small. */
export function nearestTree(x: number, y: number, reach: number, chopped: Record<string, boolean>, woods = FIRST) {
  return nearest(woods, x, y, chopped, () => reach);
}

/** The closest of the trees the map's goal asks for. They fall even when the hero's pack is full of wood, or the goal would be stuck. */
export function goalTree(x: number, y: number, reach: number, chopped: Record<string, boolean>, ids: string[], woods: Forest) {
  return nearest(woods, x, y, chopped, (p) => (ids.includes(p.id) ? reach : -1));
}

/**
 * What the hero cuts without being asked while walking along `dx`/`dy`: big pines beside the path,
 * and small ones standing in it. Cutting every small pine in reach would stop them at each step.
 */
export function treeOnWalk(x: number, y: number, dx: number, dy: number, chopped: Record<string, boolean>, woods = FIRST) {
  return nearest(woods, x, y, chopped, (p) => {
    if (p.main) return CHOP_REACH;
    return (p.x - x) * dx + (p.y - y) * dy > 0 ? PATH_REACH : -1;
  });
}
