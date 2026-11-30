import { LEVELS } from '../../data/campaign';
import type { BuildingId, HeroId, QuestId } from '../../data/types';
import { campaignComplete, currentLevel, isLevelMet, type ProgressSnap } from '../progress';

const buildings = (over: Partial<Record<BuildingId, number>> = {}): Record<BuildingId, number> => ({
  castle: 1,
  wall: 0,
  farm: 0,
  hut: 0,
  workshop: 0,
  lookout: 0,
  mill: 0,
  ...over,
});

function snap(partial: Partial<ProgressSnap> = {}): ProgressSnap {
  return {
    questsDone: partial.questsDone ?? [],
    recruited: partial.recruited ?? [],
    buildingLevels: { ...buildings(), ...partial.buildingLevels },
  };
}

describe('campaign progress', () => {
  it('does not treat the opening chapter as met until the baker is helped and a lookout stands', () => {
    const first = LEVELS[0];
    expect(isLevelMet(first, snap())).toBe(false);
    expect(isLevelMet(first, snap({ questsDone: ['baker'] }))).toBe(false);
    expect(isLevelMet(first, snap({ buildingLevels: buildings({ lookout: 1 }) }))).toBe(false);
    expect(
      isLevelMet(first, snap({ questsDone: ['baker'], buildingLevels: buildings({ lookout: 1 }) }))
    ).toBe(true);
  });

  it('returns the first unmet chapter, then the last once the campaign is complete', () => {
    expect(currentLevel(snap()).n).toBe(1);
    const afterFirst = snap({
      questsDone: ['baker'],
      buildingLevels: buildings({ lookout: 1 }),
    });
    expect(isLevelMet(LEVELS[0], afterFirst)).toBe(true);
    expect(currentLevel(afterFirst).n).toBe(2);
    expect(campaignComplete(afterFirst)).toBe(false);
  });

  it('is complete only when every chapter’s quests, recruits and buildings are met', () => {
    const allQuests: QuestId[] = ['baker', 'garden', 'kitten', 'woods', 'lantern', 'fair'];
    const allHeroes: HeroId[] = ['mira', 'blink', 'nana'];
    const done = snap({
      questsDone: allQuests,
      recruited: allHeroes,
      buildingLevels: buildings({ castle: 5, lookout: 3, workshop: 1 }),
    });
    expect(LEVELS.every((level) => isLevelMet(level, done))).toBe(true);
    expect(campaignComplete(done)).toBe(true);
    expect(currentLevel(done)).toBe(LEVELS[LEVELS.length - 1]);
  });
});
