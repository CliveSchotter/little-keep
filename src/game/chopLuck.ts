import { rollSix, type Rand } from './dice';
import type { Forest, ForestPine } from './forest';
import { MONSTERS, type MonsterKind } from './monsters';

/** What can be hiding in a big pine that falls. */
export type Find = 'creature' | 'nothing' | 'coins' | 'treasure';

/** The six sides of the wood die. They are pictures, all shown before the roll. */
export const WOOD_DIE: readonly Find[] = ['creature', 'nothing', 'nothing', 'coins', 'coins', 'treasure'];
export const FIND_COINS: Record<Find, number> = { creature: 0, nothing: 0, coins: 5, treasure: 15 };

/** Big pines can roll. Those on gold or on the map's place already hide something. */
export function pineRolls(pine: ForestPine, woods: Forest): boolean {
  return pine.main && !woods.cover.includes(pine.id) && !woods.mines.some((m) => m.cover.includes(pine.id));
}

/** The part of the big pines that roll. Which ones is chance, so each fall can be a surprise. */
export const ROLL_CHANCE = 1 / 5;

/** The game waits for the die, so a tree hides nothing while raiders are about. The first pine of a new game always does. */
export function pineSurprises(first: boolean, raid: boolean, rand: Rand = Math.random): boolean {
  return first || (!raid && rand() < ROLL_CHANCE);
}

/** The side that lands up, 0 to 5. The very first roll finds coins, so a player meets the good side of the die first. */
export function chopRoll(first: boolean, rand: Rand = Math.random): number {
  return first ? WOOD_DIE.indexOf('coins') : rollSix(rand) - 1;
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

/** What was found, what that means now, and the button that goes on with it. */
export function findSays(find: Find, map: number): { title: string; text: string; go: string } {
  switch (find) {
    case 'creature':
      return { title: `${MONSTERS[creatureOf(map)].one} was hiding!`, text: 'Shoo it before it runs to your camp.', go: 'Fight!' };
    case 'nothing':
      return { title: 'Only leaves!', text: 'Nothing was hiding in this tree.', go: 'Keep going' };
    case 'coins':
      return { title: `You found ${FIND_COINS.coins} coins!`, text: 'They are on the grass by the stump.', go: 'Get them!' };
    case 'treasure':
      return { title: 'Treasure!', text: `You found ${FIND_COINS.treasure} coins, by the stump.`, go: 'Get them!' };
  }
}
