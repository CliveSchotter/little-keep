import type { BuildingId } from '../../data/types';
import { CAMP_SITES } from '../../game/build';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LEVELS } from '../../data/campaign';
import { currentLevel, levelsCleared } from '../../game/progress';
import { forestOf } from '../../game/forest';
import { useKidsStore } from '../kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const game = () => useKidsStore.getState();
const rich = () => useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 500, wood: 500, coins: 500 } }));

async function load(state: object) {
  await AsyncStorage.setItem('little-keep-save-v1', JSON.stringify({ state, version: 0 }));
  await useKidsStore.persist.rehydrate();
}

describe('the ten maps', () => {
  beforeEach(() => {
    game().reset();
    game().startGame('Sam');
  });

  /** Does what the map asks for, only through what the game lets a player do. */
  function win() {
    rich();
    const level = currentLevel(game());
    for (const id of level.winQuests) expect(game().doQuest(id).ok).toBe(true);
    for (const id of level.winRecruited ?? []) expect(game().recruit(id).ok).toBe(true);
    if (level.winLookout) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
    const towers = (rank: number) => {
      for (let i = 0; i < 4; i++) if (game().towerLevels[i] < rank) expect(game().payInto(`tower-${i}`, true).built).toBe(true);
    };
    // Each hut waits for the four towers of the rank before.
    const hut = level.winBuildings?.castle ?? 1;
    for (let to = 2; to <= hut; to++) {
      towers(to - 1);
      expect(game().payInto('castle', true).built).toBe(true);
    }
    for (const site of CAMP_SITES) {
      const want = level.winBuildings?.[site as BuildingId] ?? 0;
      if (want > game().buildingLevels[site as BuildingId]) expect({ n: level.n, ...game().payInto(site, true) }).toMatchObject({ built: true });
    }
    towers(level.winBuildings?.wall ?? 0);
    if (level.winRaids) game().countRaids(level.winRaids);
    if (level.winMine) for (const id of forestOf(level.n).mines[0].cover) game().chopTree(id);
    if (level.winSpot) {
      if (game().spotStage === 0) game().advanceSpot();
      if (level.map.spot?.cost) expect(game().paySpot(true).built).toBe(true);
      else game().advanceSpot();
    }
  }

  it('can all be won in order, each opening the next', () => {
    game().seeLevels();
    expect(game().introSeen).toBe(true);
    for (const level of LEVELS) {
      expect(currentLevel(game()).n).toBe(level.n);
      expect(levelsCleared(game())).toBe(level.n - 1);
      win();
      expect(levelsCleared(game())).toBe(level.n);
      const { recruited, heroXp } = game();
      game().seeLevels();
      expect(game().levelsSeen).toBe(level.n);
      expect(game().recruited).toEqual(recruited);
      for (const id of recruited) expect(game().heroXp[id] ?? 0).toBeGreaterThanOrEqual(heroXp[id] ?? 0);
      if (level.n === LEVELS.length) continue;
      expect(game()).toMatchObject({ choppedTrees: [], foes: [], raidsShooed: 0, towerLevels: [0, 0, 0, 0] });
      expect(Object.entries(game().buildingLevels).filter(([, lv]) => lv > 0)).toEqual([['castle', 1]]);
    }
    expect(game().questsDone).toEqual(['baker', 'gate', 'scarecrow', 'garden', 'stone', 'kitten', 'woods']);
    expect(game().resources.stars).toBe(2 + 2 + 2 + 3 + 3 + 4 + 5 - 2);
    rich();
    expect(game().recruit('nana').ok).toBe(true);
  });

  it('keeps later friends, quests and buildings for their own map', () => {
    rich();
    expect(game().recruit('mira').ok).toBe(false);
    expect(game().doQuest('garden').ok).toBe(false);
    for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
    expect(game().payInto('castle', true).ok).toBe(false);
  });

  it('fills the square of a place step by step and keeps it through a reload', async () => {
    useKidsStore.setState({ levelsSeen: 9, spotStage: 1, introSeen: true });
    rich();
    expect(game().paySpot()).toMatchObject({ ok: true, built: false });
    const saved = game().spotFund;
    expect(saved.food).toBeGreaterThan(0);
    await useKidsStore.persist.rehydrate();
    expect(game()).toMatchObject({ levelsSeen: 9, spotStage: 1, spotFund: saved });
    for (let i = 0; i < 20 && game().spotStage < 2; i++) game().paySpot();
    expect(game().spotStage).toBe(2);
    expect(game().questsDone).toContain('woods');
  });
});

describe('an older save', () => {
  it('in its first level keeps its woods and everything it has', async () => {
    await load({
      playerName: 'Daniel',
      started: true,
      resources: { food: 9, wood: 7, stars: 2, coins: 3 },
      towerLevels: [1, 1, 0, 0],
      buildingLevels: { castle: 1, farm: 1, lookout: 2 },
      questsDone: ['baker'],
      choppedTrees: ['p0-1', 'g3-4'],
      levelsSeen: 1,
    });
    expect(game()).toMatchObject({
      playerName: 'Daniel',
      levelsSeen: 0,
      introSeen: false,
      choppedTrees: ['p0-1', 'g3-4'],
      towerLevels: [1, 1, 0, 0],
      resources: { food: 9, wood: 7, stars: 2, coins: 3 },
    });
  });

  it('further on goes to its place in the story with fresh woods', async () => {
    await load({
      started: true,
      towerLevels: [2, 2, 2, 2],
      fortLevel: 2,
      buildingLevels: { castle: 2, farm: 2, workshop: 1, lookout: 4, wall: 2 },
      recruited: ['pip', 'mira', 'nana'],
      questsDone: ['baker', 'garden'],
      choppedTrees: ['p0-1'],
      levelsSeen: 5,
    });
    expect(currentLevel(game()).n).toBe(6);
    expect(game()).toMatchObject({ choppedTrees: [], recruited: ['pip', 'mira', 'nana'], towerLevels: [2, 2, 2, 2] });
  });

  it('that had finished everything lands after the last map', async () => {
    await load({
      started: true,
      towerLevels: [4, 4, 4, 4],
      fortLevel: 4,
      buildingLevels: { castle: 5, workshop: 1, lookout: 4, wall: 4 },
      recruited: ['pip', 'mira', 'blink', 'nana'],
      questsDone: ['baker', 'garden', 'kitten', 'woods', 'lantern', 'fair'],
    });
    expect(game().levelsSeen).toBe(LEVELS.length);
  });
});
