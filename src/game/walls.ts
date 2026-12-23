import { HUT_FROM } from '../data/campaign';
import { maxWallEdgeHp } from './combat';
import { towerRanks, wallRank, type KeepSnap } from './keep';
import type { MonsterKind } from './monsters';
import { WALL_SIDES, drawScale, openYards, type Town } from './town';
import { CAMP, FORT_NAMES } from './world';

/** What each wall is called, from the first one up. The wall has the rank of the weakest corner tower. */
export const WALL_NAMES = ['', 'log palisade', "knight's wall", 'ironthorn wall', 'rune wall'] as const;
export const WALL_MAX_RANK = WALL_NAMES.length - 1;

/** What each wall does in a raid besides standing there. It keeps the powers of the ones before it. */
export const WALL_POWERS = [
  '',
  '',
  'Goblins are too small to hurt it much.',
  'Its thorns prickle everyone who bashes it.',
  'Its runes flash and daze everyone who bashes it.',
] as const;

/** What a bash takes off a side: a goblin's counts half from the knight's wall on. */
export function wallBash(rank: number, kind: MonsterKind | undefined, bash: number): number {
  return rank >= 2 && kind === 'goblin' ? bash / 2 : bash;
}

/** What the thorns take off whoever bashes the wall, each time. */
export function thornPrick(rank: number): number {
  return rank >= 3 ? 0.25 : 0;
}

export const RUNE_EVERY_MS = 8000;
export const RUNE_DAZE_MS = 2000;

/** Whether the runes of a side flash now that somebody bashes it. `last` is when they did before. */
export function runesFlash(rank: number, last: number | undefined, now: number): boolean {
  return rank >= 4 && (last === undefined || now - last >= RUNE_EVERY_MS);
}

/** `down` is broken through: only stumps are left and anyone can walk over them. */
export type WallLook = 'ok' | 'hurt' | 'down';

export function wallLook(hp: number, max: number): WallLook {
  if (hp <= 0) return 'down';
  return hp < max / 2 ? 'hurt' : 'ok';
}

/** The opening in the south wall, in % of the world, before `drawScale`. */
export const GATE_W = 5.94;

/** A straight stretch of wall, in % of the world. It runs right when `flat`, and down when not. */
export type WallRun = { flat: boolean; x: number; y: number; length: number };

export type Walls = Pick<Town, 'ring' | 'yards'>;

/** The two sides of the gate, which stays on the road. */
export const GATE = [CAMP.x - GATE_W / 2, CAMP.x + GATE_W / 2];

/** The sides that stand, by their number: north, west, east and south, then those of its mine yards. */
export function wallSides({ yards }: Walls): number[] {
  return [0, 1, 2, 3, ...yards.map((y) => y.side)];
}

/** One side of the wall. The south side leaves room for its `gateways`. */
export function wallRuns({ ring, yards }: Walls, side: number): WallRun[] {
  const { l, r, t, b } = ring;
  if (side === 1 || side === 2) return [{ flat: false, x: side === 1 ? l : r, y: t, length: b - t }];
  if (side === 0) return [{ flat: true, x: l, y: t, length: r - l }];
  if (side > 3) {
    return yards
      .filter((y) => y.side === side)
      .flatMap((y) => [
        { flat: false, x: y.l, y: y.t, length: y.b - y.t },
        { flat: false, x: y.r, y: y.t, length: y.b - y.t },
        { flat: true, x: y.l, y: y.b, length: y.r - y.l },
      ]);
  }
  const runs: WallRun[] = [];
  let x = l;
  for (const [from, to] of gateways({ ring, yards }).sort((p, q) => p[0] - q[0])) {
    if (from > x) runs.push({ flat: true, x, y: b, length: from - x });
    x = Math.max(x, to);
  }
  if (r > x) runs.push({ flat: true, x, y: b, length: r - x });
  return runs;
}

/** The ways through the south wall, as [west, east]: the camp's gate, then the door to each mine yard. */
export function gateways({ yards }: Walls): [number, number][] {
  const half = (GATE_W / 2) * drawScale(yards);
  return [[CAMP.x - half, CAMP.x + half], ...yards.map((y) => y.door)];
}

/** How close the hero comes before a gate opens, how close a raider keeps it shut, and where the hero walks through it. */
const GATE_NEAR = 5;
const GATE_RAIDER = 6;
const GATE_THROUGH = 2.4;

/**
 * Whether a gate stands open. It opens for the hero. With a raider in front of it, it stays shut until the hero is right in it.
 * This is only how it looks: raiders bash the gate like the rest of the south side, and the hero always gets through.
 */
export function gateOpen([from, to]: [number, number], y: number, hero: { x: number; y: number }, raiders: { x: number; y: number }[]): boolean {
  const far = (p: { x: number; y: number }) => Math.hypot(p.x - (from + to) / 2, p.y - y);
  return far(hero) <= (raiders.some((r) => far(r) <= GATE_RAIDER) ? GATE_THROUGH : GATE_NEAR);
}

/** Whole pieces along a stretch, as [start, size] in px. They stretch a little to fit, and always touch. */
export function wallPieces(length: number, piece: number): [number, number][] {
  const n = Math.max(1, Math.round(length / piece));
  const cut = (i: number) => Math.round((i * length) / n);
  return Array.from({ length: n }, (_, i) => [cut(i), cut(i + 1) - cut(i)]);
}

/** The point of the wall closest to `p`. */
export function wallPoint(walls: Walls, p: { x: number; y: number }): { x: number; y: number } {
  const points = wallSides(walls).flatMap((side) => wallRuns(walls, side)).map((run) => ({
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

/** The health of every side of a new wall, mine yards that are yet to come included. */
export function fullWallHp(rank: number): number[] {
  return Array<number>(WALL_SIDES).fill(maxWallEdgeHp(rank));
}

/** What walls had before each of them got its own power. */
const OLD_WALL_HP = [0, 46, 60, 74, 88];

/**
 * The health of a saved wall. Saves from before the new walls have four sides, and lower numbers: they keep the same
 * share of their health, so a whole wall stays whole and a broken side stays broken.
 */
export function savedWallHp(saved: number[] | undefined, rank: number): number[] {
  const full = fullWallHp(rank);
  if (saved?.length === WALL_SIDES) return saved;
  if (saved?.length !== 4 || rank < 1) return full;
  return full.map((max, i) => (i < 4 ? Math.min(max, Math.ceil((saved[i] / OLD_WALL_HP[rank]) * max)) : max));
}

/** Sides that can be hurt and mended: the camp's four, and those of the mine yards inside the wall. */
export function sidesToMend(outposts: boolean[] | undefined, rank: number): number[] {
  return [0, 1, 2, 3, ...openYards(outposts, rank).map((i) => 4 + i)];
}
