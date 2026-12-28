import AsyncStorage from '@react-native-async-storage/async-storage';
import { collectYield } from '../../game/economy';
import { landOf } from '../../game/town';
import { digCoins } from '../../game/world';
import { useKidsStore } from '../kidsStore';

const CAMP_MINE = landOf(1).mine;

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
    expect(state.levelsSeen).toBe(0);
  });

  it('does not celebrate levels finished before the screen existed', async () => {
    const save = (extra: object) =>
      AsyncStorage.setItem(
        'little-keep-save-v1',
        JSON.stringify({
          state: { started: true, questsDone: ['baker'], buildingLevels: { castle: 1, lookout: 4 }, towerLevels: [1, 1, 1, 1], ...extra },
          version: 0,
        })
      );
    await save({});
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().levelsSeen).toBe(1);

    // Closed the game before pressing the button: the screen is still due.
    await save({ levelsSeen: 0, spotStage: 0 });
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().levelsSeen).toBe(0);
    useKidsStore.getState().seeLevels();
    expect(useKidsStore.getState().levelsSeen).toBe(1);

    // The count of the level list before the story maps means nothing here.
    await save({ levelsSeen: 9 });
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().levelsSeen).toBe(1);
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
    expect(useKidsStore.getState().repair('tower-0')).toMatchObject({ ok: true, done: true, message: 'The tower is good as new!' });
    const state = useKidsStore.getState();
    expect(state.towerLevels).toEqual([4, 4, 4, 4]);
    expect(state.towerHp).toEqual([66, 66, 66, 66]);
    expect(state.carryingWood).toBe(0);
    expect(state.resources.wood).toBe(8);
  });

  it('takes nothing for the next level of a fallen tower until it is repaired', () => {
    useKidsStore.setState((s) => ({
      buildingLevels: { ...s.buildingLevels, castle: 3 },
      towerLevels: [2, 2, 2, 2],
      towerHp: [0, 46, 46, 46],
      resources: { ...s.resources, wood: 50, coins: 50 },
    }));
    expect(useKidsStore.getState().payInto('tower-0')).toMatchObject({ ok: false, message: 'Repair this tower first. Then you can upgrade it.' });
    expect(useKidsStore.getState().resources).toMatchObject({ wood: 50, coins: 50 });
    expect(useKidsStore.getState().payInto('tower-1').ok).toBe(true);
    useKidsStore.getState().repair('tower-0');
    expect(useKidsStore.getState().payInto('tower-0').ok).toBe(true);
    expect(useKidsStore.getState().towerLevels[0]).toBe(2);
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

  it('fills a square from your back first, then the hall, and builds when it is full', () => {
    useKidsStore.setState((s) => ({
      carryingWood: 5,
      carryingCoins: 4,
      resources: { ...s.resources, wood: 10, coins: 3 },
    }));
    const first = useKidsStore.getState().payInto('farm');
    expect(first).toMatchObject({ ok: true, built: false, back: { wood: 1, coins: 1 }, hall: { wood: 0, coins: 0 } });
    for (let i = 0; i < 20 && !useKidsStore.getState().buildingLevels.farm; i++) useKidsStore.getState().payInto('farm');
    const state = useKidsStore.getState();
    expect(state.buildingLevels.farm).toBe(1);
    expect(state.buildingHp.farm).toBeGreaterThan(0);
    expect([state.carryingWood, state.carryingCoins]).toEqual([0, 0]);
    expect([state.resources.wood, state.resources.coins]).toEqual([7, 3]);
  });

  it('keeps a part payment in a corner square, and raises the tower once the rest arrives', () => {
    useKidsStore.setState((s) => ({ carryingWood: 5, resources: { ...s.resources, wood: 4, coins: 6 } }));
    expect(useKidsStore.getState().payInto('tower-2', true)).toMatchObject({ ok: true, built: false });
    expect(useKidsStore.getState().buildingFund['tower-2']).toEqual({ wood: 8, coins: 6 });
    expect(useKidsStore.getState().payInto('tower-2')).toMatchObject({ ok: false, message: 'Need 2 more coins.' });
    useKidsStore.setState({ carryingCoins: 2 });
    expect(useKidsStore.getState().payInto('tower-2', true).built).toBe(true);
    const state = useKidsStore.getState();
    expect(state.towerLevels).toEqual([0, 0, 1, 0]);
    expect(state.buildingLevels.lookout).toBe(1);
    expect(state.buildingFund['tower-2']).toEqual({ wood: 0, coins: 0 });
    expect([state.resources.wood, state.resources.coins, state.carryingWood]).toEqual([1, 0, 0]);
  });

  it('raises the wall with the fourth tower', () => {
    useKidsStore.setState((s) => ({ towerLevels: [1, 1, 1, 0], resources: { ...s.resources, wood: 8, coins: 8 } }));
    expect(useKidsStore.getState().payInto('tower-3', true).built).toBe(true);
    const state = useKidsStore.getState();
    expect(state.fortLevel).toBe(1);
    expect(state.wallHp.every((hp) => hp > 0)).toBe(true);
  });

  it('takes nothing into a locked square', () => {
    useKidsStore.setState((s) => ({ resources: { ...s.resources, wood: 99, coins: 99 } }));
    expect(useKidsStore.getState().payInto('castle', true).ok).toBe(false);
    expect(useKidsStore.getState().payInto('mill', true).ok).toBe(false);
    expect(useKidsStore.getState().resources).toMatchObject({ wood: 99, coins: 99 });
  });

  it('loads an old save with an overfull square, builds from it and hands back the rest', async () => {
    await AsyncStorage.setItem(
      'little-keep-save-v1',
      JSON.stringify({
        state: {
          playerName: 'Old',
          started: true,
          resources: { food: 5, wood: 1, stars: 0, coins: 2 },
          carryingWood: 3,
          buildingLevels: { castle: 1, farm: 0 },
          buildingFund: { farm: { wood: 12, coins: 4 } },
        },
        version: 0,
      })
    );
    await useKidsStore.persist.rehydrate();
    expect(useKidsStore.getState().payInto('farm').built).toBe(true);
    const state = useKidsStore.getState();
    expect(state.buildingLevels.farm).toBe(1);
    expect(state.resources).toMatchObject({ wood: 5, coins: 2 });
    expect(state.carryingWood).toBe(3);
  });

  it('moves the back into the hall piece by piece', () => {
    useKidsStore.setState((s) => ({ carryingWood: 2, carryingCoins: 1, resources: { ...s.resources, wood: 0, coins: 0 } }));
    expect(useKidsStore.getState().storePiece()).toEqual({ wood: 1, coins: 1 });
    expect(useKidsStore.getState().storePiece()).toEqual({ wood: 1, coins: 0 });
    expect(useKidsStore.getState().storePiece()).toEqual({ wood: 0, coins: 0 });
    expect(useKidsStore.getState().resources).toMatchObject({ wood: 2, coins: 1 });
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

  it('remembers that the goal box was rolled up', () => {
    useKidsStore.getState().rollGoals(true);
    expect(useKidsStore.getState().goalsRolledUp).toBe(true);
    useKidsStore.getState().rollGoals(false);
    expect(useKidsStore.getState().goalsRolledUp).toBe(false);
  });

  it('has a limit for wood and another for coins', () => {
    const game = () => useKidsStore.getState();
    expect(game().pickWood(25)).toMatchObject({ taken: 20, leftover: 5 });
    expect(game().pickWood(1).ok).toBe(false);
    expect(game().pickCoins(25)).toMatchObject({ taken: 20, leftover: 5 });
    expect([game().carryingWood, game().carryingCoins]).toEqual([20, 20]);
  });

  it('finds the gold mine by the camp, takes its towers, and starts the next map on empty land', () => {
    const game = () => useKidsStore.getState();
    expect(game().payInto('outpost-0').ok).toBe(false);
    expect(game().chopTree('cover-c0').message).toContain('glitters');
    game().chopTree('cover-c1');
    expect(game().chopTree('cover-c2').revealedMine).toBe(true);
    expect(digCoins(CAMP_MINE, game().outposts)).toBe(3);
    useKidsStore.setState((s) => ({ resources: { ...s.resources, wood: 50, coins: 50 } }));
    expect(game().payInto('outpost-0', true)).toMatchObject({ ok: true, built: true });
    expect(game().payInto('outpost-0', true).ok).toBe(false);
    expect(digCoins(CAMP_MINE, game().outposts)).toBe(5);

    useKidsStore.setState((s) => ({ questsDone: ['baker'], buildingLevels: { ...s.buildingLevels, lookout: 4 } }));
    game().seeLevels();
    expect(game()).toMatchObject({ levelsSeen: 1, revealedMines: [], outposts: [false, false], towerLevels: [0, 0, 0, 0], questsDone: ['baker'], recruited: ['pip'] });
    expect(game().buildingLevels).toMatchObject({ castle: 1, farm: 0, lookout: 0 });
  });
});

describe('moving on to the next map', () => {
  const game = () => useKidsStore.getState();
  const won = { questsDone: ['baker' as const], towerLevels: [1, 1, 1, 1] };
  beforeEach(() => {
    game().reset();
    useKidsStore.setState((s) => ({ ...won, buildingLevels: { ...s.buildingLevels, lookout: 4 } }));
  });

  it('takes along the stores and the backpack, on top of the new supplies', () => {
    useKidsStore.setState({ resources: { food: 0, wood: 0, coins: 0, stars: 2 }, carryingWood: 0, carryingCoins: 0 });
    game().seeLevels();
    const bare = game().resources;
    expect(bare.stars).toBe(2);

    useKidsStore.setState((s) => ({
      ...won,
      levelsSeen: 0,
      buildingLevels: { ...s.buildingLevels, lookout: 4 },
      resources: { food: 31, wood: 40, coins: 55, stars: 2 },
      carryingWood: 7,
      carryingCoins: 9,
    }));
    game().seeLevels();
    expect(game().resources).toEqual({ food: bare.food + 31, wood: bare.wood + 40, coins: bare.coins + 55, stars: 2 });
    expect([game().carryingWood, game().carryingCoins]).toEqual([7, 9]);
    expect(game().towerLevels).toEqual([0, 0, 0, 0]);
  });

  it('gives back what lies in half-paid squares, once', () => {
    useKidsStore.setState({ resources: { food: 0, wood: 10, coins: 10, stars: 0 }, buildingFund: { farm: { wood: 3, coins: 0 }, castle: { wood: 2, coins: 4 } } });
    game().seeLevels();
    const after = game().resources;
    expect(after).toMatchObject({ wood: 10 + 5 + 10, coins: 10 + 4 + 6 });
    expect(game().buildingFund).toEqual({});
    game().seeLevels();
    expect(game().resources).toEqual(after);
  });

  it('forgets it all on a new game', () => {
    useKidsStore.setState({ carryingWood: 7, carryingCoins: 9, resources: { food: 9, wood: 90, coins: 90, stars: 1 } });
    game().reset();
    expect(game()).toMatchObject({ carryingWood: 0, carryingCoins: 0, resources: { wood: 4, coins: 0, stars: 0 } });
  });
});

describe('music and sounds', () => {
  it('are switched one by one, and starting over leaves the music the way it was', () => {
    useKidsStore.setState(useKidsStore.getInitialState());
    useKidsStore.getState().toggleMusic();
    expect(useKidsStore.getState()).toMatchObject({ music: false, sound: true });
    useKidsStore.getState().reset();
    useKidsStore.getState().startGame('Ada');
    expect(useKidsStore.getState()).toMatchObject({ music: false, sound: true });
  });

  it('keeps an older save silent that had all sound off', () => {
    const merge = useKidsStore.persist.getOptions().merge!;
    const load = (saved: object) => merge(saved, useKidsStore.getInitialState());
    expect(load({ sound: false })).toMatchObject({ music: false, sound: false });
    expect(load({ sound: true })).toMatchObject({ music: true, sound: true });
    expect(load({ sound: false, music: true })).toMatchObject({ music: true, sound: false });
  });
});

describe("Old Quill's voice", () => {
  it('is on at first, and starting over leaves it the way it was', () => {
    useKidsStore.setState(useKidsStore.getInitialState());
    expect(useKidsStore.getState().sound).toBe(true);
    useKidsStore.getState().toggleSound();
    useKidsStore.getState().reset();
    expect(useKidsStore.getState().sound).toBe(false);
    useKidsStore.getState().startGame('Ada');
    expect(useKidsStore.getState().sound).toBe(false);
  });
});
