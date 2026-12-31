import AsyncStorage from '@react-native-async-storage/async-storage';
import { levelsCleared, storyWaits } from '../../game/progress';
import { useKidsStore } from '../kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const game = () => useKidsStore.getState();

describe('starting a quest', () => {
  beforeEach(() => game().startGame('Tester'));

  it('counts the wood on your back and uses it first', () => {
    useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 22, wood: 3 }, carryingWood: 8 }));
    expect(game().doQuest('baker').ok).toBe(true);
    expect(game().carryingWood).toBe(0);
    expect(game().resources).toMatchObject({ food: 27, wood: 1, stars: 2 });
  });

  it('says exactly what is missing, and takes nothing', () => {
    useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 2, wood: 4 }, carryingWood: 1 }));
    const result = game().doQuest('baker');
    expect(result.ok).toBe(false);
    expect(result.message).toContain('3 more food and 5 more wood');
    expect(game()).toMatchObject({ carryingWood: 1, resources: { food: 2, wood: 4 }, questsDone: [] });
  });
});

describe('a quest with a mini game', () => {
  beforeEach(() => {
    game().startGame('Tester');
    useKidsStore.setState((s) => ({ introSeen: true, resources: { ...s.resources, food: 20, wood: 20 } }));
  });

  it('costs nothing to open or leave, and holds the field still meanwhile', () => {
    const before = game().resources;
    expect(storyWaits(game())).toBe(false);
    expect(game().startQuest('baker').ok).toBe(true);
    expect(storyWaits(game())).toBe(true);
    game().leaveQuest();
    expect(storyWaits(game())).toBe(false);
    expect(game()).toMatchObject({ resources: before, questsDone: [] });
  });

  it('does not open without the supplies, but can be played again once done', () => {
    useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 0 } }));
    expect(game().startQuest('baker').ok).toBe(false);
    expect(game().playing).toBeNull();
    useKidsStore.setState({ questsDone: ['baker'] });
    expect(game().startQuest('baker').ok).toBe(true);
    expect(game().doQuest('baker').ok).toBe(false);
  });

  it('is closed after a reload', async () => {
    game().startQuest('baker');
    await useKidsStore.persist.rehydrate();
    expect(game().playing).toBeNull();
  });
});

describe('side quests that finish a level', () => {
  beforeEach(() => {
    game().startGame('Tester');
    useKidsStore.setState((s) => ({ introSeen: true, levelsSeen: 1, resources: { ...s.resources, food: 500, wood: 500 } }));
  });

  it('are how Mira joins, for free, and there is no way round', () => {
    expect(game().recruit('mira')).toMatchObject({ ok: false, message: expect.stringContaining('Free Mira') });
    game().countRaids(2);
    useKidsStore.setState((s) => ({ buildingLevels: { ...s.buildingLevels, bakery: 1, lookout: 2 } }));
    expect(levelsCleared(game())).toBe(1);
    const { food, wood } = game().resources;
    expect(game().doQuest('gate').message).toContain('Mira joined');
    expect(game().recruited).toEqual(['pip', 'mira']);
    expect(game().heroXp.mira).toBeGreaterThanOrEqual(0);
    expect(game().resources).toMatchObject({ food, wood });
    expect(levelsCleared(game())).toBe(2);
  });

  it('do not send anybody back who is past them', async () => {
    const save = { ...game(), levelsSeen: 5, questsDone: ['baker', 'garden'], recruited: ['pip', 'mira'] };
    await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state: save, version: 0 }));
    await useKidsStore.persist.rehydrate();
    expect(game()).toMatchObject({ levelsSeen: 5, questsDone: ['baker', 'garden', 'gate'] });
    expect(game().startQuest('scarecrow').ok).toBe(true);
  });
});

describe('the best try at a mini game', () => {
  beforeEach(() => game().startGame('Tester'));

  it('is kept when it beats the last best, and survives a reload', async () => {
    game().saveTry('gate', 0.5);
    game().saveTry('gate', 0.3);
    game().saveTry('sled', 0.2);
    expect(game().bestTries).toEqual({ gate: 0.5, sled: 0.2 });
    await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state: game(), version: 0 }));
    await useKidsStore.persist.rehydrate();
    expect(game().bestTries).toEqual({ gate: 0.5, sled: 0.2 });
  });

  it('is left alone by a game that is only tried out', () => {
    game().tryQuest('golem');
    game().saveTry('golem', 0.9);
    expect(game().bestTries).toEqual({});
  });

  it('is the goal in an older save that has won the game', async () => {
    const { bestTries: _, ...save } = { ...game(), questsDone: ['baker', 'sled'], playerName: 'Old' };
    await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state: save, version: 0 }));
    await useKidsStore.persist.rehydrate();
    expect(game()).toMatchObject({ playerName: 'Old', questsDone: ['baker', 'sled'] });
    expect(game().bestTries).toEqual({ sled: 1 });
  });
});

it('wood found on the way is paid with the reward, and only once', () => {
  game().startGame('Tester');
  useKidsStore.setState((s) => ({ introSeen: true, resources: { ...s.resources, food: 20, wood: 0 } }));
  expect(game().doQuest('sled', 9).ok).toBe(true);
  expect(game().resources.wood).toBe(19);
  expect(game().doQuest('sled', 9).ok).toBe(false);
  expect(game().resources.wood).toBe(19);
});

describe('trying a mini game out by its link', () => {
  beforeEach(() => game().startGame('Tester'));

  it('opens on any map, and leaves the game as it was', () => {
    expect(game().startQuest('golem').ok).toBe(false);
    const { resources, questsDone, heroXp } = game();
    game().tryQuest('golem');
    expect(game()).toMatchObject({ playing: 'golem', trying: true });
    game().leaveQuest();
    expect(game()).toMatchObject({ playing: null, trying: false, resources, questsDone, heroXp });
  });

  it('is not needed for a side quest that is an extra, which pays once from its own map on', () => {
    expect(game().startQuest('tiptoe').ok).toBe(false);
    useKidsStore.setState({ introSeen: true, levelsSeen: 6 });
    expect(game().startQuest('tiptoe').ok).toBe(true);
    const { stars } = game().resources;
    game().doQuest('tiptoe');
    expect(game().questsDone).toContain('tiptoe');
    game().doQuest('tiptoe');
    expect(game().resources.stars).toBe(stars + 5);
  });

  it('does nothing for a quest without a game', () => {
    game().tryQuest('fair');
    expect(game().playing).toBeNull();
  });
});
