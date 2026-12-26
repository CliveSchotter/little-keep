import type { Rand } from './dice';
import type { Forest, ForestPine } from './forest';
import { rollDie } from './luck';
import { MONSTERS, type MonsterKind } from './monsters';

/** What Old Quill's die finds in a big pine that falls. */
export type Find = 'creature' | 'nothing' | 'treasure';

/** The highest roll that wakes a creature, and the lowest that finds treasure. Between them are only leaves. */
export const CREATURE_TO = 5;
export const TREASURE_FROM = 13;

export const TREASURE_COINS = 5;
export const BIG_TREASURE_COINS = 15;

/** Said at the first roll after the field opens. */
export const CHOP_RULES = `Some big trees roll the die! ${TREASURE_FROM} or more: treasure. ${CREATURE_TO} or less: a creature to fight!`;

export function findOf(roll: number): Find {
  return roll <= CREATURE_TO ? 'creature' : roll >= TREASURE_FROM ? 'treasure' : 'nothing';
}

export function treasureCoins(roll: number): number {
  if (findOf(roll) !== 'treasure') return 0;
  return roll === 20 ? BIG_TREASURE_COINS : TREASURE_COINS;
}

/** Big pines can roll. Those on gold or on the map's place already hide something. */
export function pineRolls(pine: ForestPine, woods: Forest): boolean {
  return pine.main && !woods.cover.includes(pine.id) && !woods.mines.some((m) => m.cover.includes(pine.id));
}

/** The part of the big pines that roll. Which ones is chance, so each fall can be a surprise. */
export const ROLL_CHANCE = 1 / 3;

export function pineSurprises(first: boolean, rand: Rand = Math.random): boolean {
  return first || rand() < ROLL_CHANCE;
}

/** The very first roll of a new game always finds treasure, so a player meets the good side of the die first. */
export function chopRoll(first: boolean, rand: Rand = Math.random): number {
  return first ? TREASURE_FROM + Math.min(19 - TREASURE_FROM, Math.floor(rand() * (20 - TREASURE_FROM))) : rollDie(rand);
}

/** How long a woken creature stands by the hero before it goes for the camp. */
export const CREATURE_WAITS_MS = 2000;
const CLOSE = 2.6;
const NEARBY = 9;

/** A creature jumps out right by a hero who is still near the stump, so the fight starts at once. */
export function jumpsOutAt(stump: { x: number; y: number }, hero: { x: number; y: number }) {
  const dx = stump.x - hero.x;
  const dy = stump.y - hero.y;
  const d = Math.hypot(dx, dy);
  if (d <= CLOSE || d > NEARBY) return { x: stump.x, y: stump.y };
  return { x: hero.x + (dx / d) * CLOSE, y: hero.y + (dy / d) * CLOSE };
}

/** Goblins hide in the woods from the first map they come on, and trolls before that. */
export function creatureOf(map: number): MonsterKind {
  return map >= MONSTERS.goblin.from ? 'goblin' : 'troll';
}

export function findSays(roll: number, map: number): string {
  const find = findOf(roll);
  if (find === 'creature') return `${MONSTERS[creatureOf(map)].one}! Fight!`;
  if (find === 'nothing') return 'Just leaves 🍃';
  return `${roll === 20 ? 'Big treasure' : 'Treasure'}! +${treasureCoins(roll)} 🪙`;
}
