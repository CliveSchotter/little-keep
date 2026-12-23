import type { RoadRules } from '../data/miniGames';

export type Stop = RoadRules['stops'][number];
/** `turns` counts quarter turns and only goes up, so a stone always spins the same way on screen. */
export type Stone = { shape: 'straight' | 'bend'; turns: number; stop?: Stop };
export type Road = {
  cols: number;
  rows: number;
  /** Row by row from the top left. */
  stones: Stone[];
  /** The path comes in at the top of this column. */
  from: number;
  /** And leaves at the bottom of this one. */
  to: number;
  /** One way to lay the path: stones in order, with the quarter turns each needs. */
  answer: { at: number; turns: number }[];
};

type Rand = () => number;
/** Sides of a stone: 0 up, 1 right, 2 down, 3 left. */
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const back = (side: number) => (side + 2) % 4;

/** The two sides a stone joins. */
export function sidesOf(stone: Pick<Stone, 'shape' | 'turns'>): [number, number] {
  return [stone.turns % 4, (stone.turns + (stone.shape === 'straight' ? 2 : 1)) % 4];
}

function joins(stone: Stone, a: number, b: number): boolean {
  const sides = sidesOf(stone);
  return sides.includes(a) && sides.includes(b);
}

/** Follows the path from the camp: the stones it runs over, and whether it comes out at the far side. */
export function followRoad(road: Road): { path: number[]; through: boolean } {
  const path: number[] = [];
  let x = road.from;
  let y = 0;
  let enter = 0;
  while (x >= 0 && x < road.cols && y >= 0 && y < road.rows) {
    const at = y * road.cols + x;
    const sides = sidesOf(road.stones[at]);
    if (path.includes(at) || !sides.includes(enter)) return { path, through: false };
    path.push(at);
    const leave = sides[0] === enter ? sides[1] : sides[0];
    x += STEP[leave][0];
    y += STEP[leave][1];
    enter = back(leave);
  }
  return { path, through: y === road.rows && x === road.to };
}

/** What is not picked up yet on a path that goes all the way. */
export function missedStops(road: Road, path: number[]): Stop[] {
  return road.stones.flatMap((s, i) => (s.stop && !path.includes(i) ? [s.stop] : []));
}

export function roadDone(road: Road): boolean {
  const { path, through } = followRoad(road);
  return through && missedStops(road, path).length === 0;
}

export function turnStone(road: Road, at: number): Road {
  return { ...road, stones: road.stones.map((s, i) => (i === at ? { ...s, turns: s.turns + 1 } : s)) };
}

/** Puts the first stone that differs from the answer right. */
export function hintRoad(road: Road): { road: Road; at: number } | null {
  for (const { at, turns } of road.answer) {
    const [a, b] = sidesOf({ shape: road.stones[at].shape, turns });
    if (joins(road.stones[at], a, b)) continue;
    let next = road;
    while (!joins(next.stones[at], a, b)) next = turnStone(next, at);
    return { road: next, at };
  }
  return null;
}

const pick = (rand: Rand, n: number) => Math.min(n - 1, Math.floor(rand() * n));

/** A random walk from the top of one column to the bottom of another that never crosses itself. */
function walk(cols: number, rows: number, from: number, to: number, rand: Rand): number[] {
  const seen = new Set<number>();
  const go = (x: number, y: number): number[] | null => {
    const at = y * cols + x;
    if (x < 0 || x >= cols || y < 0 || y >= rows || seen.has(at)) return null;
    seen.add(at);
    if (x === to && y === rows - 1) return [at];
    const ways = [...STEP].map((step) => ({ step, r: rand() })).sort((a, b) => a.r - b.r);
    for (const { step } of ways) {
      const rest = go(x + step[0], y + step[1]);
      if (rest) return [at, ...rest];
    }
    return null;
  };
  return go(from, 0) ?? [];
}

export function makeRoad(rules: RoadRules, rand: Rand = Math.random): Road {
  const { cols, rows, stops } = rules;
  const [min, max] = rules.route;
  const off = (n: number) => (n < min ? min - n : Math.max(0, n - max));
  let from = 0;
  let to = 0;
  let route: number[] = [];
  for (let i = 0; i < 300 && (!route.length || off(route.length)); i++) {
    const a = pick(rand, cols);
    const b = pick(rand, cols);
    const next = walk(cols, rows, a, b, rand);
    if (!route.length || off(next.length) < off(route.length)) [from, to, route] = [a, b, next];
  }

  const stones: Stone[] = Array.from({ length: cols * rows }, () => ({ shape: rand() < 0.4 ? 'straight' : 'bend', turns: pick(rand, 4) }));
  const answer = route.map((at, i) => {
    const side = (other: number) => STEP.findIndex(([dx, dy]) => at + dx + dy * cols === other);
    const enter = i === 0 ? 0 : side(route[i - 1]);
    const leave = i === route.length - 1 ? 2 : side(route[i + 1]);
    const shape = leave === back(enter) ? 'straight' : 'bend';
    const turns = shape === 'straight' ? enter % 2 : (enter + 1) % 4 === leave ? enter : leave;
    stones[at] = { shape, turns: pick(rand, 4) };
    return { at, turns };
  });
  stops.forEach((stop, i) => {
    stones[route[Math.floor(((i + 1) * route.length) / (stops.length + 1))]].stop = stop;
  });

  const road = { cols, rows, stones, from, to, answer };
  // Never hand out one that is finished already.
  return roadDone(road) ? turnStone(road, route[0]) : road;
}
