import AsyncStorage from '@react-native-async-storage/async-storage';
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
