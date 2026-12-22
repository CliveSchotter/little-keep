import AsyncStorage from '@react-native-async-storage/async-storage';
import { collectYield } from '../../game/economy';
import { useKidsStore } from '../kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('loading a save', () => {
  it('keeps progress but does not replay the last message', async () => {
    await AsyncStorage.setItem(
      'little-keep-save-v1',
      JSON.stringify({
        state: {
          playerName: 'Tester',
          started: true,
          resources: { food: 27, wood: 4, stars: 2, coins: 0 },
          questsDone: ['baker'],
          lastMessage: 'Quest complete! +2 stars ⭐',
        },
        version: 0,
      })
    );

    await useKidsStore.persist.rehydrate();

    const state = useKidsStore.getState();
    expect(state.playerName).toBe('Tester');
    expect(state.questsDone).toEqual(['baker']);
    expect(state.resources.stars).toBe(2);
    expect(state.lastMessage).toBeNull();
  });
});

describe('playing', () => {
  beforeEach(() => useKidsStore.getState().reset());

  it('repairs a tower with carried wood first, then the store', () => {
    useKidsStore.setState((s) => ({
      towerLevels: [4, 4, 4, 4],
      towerHp: [0, 66, 66, 66],
      carryingWood: 5,
      resources: { ...s.resources, wood: 10 },
    }));
    expect(useKidsStore.getState().repair('tower-0')).toMatchObject({ ok: true, done: true });
    const state = useKidsStore.getState();
    expect(state.towerHp).toEqual([66, 66, 66, 66]);
    expect(state.carryingWood).toBe(0);
    expect(state.resources.wood).toBe(8);
  });

  it('spends what wood there is, and says so when there is none', () => {
    useKidsStore.setState((s) => ({
      buildingHp: { ...s.buildingHp, castle: 0 },
      resources: { ...s.resources, wood: 2 },
    }));
    expect(useKidsStore.getState().repair('castle')).toMatchObject({ ok: true, done: false });
    expect(useKidsStore.getState().buildingHp.castle).toBe(20);
    expect(useKidsStore.getState().resources.wood).toBe(0);
    expect(useKidsStore.getState().repair('castle')).toMatchObject({ ok: false, done: false });
  });

  it('pays for a building from your back first, then the storehouse', () => {
    useKidsStore.setState((s) => ({
      carryingWood: 5,
      carryingCoins: 4,
      resources: { ...s.resources, wood: 10, coins: 3 },
    }));
    expect(useKidsStore.getState().upgrade('farm').ok).toBe(true);
    const state = useKidsStore.getState();
    expect(state.buildingLevels.farm).toBe(1);
    expect([state.carryingWood, state.carryingCoins]).toEqual([0, 0]);
    expect([state.resources.wood, state.resources.coins]).toEqual([7, 3]);
  });

  it('builds a tower only when there is enough, and takes nothing before that', () => {
    useKidsStore.setState((s) => ({ carryingWood: 5, resources: { ...s.resources, wood: 4, coins: 6 } }));
    expect(useKidsStore.getState().feedTower(2)).toEqual({ ok: false, message: 'Need 2 more coins.' });
    expect(useKidsStore.getState().carryingWood).toBe(5);
    useKidsStore.setState({ carryingCoins: 2 });
    expect(useKidsStore.getState().feedTower(2).ok).toBe(true);
    const state = useKidsStore.getState();
    expect(state.towerLevels).toEqual([0, 0, 1, 0]);
    expect([state.resources.wood, state.resources.coins]).toEqual([1, 0]);
  });

  it('collects exactly what the farm says it will', () => {
    useKidsStore.setState((s) => ({ buildingLevels: { ...s.buildingLevels, farm: 1 } }));
    const before = useKidsStore.getState();
    const promised = collectYield(before.buildingLevels);
    useKidsStore.getState().collect();
    const after = useKidsStore.getState();
    expect(after.resources.food - before.resources.food).toBe(promised.food);
    expect(after.resources.wood - before.resources.wood).toBe(promised.wood);
  });

  it('keeps living trolls through a reload', async () => {
    const troll = { id: 'w1-0', x: 20, y: 20, coins: 8, hp: 2, max: 3, nextBash: 0 };
    useKidsStore.getState().saveFoes([troll, { ...troll, id: 'w1-1', hp: 0 }]);
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().foes).toEqual([troll]);
  });
});
