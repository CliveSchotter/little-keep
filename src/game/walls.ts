import { HUT_FROM } from '../data/campaign';
import { towerRanks, wallRank, type KeepSnap } from './keep';
import type { Town } from './town';
import { CAMP, FORT_NAMES } from './world';

/** What each wall is called, from the first one up. The wall has the rank of the weakest corner tower. */
export const WALL_NAMES: readonly string[] = FORT_NAMES;
export const WALL_MAX_RANK = WALL_NAMES.length - 1;

/** `down` is broken through: only stumps are left and anyone can walk over them. */
export type WallLook = 'ok' | 'hurt' | 'down';

export function wallLook(hp: number, max: number): WallLook {
  if (hp <= 0) return 'down';
  return hp < max / 2 ? 'hurt' : 'ok';
}

/** The opening in the south wall, in % of the world. */
export const GATE_W = 5.94;

/** A straight stretch of wall, in % of the world. It runs right when `flat`, and down when not. */
export type WallRun = { flat: boolean; x: number; y: number; length: number };

export type Walls = Pick<Town, 'ring' | 'yards'>;

/** The two sides of the gate, which stays on the road. */
export const GATE = [CAMP.x - GATE_W / 2, CAMP.x + GATE_W / 2];

/** One side of the wall, in the order of `WALL_EDGES`. The south side leaves the gate open and goes round the mine yards. */
export function wallRuns({ ring, yards }: Walls, edge: number): WallRun[] {
  const { l, r, t, b } = ring;
  if (edge === 1 || edge === 2) return [{ flat: false, x: edge === 1 ? l : r, y: t, length: b - t }];
  if (edge === 0) return [{ flat: true, x: l, y: t, length: r - l }];
  const runs: WallRun[] = [];
  let x = l;
  for (const [from, to] of [GATE, ...yards.map((y) => [y.l, y.r])].sort((p, q) => p[0] - q[0])) {
    if (from > x) runs.push({ flat: true, x, y: b, length: from - x });
    x = Math.max(x, to);
  }
  if (r > x) runs.push({ flat: true, x, y: b, length: r - x });
  for (const y of yards) {
    runs.push(
      { flat: false, x: y.l, y: y.t, length: y.b - y.t },
      { flat: false, x: y.r, y: y.t, length: y.b - y.t },
      { flat: true, x: y.l, y: y.b, length: y.r - y.l }
    );
  }
  return runs;
}

/** Whole pieces along a stretch, as [start, size] in px. They stretch a little to fit, and always touch. */
export function wallPieces(length: number, piece: number): [number, number][] {
  const n = Math.max(1, Math.round(length / piece));
  const cut = (i: number) => Math.round((i * length) / n);
  return Array.from({ length: n }, (_, i) => [cut(i), cut(i + 1) - cut(i)]);
}

/** The point of the wall closest to `p`. */
export function wallPoint(walls: Walls, p: { x: number; y: number }): { x: number; y: number } {
  const points = [0, 1, 2, 3].flatMap((edge) => wallRuns(walls, edge)).map((run) => ({
    x: run.flat ? Math.max(run.x, Math.min(run.x + run.length, p.x)) : run.x,
    y: run.flat ? run.y : Math.max(run.y, Math.min(run.y + run.length, p.y)),
  }));
  const far = (q: { x: number; y: number }) => Math.hypot(q.x - p.x, q.y - p.y);
  return points.reduce((best, q) => (far(q) < far(best) ? q : best));
}

/** The next wall and what it takes: the corner towers that are ready for it, and the hut if that is what it waits for. */
export type WallStep = { rank: number; name: string; have: number; text: string };

/** Null once the wall is as strong as it gets. `levelsSeen` is how many maps are won; left out, the story holds nothing back. */
export function nextWall(s: KeepSnap & { levelsSeen?: number }): WallStep | null {
  const rank = wallRank(s) + 1;
  if (rank > WALL_MAX_RANK) return null;
  const name = WALL_NAMES[rank];
  const have = towerRanks(s).filter((n) => n >= rank).length;
  const step = { rank, name, have };
  if (rank === 1) return { ...step, text: `Build a tower on all four corners (${have} of 4).` };
  if (Math.max(1, s.buildingLevels.castle ?? 1) >= rank) return { ...step, text: `Upgrade all four towers to ${FORT_NAMES[rank]} (${have} of 4).` };
  const from = HUT_FROM[rank] ?? 1;
  const when = (s.levelsSeen ?? Infinity) + 1 < from ? `, from level ${from}` : '';
  return { ...step, text: `Grow the Camp Hut to level ${rank}${when}. Then upgrade all four towers.` };
}
