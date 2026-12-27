import type { Foe } from './combat';
import { hitPower, hurt } from './heroes';
import { edgeDist } from './monsters';
import { hidden } from './tricks';

/**
 * What the keeper's sword gives the hero who carries it. `dragonfire` is a great swing that needs time to come back;
 * `carry` doubles what fits in the pack instead. Change this one word to try the other.
 */
export type SwordPower = 'dragonfire' | 'carry';
export const SWORD_POWER = 'dragonfire' as SwordPower;

export const DRAGONFIRE = {
  name: 'Dragonfire',
  /** How far from the hero it burns, in % of the world. */
  reach: 13,
  /** How many of the hero's own hits it lands on each enemy. */
  hits: 4,
  rechargeMs: 20000,
  /** Enemies it beats drop this many times their coins. */
  gold: 2,
} as const;

/** The pack holds twice as much with the sword, when that is its power. */
export function swordDoublesPack(hasSword: boolean): boolean {
  return hasSword && SWORD_POWER === 'carry';
}

/** The hero can call Dragonfire. */
export function hasDragonfire(hasSword: boolean): boolean {
  return hasSword && SWORD_POWER === 'dragonfire';
}

/** What the sword gives, in words for the player. */
export function swordText(): { name: string; text: string } {
  return SWORD_POWER === 'carry'
    ? { name: 'Strong Arm', text: 'The backpack holds twice as much wood and gold.' }
    : {
        name: DRAGONFIRE.name,
        text: `Tap the 🔥 button to hit every enemy near you. The ones it beats drop double gold. It takes ${DRAGONFIRE.rechargeMs / 1000} seconds to come back.`,
      };
}

/** 0 to 1, how far Dragonfire has come back since it was last used. */
export function fireCharge(now: number, usedAt: number): number {
  return Math.max(0, Math.min(1, (now - usedAt) / DRAGONFIRE.rechargeMs));
}

/** Every enemy in reach that can be seen is hit. `beaten` are the ones it shooed, as they were before. */
export function dragonfire(foes: Foe[], at: { x: number; y: number }, level: number): { foes: Foe[]; hit: number; beaten: Foe[] } {
  const beaten: Foe[] = [];
  let hit = 0;
  const next = foes.map((f) => {
    if (f.hp <= 0 || hidden(f) || edgeDist(at, f) > DRAGONFIRE.reach) return f;
    hit += 1;
    const after = hurt(f, hitPower(level) * DRAGONFIRE.hits);
    if (after.hp <= 0) beaten.push(f);
    return after;
  });
  return { foes: hit ? next : foes, hit, beaten };
}
