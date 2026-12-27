import { landData } from './town';

type Point = { x: number; y: number };
/** An oval nobody walks into. */
export type Block = Point & { rx: number; ry: number };

/** Boulders are drawn a little wider than the ground they stand on, so there is always a way between two of them. */
const ROCK_FOOT = 0.55;
/** A pine rises this far above its trunk, so the ones south of something need to stand back. */
const PINE_RISE = 4;

const BLOCKS: Record<number, Block[]> = {};

/** Open water and boulders of a map. Brooks are shallow and ice holds, so neither is in the way. */
export function blocksOf(n: number): Block[] {
  return (BLOCKS[n] ??= [
    ...(landData(n).ice ? [] : (landData(n).lakes ?? [])).map(([x, y, rx, ry]) => ({ x, y, rx, ry })),
    ...(landData(n).rocks ?? []).map(([x, y, r]) => ({ x, y, rx: r * ROCK_FOOT, ry: r * ROCK_FOOT })),
  ]);
}

const inside = (b: Block, p: Point) => Math.hypot((p.x - b.x) / b.rx, (p.y - b.y) / b.ry);

/** Keeps a step out of what is in the way: it slides along the edge, on the side that leads on. */
export function stepRound(blocks: Block[], from: Point, to: Point): Point {
  const block = blocks.find((b) => inside(b, to) < 1);
  if (!block) return to;
  const { x, y, rx, ry } = block;
  const step = Math.hypot(to.x - from.x, to.y - from.y);
  // Which way round is shorter, seen from the middle of the block.
  const turn = (from.x - x) * (to.y - from.y) - (from.y - y) * (to.x - from.x) >= 0 ? 1 : -1;
  const a = Math.atan2((from.y - y) / ry, (from.x - x) / rx) + (turn * step) / Math.min(rx, ry);
  return { x: x + Math.cos(a) * rx * 1.01, y: y + Math.sin(a) * ry * 1.01 };
}

function lineDist(line: number[][], x: number, y: number): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    const dy = y - (ay + (by - ay) * t);
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), dy > 0 ? Math.max(0, dy - PINE_RISE * 0.5) : dy));
  }
  return best;
}

const ROAD_WIDTH = 2.2;

export function nearRoad(n: number, x: number, y: number): boolean {
  return landData(n).roads.some((road) => lineDist(road, x, y) < ROAD_WIDTH);
}

/** Water, boulders, wheat and toadstool rings, with room for a tree to stand beside them without covering them. */
export function onFeature(n: number, x: number, y: number): boolean {
  const d = landData(n);
  const oval = (cx: number, cy: number, rx: number, ry: number) => Math.hypot((x - cx) / rx, (y - cy) / (y > cy ? ry + PINE_RISE * 0.6 : ry)) < 1;
  return (
    (d.water ?? []).some(([w, line]) => lineDist(line, x, y) < w / 2 + 1.2) ||
    (d.lakes ?? []).some(([cx, cy, rx, ry]) => oval(cx, cy, rx + 1.6, ry + 1.2)) ||
    (d.rocks ?? []).some(([cx, cy, r]) => oval(cx, cy, r * 0.8 + 1, r * 0.7 + 0.5)) ||
    (d.rings ?? []).some(([cx, cy, r]) => oval(cx, cy, r + 2.4, r * 0.75 + 1.6)) ||
    (d.fields ?? []).some(([l, r, t, b]) => x > l - 1.6 && x < r + 1.6 && y > t - 1 && y < b + PINE_RISE + 0.6)
  );
}
