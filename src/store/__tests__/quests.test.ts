import { storyWaits } from '../../game/progress';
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
