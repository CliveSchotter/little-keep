import { hurt } from './heroes';
import type { Foe } from './combat';
import { shielded } from './tricks';
import { distPct } from './world';

export type TowerSlot = { i: number; x: number; y: number };
/** An arrow on its way: which tower sent it and from where, where it is going, and when it gets there. */
export type TowerShot = { tower: number; from: { x: number; y: number }; level: number; foe: string; x: number; y: number; at: number; lands: number };

/** How far the archer of a level 1 tower shoots, in % of the world, before what the town adds. */
export const TOWER_RANGE = 8.75;
/** What every tower level after that adds: enough to see the ring grow, and still short of the middle of a grown camp's walls. */
const RANGE_PER_LEVEL = 2;
/** The towers share one beat, and each time one of them shoots. */
export const TOWER_SHOT_MS = 480;
export const ARROW_MS = 230;

/** How far a tower's archer shoots, from the tower's slot. It covers a corner, not the walls between. */
export function towerRange(level: number, extra = 0): number {
  return TOWER_RANGE + RANGE_PER_LEVEL * (Math.max(1, level) - 1) + extra;
}

/**
 * What an arrow takes off a troll. Trolls get tougher from map to map, and every town starts with new towers,
 * so the archers of later maps are better shots from the start.
 */
export function arrowHit(level: number, map = 1): number {
  return (1 + 0.25 * (Math.max(1, level) - 1)) * (1 + 0.1 * (Math.max(1, map) - 1));
}

/** The troll a tower aims at: the first one within its range, and one with a shield only when there is no other. `extra` is what the town adds to it, see `towerExtra`. */
export function towerTarget(slot: TowerSlot, level: number, hp: number, foes: Foe[], extra = 0): Foe | null {
  if (level < 1 || hp <= 0) return null;
  const near = foes.filter((f) => f.hp > 0 && distPct(slot.x, slot.y, f.x, f.y) <= towerRange(level, extra));
  return near.find((f) => !shielded(f)) ?? near[0] ?? null;
}

/**
 * The next tower to shoot. They take turns, starting after the one that shot last (`last` is its `i`).
 * The slots can be any towers in any order: levels and health are looked up by each slot's `i`.
 */
export function nextTowerShot(slots: TowerSlot[], last: number, levels: number[], hps: number[], foes: Foe[], now: number, extra = 0): TowerShot | null {
  const from = slots.findIndex((s) => s.i === last);
  for (let n = 1; n <= slots.length; n++) {
    const slot = slots[(from + n) % slots.length];
    const level = levels[slot.i] ?? 0;
    const foe = towerTarget(slot, level, hps[slot.i] ?? 1, foes, extra);
    if (foe) return { tower: slot.i, from: { x: slot.x, y: slot.y }, level, foe: foe.id, x: foe.x, y: foe.y, at: now, lands: now + ARROW_MS };
  }
  return null;
}

/** Trolls after an arrow lands. `shooed` is the one it sent running, if it did. */
export function landArrow(foes: Foe[], shot: TowerShot, map = 1): { foes: Foe[]; shooed: Foe | null } {
  let shooed: Foe | null = null;
  const next = foes.map((f) => {
    if (f.id !== shot.foe || f.hp <= 0) return f;
    if (shielded(f)) return { ...f, blockedAt: shot.lands };
    const after = { ...f, hp: hurt(f, arrowHit(shot.level, map)).hp };
    if (after.hp <= 0) shooed = after;
    return after;
  });
  return { foes: next, shooed };
}

/** Trolls stop this far from a tower to bash it. */
export const TOWER_GAP = 4.4;
/** A troll nearer than this to the tower's middle would stand in front of the archer. */
const TOWER_SIDE = 3.6;

/** A troll that comes at a tower from behind walks round to its side, so it never covers the archer. Null once it is there. */
export function roundTower(foe: { x: number; y: number }, slot: TowerSlot, step: number): { x: number; y: number } | null {
  const dx = foe.x - slot.x;
  const dy = foe.y - slot.y;
  if (dy > -0.5 || Math.abs(dx) >= TOWER_SIDE) return null;
  const r = Math.max(TOWER_GAP, Math.hypot(dx, dy));
  const a = Math.atan2(dy, dx) + ((dx < 0 ? -1 : 1) * step) / r;
  return { x: slot.x + Math.cos(a) * r, y: slot.y + Math.sin(a) * r };
}
