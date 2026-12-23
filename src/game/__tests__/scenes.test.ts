import { LEVELS } from '../../data/campaign';
import { ALL_SITES, HALL_PAD, padFor } from '../pads';
import { inRing, townOf } from '../town';
import { forestOf } from '../forest';
import { currentLevel, storyWaits } from '../progress';
import { SCENE_AFTER, STONE, STONE_SCENE, sceneDue, stoneStands, type SceneState } from '../scenes';
import { COURT_PADS, FLAG, HOME, PAD_SIZE } from '../world';
import lines from '../../data/sceneLines.json';
import { useKidsStore } from '../../store/kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const game = () => useKidsStore.getState();
const state = (): SceneState => game();

/** Wins the map being played, only through what the game lets a player do. */
function win() {
  useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 900, wood: 900, coins: 900 } }));
  const level = currentLevel(game());
  for (const id of level.winQuests) game().doQuest(id);
  for (const id of level.winRecruited ?? []) game().recruit(id);
  if (level.winLookout) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
  for (const id of ['castle', 'workshop'] as const) if ((level.winBuildings?.[id] ?? 0) > game().buildingLevels[id]) game().payInto(id, true);
  if ((level.winBuildings?.wall ?? 0) > game().fortLevel) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
  if (level.winRaids) game().countRaids(level.winRaids);
  if (level.winMine) for (const id of forestOf(level.n).mines[0].cover) game().chopTree(id);
  if (level.winSpot) {
    if (game().spotStage === 0) game().advanceSpot();
    if (level.map.spot?.cost) game().paySpot(true);
    else game().advanceSpot();
  }
}

describe('the dragon stone scene', () => {
  beforeEach(() => {
    game().reset();
    game().startGame('Sam');
    game().seeLevels();
  });

  it('is the ending of map 4 and of no other map yet', () => {
    expect(SCENE_AFTER).toEqual({ 4: 'stone' });
  });

  it('plays once when map 4 is won, before its story card', () => {
    for (let n = 1; n <= 3; n++) {
      win();
      expect(sceneDue(state())).toBeUndefined();
      expect(stoneStands(game())).toBe(false);
      game().seeLevels();
    }
    expect(sceneDue(state())).toBeUndefined();
    win();
    expect(sceneDue(state())).toBe('stone');
    expect(stoneStands(game())).toBe(true);

    game().playScene('stone');
    expect(sceneDue(state())).toBeUndefined();
    expect(storyWaits(game())).toBe(true);
    game().endScene();
    expect(game().scene).toBeNull();
    // The card follows, and the scene doesn't start again behind it.
    expect(sceneDue(state())).toBeUndefined();
    expect(storyWaits(game())).toBe(true);

    game().seeLevels();
    expect(game().levelsSeen).toBe(4);
    expect(sceneDue(state())).toBeUndefined();
    expect(stoneStands(game())).toBe(true);
  });

  it('waits while a quest game is open', () => {
    for (let n = 1; n <= 3; n++) {
      win();
      game().seeLevels();
    }
    win();
    expect(sceneDue({ ...state(), playing: 'stone' })).toBeUndefined();
  });

  it('can be watched again later without touching the story', () => {
    for (let n = 1; n <= 5; n++) {
      win();
      game().seeLevels();
    }
    const before = game().levelsSeen;
    game().playScene('stone');
    expect(storyWaits(game())).toBe(true);
    game().endScene();
    expect(game().levelsSeen).toBe(before);
    expect(storyWaits(game())).toBe(false);
    expect(sceneDue(state())).toBeUndefined();
  });

  it('keeps its beats in order, with room for both of Old Quill’s lines', () => {
    const t = STONE_SCENE;
    expect(Object.keys(lines)).toEqual(['scene-stone-1', 'scene-stone-2']);
    expect(t.rise[0]).toBeLessThan(t.rise[1]);
    expect(t.line1[1]).toBeLessThanOrEqual(t.close[0]);
    expect(t.close[1]).toBeLessThanOrEqual(t.moss[0]);
    expect(t.moss[1]).toBeLessThanOrEqual(t.light[0]);
    expect(t.light[1]).toBeLessThanOrEqual(t.wide[0]);
    expect(t.line2[1]).toBeLessThanOrEqual(t.name[0]);
    expect(t.name[1]).toBeLessThanOrEqual(t.dusk);
    expect(t.dusk).toBeLessThan(t.end);
    expect(t.end).toBeLessThanOrEqual(21);
  });
});

describe('where the dragon stone stands', () => {
  /** The foot of the stone, which is what the hero has to walk round. */
  const foot = { x: STONE.x, y: STONE.y - 0.6, half: STONE.w / 2 };
  const clear = (p: { x: number; y: number }, half: number) => Math.abs(p.x - foot.x) >= foot.half + half || Math.abs(p.y - foot.y) >= 0.6 + half;

  it('is off the hero’s starting place and the quest flag', () => {
    expect(clear(HOME, 0.8)).toBe(true);
    expect(clear(FLAG, FLAG.w / 2)).toBe(true);
  });

  it('is off every square a building is paid on, on every map from 4 on', () => {
    for (const level of LEVELS.filter((l) => l.n >= 4)) {
      const town = townOf(level.n);
      const pads = [HALL_PAD, ...ALL_SITES.flatMap((s) => [1, 2, 3].map((built) => padFor(s, built, town)))];
      for (const pad of pads) expect({ map: level.n, pad, clear: clear(pad, pad.size / 2) }).toEqual({ map: level.n, pad, clear: true });
      expect(inRing(town.ring, { x: STONE.x, y: STONE.y })).toBe(true);
      expect(inRing(town.ring, { x: STONE.x, y: STONE.y - STONE.h })).toBe(true);
    }
  });

  it('leaves the friends’ squares of Blink and Nana free', () => {
    for (const pad of COURT_PADS.filter((p) => p.id !== 'mira')) expect(clear(pad, PAD_SIZE / 2)).toBe(true);
  });
});
