import { LEVELS } from '../../data/campaign';
import type { BuildingId } from '../../data/types';
import {
  campaignComplete,
  currentLevel,
  isLevelMet,
  levelGoals,
  levelsCleared,
  mapsWonByOldSave,
  storyWaits,
  type ProgressSnap,
} from '../progress';

const buildings = (over: Partial<Record<BuildingId, number>> = {}): Record<BuildingId, number> => ({
  castle: 1,
  wall: 0,
  farm: 0,
  hut: 0,
  workshop: 0,
  lookout: 0,
  mill: 0,
  bakery: 0,
  cottage: 0,
  mason: 0,
  stable: 0,
  fountain: 0,
  archery: 0,
  inn: 0,
  ...over,
});

function snap(over: Partial<ProgressSnap> = {}): ProgressSnap {
  return {
    questsDone: [],
    recruited: ['pip'],
    buildingLevels: buildings(),
    levelsSeen: 0,
    raidsShooed: 0,
    spotStage: 0,
    revealedMines: [],
    ...over,
  };
}

const everything = snap({
  questsDone: ['baker', 'gate', 'scarecrow', 'stone', 'garden', 'kitten', 'woods', 'lantern', 'fair'],
  recruited: ['pip', 'mira', 'blink', 'nana'],
  buildingLevels: buildings({ castle: 5, lookout: 4, wall: 4, workshop: 1, bakery: 1, cottage: 1, stable: 1, fountain: 1, archery: 1, inn: 1 }),
  raidsShooed: 9,
  spotStage: 2,
  revealedMines: ['gold-n'],
});

describe('story progress', () => {
  it('ends map 1 when all four towers stand and the baker is helped', () => {
    const towers = buildings({ lookout: 4, wall: 1 });
    expect(isLevelMet(LEVELS[0], snap({ questsDone: ['baker'], buildingLevels: buildings({ lookout: 3 }) }))).toBe(false);
    expect(isLevelMet(LEVELS[0], snap({ buildingLevels: towers }))).toBe(false);
    expect(isLevelMet(LEVELS[0], snap({ questsDone: ['baker'], buildingLevels: towers }))).toBe(true);
  });

  it('wins one map at a time, and stays on it until its card is closed', () => {
    expect(levelsCleared(snap())).toBe(0);
    expect(levelsCleared(everything)).toBe(1);
    expect(currentLevel(everything).n).toBe(1);
    expect(currentLevel({ levelsSeen: 1 }).n).toBe(2);
  });

  it('asks each map for its own goals', () => {
    expect(isLevelMet(LEVELS[1], { ...everything, raidsShooed: 1 })).toBe(false);
    expect(isLevelMet(LEVELS[2], { ...everything, spotStage: 1 })).toBe(false);
    expect(isLevelMet(LEVELS[6], { ...everything, revealedMines: [] })).toBe(false);
    expect(isLevelMet(LEVELS[6], { ...everything, revealedMines: ['gold-camp'] })).toBe(false);
    for (const level of LEVELS) {
      expect(levelGoals(level, snap()).length).toBeGreaterThan(0);
      expect(isLevelMet(level, snap())).toBe(false);
      expect(isLevelMet(level, everything)).toBe(true);
    }
  });

  it('is complete after the last built map, which stays open to play in', () => {
    const end = { ...everything, levelsSeen: LEVELS.length };
    expect(campaignComplete(end)).toBe(true);
    expect(currentLevel(end)).toBe(LEVELS[LEVELS.length - 1]);
    expect(storyWaits({ ...end, introSeen: true })).toBe(false);
  });

  it('counts the maps in order', () => {
    expect(LEVELS.map((l) => l.n)).toEqual(LEVELS.map((_, i) => i + 1));
  });
});

describe('a save from before the story maps', () => {
  it('goes to the first map with something left to do', () => {
    expect(mapsWonByOldSave(snap())).toBe(0);
    // The old level 1 ended with one tower. The story's first map wants all four.
    expect(mapsWonByOldSave(snap({ questsDone: ['baker'], buildingLevels: buildings({ lookout: 1 }) }))).toBe(0);
    const walled = { questsDone: ['baker' as const], buildingLevels: buildings({ lookout: 4, wall: 1 }) };
    expect(mapsWonByOldSave(snap(walled))).toBe(1);
    expect(mapsWonByOldSave(snap({ ...walled, recruited: ['pip', 'mira'] }))).toBe(2);
    expect(mapsWonByOldSave(everything)).toBe(LEVELS.length);
  });
});
