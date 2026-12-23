import { HEROES } from '../data/catalog';
import type { HeroId } from '../data/types';
import type { Foe } from './combat';
import { edgeDist } from './monsters';

/** Experience, kept per hero. A hero without an entry has none yet. */
export type HeroXp = Partial<Record<HeroId, number>>;

export type LevelUpNews = { id: HeroId; level: number };

/** With about 170 a map in the later lands, the last levels come around map 50. */
export const MAX_HERO_LEVEL = 30;

/** What earns experience, besides shooing: for that see `MONSTERS`. */
export const XP = {
  boss: 20,
  bigPine: 1,
  quest: 20,
  map: 30,
} as const;

/** Credited for each won map to heroes from before levels existed, so an old save doesn't start from nothing. */
export const OLD_SAVE_MAP_XP = 80;

/** Experience it takes in all to reach a level: 20 for level 2, then 20 more for each step than for the last. */
export function xpForLevel(level: number): number {
  return 10 * level * (level - 1);
}

export function levelOf(xp: number | undefined): number {
  let level = 1;
  while (level < MAX_HERO_LEVEL && (xp ?? 0) >= xpForLevel(level + 1)) level += 1;
  return level;
}

/** How far a hero is through their level. `need` is 0 at the top level. */
export function levelProgress(xp: number | undefined): { level: number; have: number; need: number } {
  const level = levelOf(xp);
  if (level >= MAX_HERO_LEVEL) return { level, have: 0, need: 0 };
  const from = xpForLevel(level);
  return { level, have: (xp ?? 0) - from, need: xpForLevel(level + 1) - from };
}

/** Hero levels at which a skill is learned, and then gets better. */
export const SKILL_LEVELS = [3, 8, 15, 25] as const;

export function skillRank(level: number): number {
  return SKILL_LEVELS.filter((n) => level >= n).length;
}

/** Trolls further than the first that one swing of Pip's sword also hits. */
export function sweepExtra(id: HeroId, level: number): number {
  return id === 'pip' ? skillRank(level) : 0;
}

/** Added to how far Mira's bow reaches, in % of the world. */
export function reachExtra(id: HeroId, level: number): number {
  return id === 'mira' ? skillRank(level) * 0.8 : 0;
}

/** How long a troll stands still after Blink hits it. */
export function dazeMs(id: HeroId, level: number): number {
  const rank = skillRank(level);
  return id === 'blink' && rank ? 500 + rank * 500 : 0;
}

/** Health that everything still standing in the camp gets back for each troll Nana shoos. */
export function mendHp(id: HeroId, level: number): number {
  return id === 'nana' ? skillRank(level) * 2 : 0;
}

/** The skill as it is at a rank from 1 to 4. */
export function skillText(id: HeroId, rank: number): { name: string; text: string } {
  const level = SKILL_LEVELS[Math.max(1, rank) - 1];
  switch (id) {
    case 'pip': {
      const n = 1 + sweepExtra(id, level);
      return { name: 'Big Sweep', text: `One swing hits up to ${n} trolls.` };
    }
    case 'mira':
      return { name: 'Long Shot', text: `Arrows fly ${Math.round((reachExtra(id, level) / 7.2) * 100)}% further.` };
    case 'blink':
      return { name: 'Dazzle', text: `A troll that gets hit stands still for ${dazeMs(id, level) / 1000} ${dazeMs(id, level) === 1000 ? 'second' : 'seconds'}.` };
    case 'nana':
      return { name: 'Mending', text: `Each troll Nana shoos mends the camp by ${mendHp(id, level)}.` };
  }
}

/** What the next skill step is and when it comes, or null once there is nothing left to learn. */
export function nextSkill(id: HeroId, level: number): { level: number; name: string; text: string } | null {
  const rank = skillRank(level);
  if (rank >= SKILL_LEVELS.length) return null;
  return { level: SKILL_LEVELS[rank], ...skillText(id, rank + 1) };
}

/** What one hit takes off a troll. For what trolls have, see `trollHp`. */
export function hitPower(level: number): number {
  return (10 + (level - 1)) / 10;
}

/** Time between two hits, a little shorter with every level. */
export function hitMs(baseMs: number, level: number): number {
  return Math.max(220, Math.round(baseMs / (1 + 0.03 * (level - 1))));
}

/** The number quests ask for. */
export function heroPower(id: HeroId, xp: number | undefined): number {
  const base = HEROES.find((h) => h.id === id)?.power ?? 0;
  return base + 2 * (levelOf(xp) - 1);
}

export function partyPower(recruited: HeroId[], heroXp: HeroXp): number {
  return recruited.reduce((sum, id) => sum + heroPower(id, heroXp[id]), 0);
}

/**
 * Hands out experience. The hero who did it gets all of it and the rest of the party half;
 * without a `who` everybody gets all of it.
 */
export function shareXp(recruited: HeroId[], heroXp: HeroXp, n: number, who?: HeroId): { heroXp: HeroXp; ups: LevelUpNews[] } {
  const next = { ...heroXp };
  const ups: LevelUpNews[] = [];
  for (const id of recruited) {
    const before = heroXp[id] ?? 0;
    next[id] = before + (!who || who === id ? n : Math.floor(n / 2));
    const level = levelOf(next[id]);
    if (level > levelOf(before)) ups.push({ id, level });
  }
  return { heroXp: next, ups };
}

/** A new friend starts one level behind the best in the party, so picking them is never a step back to the start. */
export function joinXp(recruited: HeroId[], heroXp: HeroXp): number {
  const best = Math.max(1, ...recruited.map((id) => levelOf(heroXp[id])));
  return xpForLevel(Math.max(1, best - 1));
}

/** Takes a hit off a troll. Rounded, so tenths never leave a sliver of health behind. */
export function hurt(foe: Foe, hit: number): Foe {
  return { ...foe, hp: Math.max(0, Math.round((foe.hp - hit) * 100) / 100) };
}

/** The trolls a swing lands on: the aimed one, then the nearest others in reach. */
export function hitList(foes: Foe[], aim: Foe, at: { x: number; y: number }, reach: number, extra: number): string[] {
  const far = (f: Foe) => edgeDist(at, f);
  const others = foes
    .filter((f) => f.id !== aim.id && f.hp > 0 && far(f) <= reach)
    .sort((a, b) => far(a) - far(b))
    .slice(0, extra);
  return [aim.id, ...others.map((f) => f.id)];
}
