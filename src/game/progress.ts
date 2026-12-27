import { LEVELS, type LevelDef } from '../data/campaign';
import { BUILDINGS, HEROES, QUESTS } from '../data/catalog';
import type { BuildingId, HeroId, QuestId } from '../data/types';
import { WALL_NAMES } from './walls';
import { CAMP_MINE_ID } from './world';

export type ProgressSnap = {
  questsDone: QuestId[];
  recruited: HeroId[];
  buildingLevels: Record<BuildingId, number>;
  /** How many maps are won and left behind. The next one is being played. */
  levelsSeen: number;
  /** These three count on the map being played, and start again on the next. */
  raidsShooed: number;
  spotStage: number;
  revealedMines: string[];
};

/** The hidden gold out in the woods. The mine at the camp is found once for the whole story, so it doesn't count. */
export function farGoldFound(s: Pick<ProgressSnap, 'revealedMines'>): boolean {
  return s.revealedMines.some((id) => id !== CAMP_MINE_ID);
}

export function isLevelMet(level: LevelDef, s: ProgressSnap): boolean {
  return levelGoals(level, s).every((g) => g.done);
}

/** The map being played. After the last one it stays the last one. */
export function currentLevel(s: Pick<ProgressSnap, 'levelsSeen'>): LevelDef {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, s.levelsSeen))];
}

/** The story's count: one past the last built map once that is won. */
export function mapReached(s: Pick<ProgressSnap, 'levelsSeen'>): number {
  return s.levelsSeen + 1;
}

/** Every map that is built has been won. */
export function campaignComplete(s: Pick<ProgressSnap, 'levelsSeen'>): boolean {
  return s.levelsSeen >= LEVELS.length;
}

/** How many maps are won, counting the one being played as soon as its goals are met. */
export function levelsCleared(s: ProgressSnap): number {
  if (campaignComplete(s)) return LEVELS.length;
  return s.levelsSeen + (isLevelMet(currentLevel(s), s) ? 1 : 0);
}

/** True while a story card should cover the game or an ending scene plays, so the field holds still. */
export function storyWaits(s: ProgressSnap & { introSeen: boolean; playing?: QuestId | null; scene?: string | null }): boolean {
  return !s.introSeen || Boolean(s.playing) || Boolean(s.scene) || levelsCleared(s) > s.levelsSeen;
}

/**
 * Where a save from before the story maps belongs: the first map with something in it that the player has not done.
 * Those saves never counted raids, finds or places, so only what they did keep is asked for.
 */
export function mapsWonByOldSave(s: Pick<ProgressSnap, 'questsDone' | 'recruited' | 'buildingLevels'>): number {
  const open = LEVELS.findIndex((level) => {
    const quest = level.map.spot?.quest;
    const spotDone = quest ? s.questsDone.includes(quest) : (s.buildingLevels.castle ?? 1) >= 3;
    // The side quests came later, so what they lead to counts for them.
    const played: QuestId[] = [...s.questsDone, 'stone'];
    if (s.recruited.includes('mira')) played.push('gate');
    if (spotDone) played.push('scarecrow');
    // So did the town goals, which count what stands in one town only.
    const { castle, workshop, wall, lookout } = s.buildingLevels;
    const buildingLevels = { ...(Object.fromEntries(BUILDINGS.map((b) => [b.id, b.maxLevel])) as typeof s.buildingLevels), castle, workshop, wall, lookout };
    const snap = { ...s, buildingLevels, questsDone: played, levelsSeen: 0, raidsShooed: Infinity, spotStage: spotDone ? 2 : 0, revealedMines: ['old'] };
    return !isLevelMet(level, snap);
  });
  return open < 0 ? LEVELS.length : open;
}

/**
 * One thing a level asks for, in words, with the tab where the player does it.
 * `short` is for small screens, where all the goals share one row.
 */
export type LevelGoal = {
  id: string;
  text: string;
  short: string;
  done: boolean;
  tab: 'home' | 'build' | 'friends' | 'quests';
};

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
    const wall = id === 'wall';
    goals.push({
      id,
      text: wall
        ? `Upgrade all four towers to get the ${WALL_NAMES[min]}`
        : min === 1
          ? `Build the ${name}`
          : `Grow the ${name} to level ${min}`,
      short: wall ? `Get the ${WALL_NAMES[min]}` : min === 1 ? `Build ${name}` : `${name} level ${min}`,
      done: (s.buildingLevels[id] ?? 0) >= min,
      tab: 'build',
    });
  }
  if (level.winRaids) {
    const have = Math.min(level.winRaids, s.raidsShooed);
    goals.push({
      id: 'raids',
      text: `Shoo ${level.winRaids} troll raids (${have}/${level.winRaids})`,
      short: `Raids ${have}/${level.winRaids}`,
      done: have >= level.winRaids,
      tab: 'home',
    });
  }
  for (const id of level.winRecruited ?? []) {
    const hero = HEROES.find((h) => h.id === id);
    goals.push({
      id,
      text: `Get ${hero ? `${hero.name} ${hero.title}` : id} to join`,
      short: `Recruit ${hero?.name ?? id}`,
      done: s.recruited.includes(id),
      tab: 'friends',
    });
  }
  if (level.winMine) {
    goals.push({
      id: 'mine',
      text: 'Find the hidden gold under the pines',
      short: 'Find the gold',
      done: farGoldFound(s),
      tab: 'home',
    });
  }
  const spot = level.map.spot;
  if (level.winSpot && spot) {
    goals.push({ id: spot.id, ...spot.goal, done: s.spotStage >= 2, tab: 'home' });
  }
  for (const id of level.winQuests) {
    const quest = QUESTS.find((q) => q.id === id);
    const name = quest?.name ?? id;
    goals.push({ id, ...(quest?.goal ?? { text: `Finish the quest: ${name}`, short: name }), done: s.questsDone.includes(id), tab: 'quests' });
  }
  return goals;
}
