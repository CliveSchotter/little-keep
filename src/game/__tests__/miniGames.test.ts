import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { distAt, easier, makeCourse, startRun, steer, stepRun, type Run } from '../escapeRun';
import { followRoad, hintRoad, makeRoad, missedStops, roadDone, turnStone } from '../roadPuzzle';

/** The same numbers every time, so a failure can be looked at. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const of = <K extends MiniGame['kind']>(kind: K) =>
  Object.values(MINI_GAMES).filter((g): g is Extract<MiniGame, { kind: K }> => g.kind === kind);

describe.each(of('road').map((g) => [g.goal, g.rules] as const))('the path puzzle: %s', (_, rules) => {
  it('always starts unfinished and can always be finished with hints', () => {
    for (const seed of SEEDS) {
      let road = makeRoad(rules, seeded(seed));
      expect(roadDone(road)).toBe(false);
      expect(road.stones.filter((s) => s.stop)).toHaveLength(rules.stops.length);
      expect(road.answer.length).toBeGreaterThanOrEqual(rules.route[0]);
      expect(road.answer.length).toBeLessThanOrEqual(rules.route[1]);
      for (let h = hintRoad(road); h; h = hintRoad(road)) road = h.road;
      expect(roadDone(road)).toBe(true);
    }
  });

  it('comes back to the same path after four turns', () => {
    const road = makeRoad(rules, seeded(5));
    let turned = road;
    for (let i = 0; i < 4; i++) turned = turnStone(turned, road.from);
    expect(followRoad(turned)).toEqual(followRoad(road));
  });
});

it('does not count a path that misses a load', () => {
  const straight = { shape: 'straight' as const, turns: 0 };
  const road = { cols: 2, rows: 1, from: 0, to: 0, answer: [], stones: [straight, { ...straight, stop: 'flour' as const }] };
  const { path, through } = followRoad(road);
  expect(through).toBe(true);
  expect(missedStops(road, path)).toEqual(['flour']);
  expect(roadDone(road)).toBe(false);
});

describe.each(of('run').map((g) => [g.how, g.rules] as const))('the escape: %s', (_, rules) => {
  const play = (seed: number, think: (run: Run) => Run) => {
    let run = startRun(makeCourse(rules, seeded(seed)));
    while (run.status === 'running') run = stepRun(think(run), 1 / 60);
    return run;
  };
  /** Steps out of the way of the next row, one lane at a time, half a second ahead. */
  const careful = (run: Run) => {
    const ahead = run.course.things.filter((t) => t.kind !== 'log' && t.at > run.dist);
    const next = ahead.filter((t) => t.at === ahead[0]?.at);
    if (!next.length || next[0].at - run.dist > run.course.rules.speed[1] * 0.5) return run;
    const blocked = (lane: number) => next.some((t) => t.lane === lane);
    if (!blocked(run.lane)) return run;
    const free = [0, 1, 2].filter((l) => !blocked(l)).sort((a, b) => Math.abs(a - run.lane) - Math.abs(b - run.lane))[0];
    return steer(run, free < run.lane ? -1 : 1);
  };

  it('can always be won without a bump', () => {
    for (const seed of SEEDS) expect(play(seed, careful)).toMatchObject({ status: 'won', logs: rules.logs });
  });

  it('is lost by standing still', () => {
    for (const seed of SEEDS) expect(play(seed, (run) => run).status).toBe('lost');
  });

  it('gets slower after a lost run, but only so far', () => {
    expect(easier(rules, 0)).toEqual(rules);
    expect(easier(rules, 2).speed[1]).toBeLessThan(rules.speed[1]);
    expect(easier(rules, 50)).toEqual(easier(rules, 100));
    expect(distAt(easier(rules, 2), 10)).toBeLessThan(distAt(rules, 10));
  });
});
