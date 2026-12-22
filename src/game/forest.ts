import { CAMP_COL, CAMP_ROW, CHOP_REACH, MAP, MINES, PATH_REACH, TREES, distPct, tileOrigin } from './world';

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
export function inCampClearing(x: number, y: number) {
  return x > camp.x - 1.6 && x < campEnd.x + 1.6 && y > camp.y - 0.6 && y < campEnd.y + 4;
}

function lookOf(roll: number): PineLook {
  return roll < 0.65 ? 1 : 0;
}

/** Room around the gold for its art, with the most to the south, where a tall pine would cover it. */
function hidesMine(x: number, y: number) {
  return MINES.some((m) => distPct(x, y, m.x, m.y) < 2.6 || (Math.abs(x - m.x) < 4.6 && y > m.y && y < m.y + 9));
}

function crowdsTree(x: number, y: number) {
  return TREES.some(
    (t) => distPct(x, y, t.x, t.y) < TRUNK_GAP || (Math.abs(x - t.x) < FRONT_X && y > t.y && y < t.y + FRONT_Y)
  );
}

function buildForest(): ForestPine[] {
  const pines: ForestPine[] = TREES.map((t, i) => ({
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
      const x = (c + (r % 2) * 0.5 + (noise(c, r, 1) - 0.5) * 0.7) * STEP_X;
      const y = (r + (noise(c, r, 2) - 0.5) * 0.7) * STEP_Y;
      if (inCampClearing(x, y)) continue;
      if (hidesMine(x, y) || crowdsTree(x, y)) continue;
      pines.push({
        id: `g${r}-${c}`,
        main: false,
        wood: SMALL_WOOD,
        x,
        y,
        scale: 0.66 + noise(c, r, 3) * 0.3,
        flip: noise(c, r, 4) > 0.5,
        look: lookOf(noise(c, r, 5)),
      });
    }
  }
  return pines.sort((a, b) => a.y - b.y);
}

/** Back to front, ready to paint in order. */
export const FOREST: ForestPine[] = buildForest();

const BY_ID = new Map(FOREST.map((p) => [p.id, p]));

export function pineById(id: string): ForestPine | undefined {
  return BY_ID.get(id);
}

function nearest(x: number, y: number, chopped: Record<string, boolean>, reachOf: (p: ForestPine) => number) {
  let best: ForestPine | undefined;
  let near = Infinity;
  for (const p of FOREST) {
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
export function nearestTree(x: number, y: number, reach: number, chopped: Record<string, boolean>) {
  return nearest(x, y, chopped, () => reach);
}

/**
 * What the hero cuts without being asked while walking along `dx`/`dy`: big pines beside the path,
 * and small ones standing in it. Cutting every small pine in reach would stop them at each step.
 */
export function treeOnWalk(x: number, y: number, dx: number, dy: number, chopped: Record<string, boolean>) {
  return nearest(x, y, chopped, (p) => {
    if (p.main) return CHOP_REACH;
    return (p.x - x) * dx + (p.y - y) * dy > 0 ? PATH_REACH : -1;
  });
}

export type TreelineBush = { x: number; y: number; size: number; tile: { c: number; r: number } };

/** Round bushes over the camp's straight tile edge, so the woods end in a ragged line. */
export const TREELINE: TreelineBush[] = Array.from({ length: 4 }, (_, side) => {
  const n = 13;
  const span = 100 / MAP;
  return Array.from({ length: n }, (__, i): TreelineBush => {
    const along = ((i + (noise(i, side, 7) - 0.5) * 0.5) / (n - 1)) * span;
    const size = 3 + noise(i, side, 8) * 2.2;
    if (side === 0) return { x: camp.x + along, y: camp.y, size, tile: { c: CAMP_COL, r: CAMP_ROW - 1 } };
    if (side === 1) return { x: camp.x + along, y: campEnd.y, size, tile: { c: CAMP_COL, r: CAMP_ROW + 1 } };
    if (side === 2) return { x: camp.x, y: camp.y + along, size, tile: { c: CAMP_COL - 1, r: CAMP_ROW } };
    return { x: campEnd.x, y: camp.y + along, size, tile: { c: CAMP_COL + 1, r: CAMP_ROW } };
  });
}).flat();
