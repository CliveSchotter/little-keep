import { FORT, hordeSize, type Foe } from './combat';

/** Wait before the first group of a chapter, counted from the hero's first steps. */
export const FIRST_RAID_MS = 9000;
/** Wait between the groups a chapter sends. */
export const CHAPTER_RAID_MS = 26000;
/** Once a chapter has sent its groups, small raids keep coming this long after the last troll is gone. */
export const PATROL_MS = 45000;

/** How long until the next group sets off, or null while a patrol must wait for the field to clear. */
export function nextRaidDelay(sent: number, cap: number, living: number): number | null {
  if (sent <= 0) return FIRST_RAID_MS;
  if (sent < cap) return CHAPTER_RAID_MS;
  return living > 0 ? null : PATROL_MS;
}

/** Chapter groups grow one by one. The patrols after them are only as big as the first. */
export function raidSize(levelN: number, wave: number, cap: number): number {
  return hordeSize(levelN, wave > cap ? 1 : wave);
}

/** The raids that still have a troll about, by name. Trolls guarding a place are not a raid. */
export function raidsOut(foes: Foe[]): Set<string> {
  return new Set(foes.filter((f) => f.hp > 0 && !f.still).map((f) => f.id.replace(/-[^-]+$/, '')));
}

export function inCamp(f: { x: number; y: number }): boolean {
  return f.x >= FORT.l && f.x <= FORT.r && f.y >= FORT.t && f.y <= FORT.b;
}

const ELBOW_ROOM = 3;

/** Nudges trolls in the camp apart, so two on the same spot never look like one. */
export function spreadOut(foes: Foe[], step: number): Foe[] {
  return foes.map((f, i) => {
    if (f.hp <= 0 || !inCamp(f)) return f;
    let dx = 0;
    let dy = 0;
    foes.forEach((o, j) => {
      if (i === j || o.hp <= 0) return;
      const d = Math.hypot(f.x - o.x, f.y - o.y);
      if (d >= ELBOW_ROOM) return;
      const a = d > 0.01 ? Math.atan2(f.y - o.y, f.x - o.x) : i > j ? 0 : Math.PI;
      dx += Math.cos(a);
      dy += Math.sin(a);
    });
    const push = Math.hypot(dx, dy);
    if (push < 0.01) return f;
    const next = { ...f, x: f.x + (dx / push) * step, y: f.y + (dy / push) * step };
    return inCamp(next) ? next : f;
  });
}

export type TrollMark = { id: string; x: number; y: number; deg: number; count: number; edge: boolean };

type Size = { width: number; height: number };

const SIDE = 42;
const TOP = 126;
const BOTTOM = 170;
const MERGE = 50;

/**
 * Where to draw the red markers, in screen pixels. A troll out of view gets one at the edge that points to it,
 * shared by trolls in the same direction. A troll in the camp gets one over its head.
 */
export function trollMarks(
  foes: Foe[],
  cam: { x: number; y: number },
  world: { w: number; h: number },
  box: Size
): TrollMark[] {
  const marks: TrollMark[] = [];
  if (world.w <= 0 || box.width <= 0) return marks;
  for (const f of foes) {
    if (f.hp <= 0) continue;
    const tx = (f.x / 100) * world.w + cam.x;
    const ty = (f.y / 100) * world.h + cam.y;
    const x = Math.max(SIDE, Math.min(box.width - SIDE, tx));
    const y = Math.max(TOP, Math.min(box.height - BOTTOM, ty));
    if (Math.hypot(tx - x, ty - y) <= 24) {
      if (inCamp(f)) marks.push({ id: f.id, x: tx, y: ty - 52, deg: 90, count: 1, edge: false });
      continue;
    }
    const near = marks.find((m) => m.edge && Math.hypot(m.x - x, m.y - y) < MERGE);
    if (near) near.count += 1;
    else marks.push({ id: f.id, x, y, deg: (Math.atan2(ty - y, tx - x) * 180) / Math.PI, count: 1, edge: true });
  }
  return marks;
}
