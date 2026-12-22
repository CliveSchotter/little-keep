import { LEVELS, type LevelDef } from '../data/campaign';
import { BUILDINGS, HEROES, QUESTS } from '../data/catalog';
import type { BuildingId, HeroId, QuestId } from '../data/types';

export type ProgressSnap = {
  questsDone: QuestId[];
  recruited: HeroId[];
  buildingLevels: Record<BuildingId, number>;
};

export function isLevelMet(level: LevelDef, s: ProgressSnap): boolean {
  if (level.winQuests.some((id) => !s.questsDone.includes(id))) return false;
  if (level.winLookout != null && (s.buildingLevels.lookout ?? 0) < level.winLookout) {
    return false;
  }
  if (level.winRecruited?.some((id) => !s.recruited.includes(id))) return false;
  if (level.winBuildings) {
    for (const [id, min] of Object.entries(level.winBuildings) as [BuildingId, number][]) {
      if ((s.buildingLevels[id] ?? 0) < min) return false;
    }
  }
  return true;
}

/** First unmet row. If every row is met, returns the last level (campaign complete). */
export function currentLevel(s: ProgressSnap): LevelDef {
  for (const level of LEVELS) {
    if (!isLevelMet(level, s)) return level;
  }
  return LEVELS[LEVELS.length - 1];
}

export function campaignComplete(s: ProgressSnap): boolean {
  return LEVELS.every((level) => isLevelMet(level, s));
}

/** How many levels are done, counted from the first one up to the first that isn't. */
export function levelsCleared(s: ProgressSnap): number {
  const open = LEVELS.findIndex((level) => !isLevelMet(level, s));
  return open < 0 ? LEVELS.length : open;
}

/** One thing a level asks for, in words, with the tab where the player does it. */
/** `short` is for small screens, where all the goals share one row. */
export type LevelGoal = { id: string; text: string; short: string; done: boolean; tab: 'build' | 'friends' | 'quests' };

/** Everything a level asks for, read from its win rules, so new levels need no extra text. */
export function levelGoals(level: LevelDef, s: ProgressSnap): LevelGoal[] {
  const goals: LevelGoal[] = [];
  const towers = level.winLookout ?? 0;
  if (towers > 0) {
    const have = Math.min(towers, s.buildingLevels.lookout ?? 0);
    goals.push({
      id: 'towers',
      text: towers === 1 ? 'Build a tower' : `Build ${towers} towers (${have}/${towers})`,
      short: towers === 1 ? 'Build a tower' : `Towers ${have}/${towers}`,
      done: have >= towers,
      tab: 'build',
    });
  }
  for (const [id, min] of Object.entries(level.winBuildings ?? {}) as [BuildingId, number][]) {
    const name = BUILDINGS.find((b) => b.id === id)?.name ?? id;
    goals.push({
      id,
      text: min === 1 ? `Build the ${name}` : `Grow the ${name} to level ${min}`,
      short: min === 1 ? `Build ${name}` : `${name} level ${min}`,
      done: (s.buildingLevels[id] ?? 0) >= min,
      tab: 'build',
    });
  }
  for (const id of level.winRecruited ?? []) {
    const hero = HEROES.find((h) => h.id === id);
    goals.push({ id, text: `Get ${hero ? `${hero.name} ${hero.title}` : id} to join`, short: `Recruit ${hero?.name ?? id}`, done: s.recruited.includes(id), tab: 'friends' });
  }
  for (const id of level.winQuests) {
    const name = QUESTS.find((q) => q.id === id)?.name ?? id;
    goals.push({ id, text: `Finish the quest: ${name}`, short: name, done: s.questsDone.includes(id), tab: 'quests' });
  }
  return goals;
}
