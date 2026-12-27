import { CAMP_ROW, CAMP_COL, cellKey, distPct, tileOf } from './world';
import type { BuildingId, HeroId } from '../data/types';
import { maxBuildingHp, maxTowerHp, maxWallEdgeHp, type BashHit, type Foe } from './combat';
import type { Forest, ForestPine } from './forest';
import { hitList, hitPower, reachExtra, sweepExtra } from './heroes';
import { towerRanks, wallRank } from './keep';
import { edgeDist } from './monsters';
import type { RepairSnap } from './repair';
import { inWalls, type PlotId, type Town } from './town';
import { GATE_W, sidesToMend } from './walls';

/**
 * The heroes nobody is playing. Each has a job in the camp and does it without being asked:
 * Pip guards the gate, Mira the walls between the towers, Blink fetches wood and Nana mends.
 */
export type HelperDoing = 'idle' | 'walk' | 'fight' | 'chop' | 'mend';

export type Helper = {
  id: HeroId;
  x: number;
  y: number;
  face: 1 | -1;
  doing: HelperDoing;
  /** When the next hit, chop or mend is due. */
  next: number;
  struckAt: number;
  /** The pine Blink is after. */
  tree?: string;
  /** Logs Blink carries, and whether they are on the way back with them. */
  wood: number;
  home: boolean;
};

export type Hurt = { at: { x: number; y: number }; part: BashHit; hp: number; max: number };

export type Scene = {
  town: Town;
  /** Rank of the camp's wall. 0 is no wall, so nobody has to use the gate. */
  wall: number;
  foes: Foe[];
  hurt: Hurt[];
  woods: Forest;
  chopped: Record<string, boolean>;
  /** Pines that are not Blink's to take: the one the player is chopping. */
  taken: string | null;
  /** Map tiles out of the fog. */
  seen: Set<string>;
  levelOf: (id: HeroId) => number;
};

export type HelperDeed =
  | { kind: 'hit'; by: HeroId; from: { x: number; y: number }; foes: string[]; power: number }
  | { kind: 'chop'; tree: string }
  | { kind: 'store'; wood: number; from: { x: number; y: number } }
  | { kind: 'mend'; part: BashHit; hp: number };

/** Paces, in % of the world per second. The hero being played does 18. */
const PACE: Record<HeroId, number> = { pip: 11, mira: 11, blink: 8, nana: 8 };
/** Helpers hit half as hard as when they are played, and take longer over it. */
const HELP_HIT = 0.5;
const HIT_EVERY: Record<HeroId, number> = { pip: 900, mira: 1000, blink: 1000, nana: 1000 };
const PIP_REACH = 4.4;
const BOW_REACH = 8;
/** How far from the gate Pip goes after a troll. */
const GUARD_RANGE = 13;
export const HELP_CHOP_MS = 1500;
export const MEND_MS = 1500;
const MEND_REACH = 3;
/** How far outside the wall Blink goes for wood. */
const FETCH_RANGE = 13;
const THERE = 0.4;

/** Logs Blink brings back from one trip. */
export function fetchSize(level: number): number {
  return 3 + Math.floor(level / 4);
}

/** Health Nana puts back each time. */
export function mendSize(level: number): number {
  return 2 + Math.floor(level / 5);
}

export function helperHit(level: number): number {
  return hitPower(level) * HELP_HIT;
}

/** What a hero does while somebody else is played. */
export function jobText(id: HeroId, level: number): string {
  switch (id) {
    case 'pip':
      return 'Guards the gate and shoos trolls that come close.';
    case 'mira':
      return "Shoots trolls at the walls, where the archers can't reach.";
    case 'blink':
      return `Fetches wood from small pines near the camp, ${fetchSize(level)} logs at a time.`;
    case 'nana':
      return `Mends walls, towers and buildings, ${mendSize(level)} health at a time. It costs no wood.`;
  }
}

/** Where a hero waits when there is nothing to do. */
export function helperPost(id: HeroId, town: Town): { x: number; y: number } {
  const { ring } = town;
  if (id === 'pip') return { x: town.gate - GATE_W / 2 - 1.6, y: ring.b + 2.4 };
  if (id === 'mira') return { x: (ring.l + ring.r) / 2 + 4.5, y: ring.t + 2.4 };
  const pad = town.court.find((p) => p.id === id)!;
  return { x: pad.x, y: pad.y };
}

export function makeHelper(id: HeroId, at: { x: number; y: number }): Helper {
  return { id, x: at.x, y: at.y, face: 1, doing: 'idle', next: 0, struckAt: 0, wood: 0, home: false };
}

/** The party without the hero being played. Whoever was just let go starts from where the player stood. */
export function helpersFor(now: Helper[], recruited: HeroId[], playing: HeroId, town: Town, left?: { id: HeroId; x: number; y: number }): Helper[] {
  return recruited
    .filter((id) => id !== playing)
    .map((id) => now.find((h) => h.id === id) ?? makeHelper(id, left?.id === id ? left : helperPost(id, town)));
}

/** Everything in the camp that has lost health, and where to stand to mend it. */
export function hurtParts(s: RepairSnap, town: Town): Hurt[] {
  const out: Hurt[] = [];
  const add = (at: Hurt['at'], part: BashHit, hp: number, max: number) => {
    if (max > 0 && hp < max) out.push({ at, part, hp, max });
  };
  const { ring } = town;
  const cx = (ring.l + ring.r) / 2;
  const cy = (ring.t + ring.b) / 2;
  const sides = [{ x: cx, y: ring.t + 2 }, { x: ring.l + 2, y: cy }, { x: ring.r - 2, y: cy }, { x: town.gate - GATE_W / 2 - 3, y: ring.b - 1.5 }];
  const rank = wallRank(s);
  for (const i of sidesToMend(s.outposts, rank)) {
    const yard = town.yards.find((y) => y.side === i);
    const at = sides[i] ?? (yard ? { x: (yard.l + yard.r) / 2, y: yard.b - 2.5 } : null);
    if (at) add(at, { kind: 'wall', i }, s.wallHp[i] ?? maxWallEdgeHp(rank), maxWallEdgeHp(rank));
  }
  towerRanks(s).forEach((level, i) => {
    const slot = town.slots[i];
    const max = maxTowerHp(level > 0, level);
    add({ x: slot.x + (slot.x < cx ? 2.4 : -2.4), y: slot.y + (slot.y < cy ? 2 : -1) }, { kind: 'tower', i }, s.towerHp[i] ?? max, max);
  });
  for (const id of Object.keys(s.buildingLevels) as BuildingId[]) {
    const plot = town.plots[id as PlotId];
    const max = maxBuildingHp(id, s.buildingLevels[id] ?? 0);
    if (plot) add({ x: plot.x, y: plot.y + 2.6 }, { kind: 'building', id }, s.buildingHp[id] ?? max, max);
  }
  return out;
}

const far = (a: { x: number; y: number }, b: { x: number; y: number }) => distPct(a.x, a.y, b.x, b.y);

function closest<T>(list: T[], score: (t: T) => number): T | undefined {
  let best: T | undefined;
  let low = Infinity;
  for (const t of list) {
    const n = score(t);
    if (n < low) {
      low = n;
      best = t;
    }
  }
  return best;
}

/** Walks towards a point. With a wall up, those on foot go in and out through the gate. */
function walk(h: Helper, to: { x: number; y: number }, scene: Scene, dt: number): { h: Helper; there: boolean } {
  const { ring, yards } = scene.town;
  let aim = to;
  if (scene.wall > 0 && h.id !== 'blink') {
    const inside = inWalls(ring, yards, h);
    if (inside !== inWalls(ring, yards, to)) {
      const x = scene.town.gate;
      const door = { x, y: ring.b + (inside ? -1 : 1) };
      // Line up with the opening, then go straight through it.
      aim = Math.abs(h.x - x) > 1.2 ? door : { x, y: ring.b + (inside ? 1.5 : -1.5) };
    }
  }
  const d = far(h, aim);
  const step = PACE[h.id] * dt;
  const there = aim === to && d <= Math.max(THERE, step);
  if (there) return { h, there };
  const k = Math.min(1, step / d);
  const face = aim.x > h.x + 0.3 ? 1 : aim.x < h.x - 0.3 ? -1 : h.face;
  return { h: { ...h, x: h.x + (aim.x - h.x) * k, y: h.y + (aim.y - h.y) * k, face, doing: 'walk' }, there };
}

/**
 * A gate opens for a helper only while they walk through it. That is how it looks: raiders are stopped at the
 * line of the wall all the same, so nobody slips in behind them. Blink flies over.
 */
export function opensGate(h: Helper, [from, to]: [number, number], y: number): boolean {
  return h.id !== 'blink' && h.doing === 'walk' && h.x >= from && h.x <= to && Math.abs(h.y - y) <= 2.4;
}

function goPost(h: Helper, scene: Scene, dt: number): Helper {
  const went = walk(h, helperPost(h.id, scene.town), scene, dt);
  return went.there ? { ...h, doing: 'idle' } : went.h;
}

function fight(h: Helper, foe: Foe, reach: number, scene: Scene, now: number, deeds: HelperDeed[]): Helper {
  const face = foe.x >= h.x ? 1 : -1;
  if (now < h.next) return { ...h, face, doing: 'fight' };
  const level = scene.levelOf(h.id);
  deeds.push({ kind: 'hit', by: h.id, from: { x: h.x, y: h.y }, foes: hitList(scene.foes, foe, h, reach, sweepExtra(h.id, level)), power: helperHit(level) });
  return { ...h, face, doing: 'fight', next: now + HIT_EVERY[h.id], struckAt: now };
}

function stepPip(h: Helper, scene: Scene, now: number, dt: number, deeds: HelperDeed[]): Helper {
  const { ring, yards } = scene.town;
  const post = helperPost('pip', scene.town);
  const foe = closest(
    scene.foes.filter((f) => inWalls(ring, yards, f) || far(f, post) <= GUARD_RANGE),
    (f) => edgeDist(h, f)
  );
  if (!foe) return goPost(h, scene, dt);
  // Over the wall counts as in reach, so Pip never has to go round for a troll on the other side.
  if (edgeDist(h, foe) <= PIP_REACH - 0.6) return fight(h, foe, PIP_REACH, scene, now, deeds);
  return walk(h, foe, scene, dt).h;
}

function stepMira(h: Helper, scene: Scene, now: number, dt: number, deeds: HelperDeed[]): Helper {
  const { ring, yards } = scene.town;
  const reach = BOW_REACH + reachExtra('mira', scene.levelOf('mira'));
  const foe = closest(scene.foes, (f) => edgeDist(h, f));
  if (foe && edgeDist(h, foe) <= reach) return fight(h, foe, reach, scene, now, deeds);
  const coming = closest(scene.foes, (f) => far(f, { x: (ring.l + ring.r) / 2, y: (ring.t + ring.b) / 2 }));
  if (!coming) return goPost(h, scene, dt);
  if (inWalls(ring, yards, coming)) return walk(h, coming, scene, dt).h;
  // To the inside of the wall, right across from the nearest one outside.
  const to = {
    x: Math.max(ring.l + 2.2, Math.min(ring.r - 2.2, coming.x)),
    y: Math.max(ring.t + 2.2, Math.min(ring.b - 2.2, coming.y)),
  };
  const went = walk(h, to, scene, dt);
  return went.there ? { ...h, face: coming.x >= h.x ? 1 : -1, doing: 'idle' } : went.h;
}

/** Small pines close to the camp. The big ones, the ones on gold and the ones the goal asks for are the player's. */
export function mayFetch(pine: ForestPine, scene: Pick<Scene, 'town' | 'woods' | 'chopped' | 'taken' | 'seen'>): boolean {
  if (pine.main || scene.chopped[pine.id] || pine.id === scene.taken) return false;
  const { l, r, t, b } = scene.town.ring;
  const dx = Math.max(l - pine.x, 0, pine.x - r);
  const dy = Math.max(t - pine.y, 0, pine.y - b);
  if (Math.hypot(dx, dy) > FETCH_RANGE) return false;
  const at = tileOf(pine.x, pine.y);
  return scene.seen.has(cellKey(at.c, at.r)) || (at.c === CAMP_COL && at.r === CAMP_ROW);
}

function stepBlink(h: Helper, scene: Scene, now: number, dt: number, deeds: HelperDeed[]): Helper {
  const full = h.wood >= fetchSize(scene.levelOf('blink'));
  const old = h.tree ? scene.woods.byId.get(h.tree) : undefined;
  const pine =
    full || h.home ? undefined : old && mayFetch(old, scene) ? old : closest(scene.woods.pines.filter((p) => mayFetch(p, scene)), (p) => far(p, h));
  if (!pine) {
    if (!h.wood) return goPost({ ...h, home: false, tree: undefined }, scene, dt);
    const door = { x: scene.town.plots.store.x + 3.4, y: scene.town.plots.store.y + 3 };
    const went = walk({ ...h, home: true, tree: undefined }, door, scene, dt);
    if (!went.there) return went.h;
    deeds.push({ kind: 'store', wood: h.wood, from: { x: h.x, y: h.y } });
    return { ...went.h, wood: 0, home: false };
  }
  // Beside the trunk, on the side they come from.
  const side = h.x <= pine.x ? -1 : 1;
  const next: Helper = h.tree === pine.id ? h : { ...h, tree: pine.id, doing: 'walk' };
  if (next.doing !== 'chop') {
    const went = walk(next, { x: pine.x + side * 1.6, y: pine.y + 0.3 }, scene, dt);
    return went.there ? { ...next, face: side === -1 ? 1 : -1, doing: 'chop', next: now + HELP_CHOP_MS } : went.h;
  }
  if (now < next.next) return next;
  deeds.push({ kind: 'chop', tree: pine.id });
  return { ...next, wood: next.wood + pine.wood, tree: undefined, doing: 'walk' };
}

function stepNana(h: Helper, scene: Scene, now: number, dt: number, deeds: HelperDeed[]): Helper {
  const raid = scene.foes.length > 0;
  // What is broken right down waits until the trolls are gone, or it would only break again.
  const todo = scene.hurt.filter((q) => q.hp > 0 || !raid);
  const job = closest(todo, (q) => far(q.at, h) + (q.hp / q.max) * 12);
  if (!job) return goPost(h, scene, dt);
  if (far(job.at, h) > (h.doing === 'mend' ? MEND_REACH : THERE)) {
    const went = walk(h, job.at, scene, dt);
    if (!went.there) return went.h;
  }
  if (h.doing !== 'mend') return { ...h, doing: 'mend', next: now + MEND_MS };
  if (now < h.next) return h;
  deeds.push({ kind: 'mend', part: job.part, hp: mendSize(scene.levelOf('nana')) });
  return { ...h, next: now + MEND_MS, struckAt: now };
}

const STEP = { pip: stepPip, mira: stepMira, blink: stepBlink, nana: stepNana };

/** One moment of everybody's work, and what comes of it. Trolls that guard a place in the woods are left to the player. */
export function stepHelpers(helpers: Helper[], scene: Scene, now: number, dt: number): { helpers: Helper[]; deeds: HelperDeed[] } {
  const deeds: HelperDeed[] = [];
  const raiders = { ...scene, foes: scene.foes.filter((f) => f.hp > 0 && !f.still) };
  return { helpers: helpers.map((h) => STEP[h.id](h, raiders, now, dt, deeds)), deeds };
}
