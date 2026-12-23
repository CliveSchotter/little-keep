import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { distAt, easier, jump, jumpPart, makeCourse, startRun, steer, stepRun, type Run } from '../escapeRun';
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
  /** Looks at the next row under half a second ahead, steps out of the way of tall things and jumps low ones. */
  const careful = (jumps: boolean) => (run: Run) => {
    const { speed, jump: air } = run.course.rules;
    const ahead = run.course.things.filter((t) => t.kind !== 'log' && t.at > run.dist);
    const row = ahead.filter((t) => t.at === ahead[0]?.at);
    if (!row.length) return run;
    const now = speed[0] + ((speed[1] - speed[0]) * run.seconds) / run.course.rules.seconds;
    const left = (row[0].at - run.dist) / now;
    if (left > 0.45) return run;
    const tall = (lane: number) => row.some((t) => t.lane === lane && ['rock', 'pine', 'troll'].includes(t.kind));
    const free = [0, 1, 2].filter((l) => !tall(l)).sort((a, b) => Math.abs(a - run.lane) - Math.abs(b - run.lane))[0];
    if (free !== run.lane) return steer(run, free < run.lane ? -1 : 1);
    const low = row.some((t) => t.kind === 'bar' || t.lane === run.lane);
    return jumps && low && left < air / 2 && jumpPart(run) === null ? jump(run) : run;
  };

  it('can always be won without a bump', () => {
    for (const seed of SEEDS) expect(play(seed, careful(true))).toMatchObject({ status: 'won', logs: rules.logs });
  });

  it('can\'t be won without jumping', () => {
    const won = SEEDS.filter((seed) => play(seed, careful(false)).status === 'won');
    expect(won.length).toBeLessThan(SEEDS.length * 0.05);
  });

  it('jumps again on landing when asked just before', () => {
    let run = jump(startRun({ ...makeCourse(rules, seeded(1)), things: [] }));
    while ((jumpPart(run) ?? 1) < 0.5) run = stepRun(run, 1 / 60);
    expect(jump(run).jumpNext).toBe(false);
    while ((jumpPart(run) ?? 1) < 0.85) run = stepRun(run, 1 / 60);
    run = jump(run);
    for (let i = 0; i < 12; i++) run = stepRun(run, 1 / 60);
    expect(jumpPart(run)).toBeLessThan(0.3);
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
