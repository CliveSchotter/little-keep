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

describe.each(of('run').map((g) => [g.aim, g.rules] as const))('the escape: %s', (_, rules) => {
  const play = (seed: number, think: (run: Run) => Run) => {
    let run = startRun(makeCourse(rules, seeded(seed)));
    while (run.status === 'running') run = stepRun(think(run), 1 / 60);
    return run;
  };
  /** Looks at the next row under half a second ahead, steps out of the way of tall things and jumps low ones. */
  const careful = (jumps: boolean) => (run: Run) => {
    const { speed, jump: air } = run.course.rules;
    const ahead = run.course.things.filter((t) => t.kind !== 'log' && t.kind !== 'gold' && t.at > run.dist);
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

  /** Always steers for `want(row)`, and jumps when something low lies there. */
  const heading = (want: (course: Run['course'], row: Run['course']['things'], lane: number) => number) => (run: Run) => {
    const { speed, seconds, jump: air } = run.course.rules;
    const ahead = run.course.things.filter((t) => t.kind !== 'log' && t.at > run.dist);
    // On the way to a golden log the lane is kept until it is picked up.
    if (!ahead.length || ahead[0].kind === 'gold') return run;
    const row = ahead.filter((t) => t.at === ahead[0].at);
    const left = (row[0].at - run.dist) / (speed[0] + ((speed[1] - speed[0]) * run.seconds) / seconds);
    if (left > 0.45) return run;
    const lane = want(run.course, row, run.lane);
    if (lane !== run.lane) return steer(run, lane < run.lane ? -1 : 1);
    return row.some((t) => t.kind === 'bar' || t.lane === lane) && left < air / 2 && jumpPart(run) === null ? jump(run) : run;
  };
  const TALL = ['rock', 'pine', 'troll'];
  /** The nearest lane that can be passed, and an empty one before one that has to be jumped. */
  const safest = (_: Run['course'], row: Run['course']['things'], from: number) => {
    const cost = (l: number) => row.reduce((n, t) => n + (t.lane !== l ? 0 : TALL.includes(t.kind) ? 100 : t.kind === 'bar' ? 0 : 10), Math.abs(l - from));
    return [0, 1, 2].sort((a, b) => cost(a) - cost(b))[0];
  };
  const goldAfter = (course: Run['course'], at: number) => {
    const next = course.things.filter((t) => t.kind !== 'log' && t.at > at).sort((a, b) => a.at - b.at)[0];
    return next?.kind === 'gold' ? next : undefined;
  };
  const greedy: typeof safest = (course, row, from) => goldAfter(course, row[0].at)?.lane ?? safest(course, row, from);
  const LOST_BEFORE = [0, 2, 4];

  it('has golden logs now and then, each past something to jump and beside an empty lane', () => {
    for (const seed of SEEDS) {
      const course = makeCourse(rules, seeded(seed));
      expect(new Set(course.things.map((t) => t.id)).size).toBe(course.things.length);
      const golds = course.things.filter((t) => t.kind === 'gold');
      expect(golds.length).toBeGreaterThanOrEqual(1);
      expect(golds.length).toBeLessThanOrEqual(7);
      for (const gold of golds) {
        const at = Math.max(...course.things.filter((t) => t.kind !== 'log' && t.at < gold.at).map((t) => t.at));
        const row = course.things.filter((t) => t.at === at);
        expect(row.find((t) => t.lane === gold.lane)?.kind).toMatch(/ice|trunk/);
        expect([gold.lane - 1, gold.lane + 1].some((l) => l >= 0 && l < 3 && !row.some((t) => t.lane === l))).toBe(true);
      }
    }
  });

  it('is won in the safe lane without a bump or a golden log', () => {
    for (const lost of LOST_BEFORE)
      for (const seed of SEEDS) {
        let run = startRun(makeCourse(easier(rules, lost), seeded(seed)));
        while (run.status === 'running') run = stepRun(heading(safest)(run), 1 / 60);
        expect(run).toMatchObject({ status: 'won', logs: rules.logs, golds: 0 });
      }
  });

  it('lets a good player have every golden log without a bump', () => {
    for (const lost of LOST_BEFORE)
      for (const seed of SEEDS) {
        const course = makeCourse(easier(rules, lost), seeded(seed));
        let run = startRun(course);
        while (run.status === 'running') run = stepRun(heading(greedy)(run), 1 / 60);
        expect(run).toMatchObject({ status: 'won', logs: rules.logs, golds: course.things.filter((t) => t.kind === 'gold').length });
      }
  });

  it('gives no extra life for a golden log', () => {
    const things = [{ id: 0, kind: 'gold' as const, lane: 1, at: 0.5 }];
    let run: Run = { ...startRun({ ...makeCourse(rules, seeded(1)), things }), logs: 1 };
    for (let i = 0; i < 60; i++) run = stepRun(run, 1 / 60);
    expect(run).toMatchObject({ logs: 1, golds: 1, gone: [0] });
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
