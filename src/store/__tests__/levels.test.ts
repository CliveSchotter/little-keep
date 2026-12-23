import AsyncStorage from '@react-native-async-storage/async-storage';
import { OLD_SAVE_MAP_XP, XP, levelOf, xpForLevel } from '../../game/heroes';
import { useKidsStore } from '../kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const game = () => useKidsStore.getState();

async function load(state: object) {
  await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state, version: 0 }));
  await useKidsStore.persist.rehydrate();
}

describe('levelling up', () => {
  beforeEach(() => {
    game().reset();
    game().startGame('Sam');
  });

  it('queues the news and forgets it once told', () => {
    game().earnXp(xpForLevel(2), 'pip');
    expect(game().levelUps).toEqual([{ id: 'pip', level: 2 }]);
    game().nextLevelUp();
    expect(game().levelUps).toEqual([]);
  });

  it('pays for quests and won maps, once', () => {
    useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 99, wood: 99, coins: 99 } }));
    expect(game().doQuest('baker').ok).toBe(true);
    expect(game().doQuest('baker').ok).toBe(false);
    expect(game().heroXp.pip).toBe(XP.quest);
    for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
    game().seeLevels();
    game().seeLevels();
    expect(game().levelsSeen).toBe(1);
    expect(game().heroXp.pip).toBe(XP.quest + XP.map);
  });

  it('counts towards the power a quest needs', () => {
    useKidsStore.setState((s) => ({
      levelsSeen: 20,
      buildingLevels: { ...s.buildingLevels, castle: 4 },
      resources: { ...s.resources, food: 99, wood: 99 },
    }));
    expect(game().doQuest('lantern').message).toContain('Need 45 power (you have 12)');
    useKidsStore.setState({ heroXp: { pip: xpForLevel(18) } });
    expect(game().doQuest('lantern').ok).toBe(true);
  });

  it('mends only what still stands, and never past full', () => {
    useKidsStore.setState((s) => ({
      towerLevels: [1, 1, 1, 0],
      towerHp: [0, 10, 35, 0],
      buildingHp: { ...s.buildingHp, castle: 20 },
    }));
    game().mendCamp(4);
    expect(game().towerHp).toEqual([0, 14, 36, 0]);
    expect(game().buildingHp.castle).toBe(24);
    expect(game().buildingHp.farm).toBe(0);
  });
});

describe('saves', () => {
  it('from before levels get them for the maps already won, without a parade', async () => {
    await load({ started: true, introSeen: true, levelsSeen: 6, spotStage: 0, recruited: ['pip', 'mira'], questsDone: ['baker'] });
    expect(game().heroXp).toEqual({ pip: 6 * OLD_SAVE_MAP_XP, mira: 6 * OLD_SAVE_MAP_XP });
    expect(levelOf(game().heroXp.pip)).toBe(7);
    expect(game().levelUps).toEqual([]);
    expect(game()).toMatchObject({ levelsSeen: 6, questsDone: ['baker', 'gate'], recruited: ['pip', 'mira'] });
  });

  it('keep what each hero has learned', async () => {
    await load({ started: true, levelsSeen: 3, spotStage: 0, recruited: ['pip', 'mira'], heroXp: { pip: 70, mira: 12 }, levelUps: [{ id: 'pip', level: 3 }] });
    expect(game().heroXp).toEqual({ pip: 70, mira: 12 });
    expect(game().levelUps).toEqual([]);
  });
});

describe('the camp jobs', () => {
  it('mend one part, a broken one too, and never past full', () => {
    game().reset();
    useKidsStore.setState((s) => ({ towerLevels: [1, 1, 0, 0], towerHp: [0, 35, 0, 0], buildingHp: { ...s.buildingHp, castle: 20 } }));
    game().mendPart({ kind: 'tower', i: 0 }, 2);
    game().mendPart({ kind: 'tower', i: 1 }, 5);
    game().mendPart({ kind: 'tower', i: 2 }, 5);
    game().mendPart({ kind: 'building', id: 'castle' }, 3);
    expect(game().towerHp).toEqual([2, 36, 0, 0]);
    expect(game().buildingHp.castle).toBe(23);
  });

  it('put wood in the hall, not on the back', () => {
    game().reset();
    const { wood } = game().resources;
    game().storeWood(3);
    expect(game().resources.wood).toBe(wood + 3);
    expect(game().carryingWood).toBe(0);
  });
});

describe('the hero being played', () => {
  it('is kept, and only somebody in the party can be', async () => {
    await load({ started: true, levelsSeen: 3, spotStage: 0, recruited: ['pip', 'mira'] });
    expect(game().avatar).toBe('pip');
    game().playAs('nana');
    expect(game().avatar).toBe('pip');
    game().playAs('mira');
    game().startGame('Sam');
    expect(game().avatar).toBe('pip');
    await load({ started: true, levelsSeen: 3, spotStage: 0, recruited: ['pip', 'mira'], avatar: 'mira' });
    expect(game().avatar).toBe('mira');
    await load({ started: true, levelsSeen: 3, spotStage: 0, recruited: ['pip'], avatar: 'mira' });
    expect(game().avatar).toBe('pip');
  });
});
