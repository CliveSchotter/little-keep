import { ACTOR_FACE, SWORD_HOLD } from '../data/actorArt';
import type { HeroId } from '../data/types';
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

/** On the sword's picture, 330 by 531 and hilt up: its middle from where a hand goes round it, and which way the blade points. */
const FROM_GRIP = { x: 2 / 531, y: 157.5 / 531 };
const POINTS = 175.6;

/**
 * Where the sword's picture lies when a hero 1 wide holds it: its middle, its height, and how far it is turned.
 * The dragon stone's scene brings it there, and then the hero's own picture takes over.
 */
export function swordInHand(who: HeroId, dir: 1 | -1) {
  const hold = SWORD_HOLD[who];
  const flip = dir * ACTOR_FACE[who];
  const turn = hold.lean * flip - POINTS;
  const [c, s] = [Math.cos((turn * Math.PI) / 180) * hold.long, Math.sin((turn * Math.PI) / 180) * hold.long];
  return {
    x: 0.5 + (hold.x - 0.5) * flip + c * FROM_GRIP.x - s * FROM_GRIP.y,
    y: hold.y + s * FROM_GRIP.x + c * FROM_GRIP.y,
    h: hold.long,
    turn,
  };
}

/** How long a hero goes on holding their own weapon after using it, so it doesn't change hands between two shots. */
const OWN_MS = 1500;

/** The hero has the keeper's sword in their hand now. Pip fights with it, the others with their own bow, wand or kind heart, unless it is Dragonfire. */
export function swordOut(who: HeroId, now: number, struckAt: number, firedAt: number): boolean {
  return who === 'pip' || struckAt === firedAt || now - struckAt > OWN_MS;
}
