import AsyncStorage from '@react-native-async-storage/async-storage';
import { xpForLevel } from '../../game/heroes';
import { CARRY_MAX } from '../../game/world';
import { packMax, useKidsStore } from '../kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('the pack in the game', () => {
  it('goes by the level of the hero being played', () => {
    const game = () => useKidsStore.getState();
    useKidsStore.setState({ avatar: 'pip', heroXp: { pip: xpForLevel(4) }, carryingWood: 0, carryingCoins: 0, hasSword: false });
    expect(packMax(game())).toBe(CARRY_MAX + 3);
    expect(game().pickWood(40)).toMatchObject({ taken: CARRY_MAX + 3, leftover: 40 - CARRY_MAX - 3 });
    expect(game().pickCoins(1).ok).toBe(true);
    expect(game().pickWood(1).ok).toBe(false);
  });

  it('keeps what an older save carried', async () => {
    await AsyncStorage.setItem(
      'little-keep-save-v1',
      JSON.stringify({ state: { started: true, levelsSeen: 2, recruited: ['pip'], heroXp: { pip: xpForLevel(3) }, carryingWood: 30, carryingCoins: 4, resources: { food: 0, wood: 1, stars: 0, coins: 0 } }, version: 0 })
    );
    await useKidsStore.persist.rehydrate();
    const state = useKidsStore.getState();
    expect([state.carryingWood, state.resources.wood, state.carryingCoins]).toEqual([CARRY_MAX + 2, 1 + 30 - CARRY_MAX - 2, 4]);
    expect(state.hasSword).toBe(false);
  });
});

describe('pulling the sword', () => {
  it('is done when the stone’s scene ends, and stays done', async () => {
    const game = () => useKidsStore.getState();
    useKidsStore.setState({ hasSword: false, scene: null });
    game().endScene();
    expect(game().hasSword).toBe(false);
    game().playScene('stone');
    game().endScene();
    expect(game().hasSword).toBe(true);
    await useKidsStore.persist.rehydrate();
    expect(game().hasSword).toBe(true);
  });

  it('is taken as done by a save that has left the stone’s map', async () => {
    await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state: { started: true, levelsSeen: 5, spotStage: 0, recruited: ['pip'] }, version: 0 }));
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().hasSword).toBe(true);
  });
});
