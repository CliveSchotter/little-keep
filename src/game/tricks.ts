import type { Foe } from './combat';
import { MONSTERS, makeFoe, monsterOf, type MonsterKind } from './monsters';
import type { Ring } from './town';
import type { TowerSlot } from './towers';

/** What some monsters can do besides walking and bashing. Each has its own answer, told when they first come. */
export type Trick = 'dig' | 'fly' | 'split' | 'hide' | 'shield' | 'freeze';

const does = (foe: Pick<Foe, 'kind'>, trick: Trick) => monsterOf(foe).trick === trick;

export const flies = (foe: Pick<Foe, 'kind'>) => does(foe, 'fly');
/** Tower arrows bounce off. Heroes reach round the shield. */
export const shielded = (foe: Pick<Foe, 'kind'>) => does(foe, 'shield');

/** Long enough to run over and stop it. */
export const DIG_MS = 3200;
const DIG_DEPTH = 3.4;

/** At the camp's own wall a digger goes under it instead of bashing. */
export function startDig(foe: Foe, side: number, now: number): Foe | null {
  return does(foe, 'dig') && side < 4 && !foe.digsUntil ? { ...foe, digsUntil: now + DIG_MS, digsSide: side } : null;
}

export const digging = (foe: Foe, now: number) => foe.digsUntil !== undefined && now < foe.digsUntil;

/** Comes up on the inside once it is through. */
export function comeUp(foe: Foe, ring: Ring, now: number): Foe {
  if (foe.digsUntil === undefined || now < foe.digsUntil) return foe;
  const { digsUntil: _, digsSide: side, ...rest } = foe;
  if (side === 0) return { ...rest, y: ring.t + DIG_DEPTH };
  if (side === 1) return { ...rest, x: ring.l + DIG_DEPTH };
  if (side === 2) return { ...rest, x: ring.r - DIG_DEPTH };
  return { ...rest, y: ring.b - DIG_DEPTH };
}

/** Every slime that has just been hit apart leaves two small ones. They belong to the same raid. */
export function splitUp(foes: Foe[], map: number): Foe[] {
  if (!foes.some((f) => f.hp <= 0 && !f.split && does(f, 'split'))) return foes;
  return foes.flatMap((f) => {
    if (f.hp > 0 || f.split || !does(f, 'split')) return [f];
    const small = [-1.7, 1.7].map((dx, i) => ({ ...makeFoe('slimelet', map, `${f.id}s${i}`, { x: f.x + dx, y: f.y + 0.4 }), ...(f.wild ? { wild: true } : {}) }));
    return [{ ...f, split: true }, ...small];
  });
}

/** How near a hero must be to see a hidden one. Farther than any hero hits. */
export const SEE_REACH = 13;

/** Nobody sees it, so archers and helpers leave it alone too. */
export const hidden = (foe: Foe) => does(foe, 'hide') && !foe.seen && foe.hp > 0;

/** Once it is seen, or starts to bash, it stays in sight. */
export function lookFor(foes: Foe[], hero: { x: number; y: number }): Foe[] {
  if (!foes.some(hidden)) return foes;
  return foes.map((f) => (hidden(f) && (f.nextBash > 0 || Math.hypot(f.x - hero.x, f.y - hero.y) <= SEE_REACH) ? { ...f, seen: true } : f));
}

export const FREEZE_MS = 6000;
export const FREEZE_EVERY_MS = 9000;
export const FREEZE_REACH = 14;
/** It stands still to cast. */
const CAST_MS = 900;

/** The tower each spell caster freezes now, if one is near enough. `until` tells how long towers are frozen already, by their `i`. */
export function castFrost(foes: Foe[], towers: TowerSlot[], until: Record<number, number>, now: number): { foes: Foe[]; froze: number[] } {
  const froze: number[] = [];
  const next = foes.map((f) => {
    if (f.hp <= 0 || !does(f, 'freeze') || now < (f.nextSpell ?? 0) || now < (f.dazedUntil ?? 0)) return f;
    const near = towers
      .filter((s) => (until[s.i] ?? 0) <= now && !froze.includes(s.i))
      .map((s) => ({ i: s.i, d: Math.hypot(s.x - f.x, s.y - f.y) }))
      .filter((s) => s.d <= FREEZE_REACH)
      .sort((a, b) => a.d - b.d)[0];
    if (!near) return f;
    froze.push(near.i);
    return { ...f, nextSpell: now + FREEZE_EVERY_MS, castsUntil: now + CAST_MS };
  });
  return froze.length ? { foes: next, froze } : { foes, froze };
}

/** The monster that shows up for the first time on a map. */
export function newFoeOn(map: number): MonsterKind | undefined {
  return (Object.keys(MONSTERS) as MonsterKind[]).find((k) => MONSTERS[k].from === map && MONSTERS[k].news);
}
