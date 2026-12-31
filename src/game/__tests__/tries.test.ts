import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { bossTurn, fightGot, heroTurn, startFight } from '../bossFight';
import { makeCourse, runGot, startRun, stepRun } from '../escapeRun';
import { locksGot, makeBoard } from '../jewels';
import { makeRaid, raidGot, stepRaid } from '../strawThieves';
import { rollOn, sneakGot, startSneak } from '../tiptoe';
import { CLOSE, gotPart, lostTitle, sayGot, shareOf } from '../tries';

type RulesOf<K> = Extract<MiniGame, { kind: K }>['rules'];
const rulesOf = <K extends MiniGame['kind']>(kind: K) => Object.values(MINI_GAMES).find((g) => g.kind === kind)!.rules as RulesOf<K>;

describe('how far a try got', () => {
  it('on the sled is the share of the road', () => {
    let run = startRun(makeCourse(rulesOf('run')));
    while (run.status === 'running') run = stepRun(run, 1 / 60);
    expect(run.status).toBe('lost');
    expect(runGot(run)).toEqual({ n: Math.floor((run.dist / run.course.end) * 100), of: 100, part: true });
  });

  it('at the gate is the locks broken', () => {
    const rules = rulesOf('jewels');
    const board = makeBoard(rules);
    const of = board.locks.filter(Boolean).length;
    expect(locksGot(rules, board)).toEqual({ n: 0, of });
    const first = board.locks.indexOf(true);
    expect(locksGot(rules, { ...board, locks: board.locks.map((l, i) => l && i !== first) })).toEqual({ n: 1, of });
  });

  it('in the carrot bed is the seconds the straw was safe', () => {
    let raid = makeRaid(rulesOf('thieves'), 'twist', 0);
    while (raid.status === 'running') raid = stepRaid(raid, 1 / 60);
    expect(raid.status).toBe('lost');
    expect(raidGot(raid)).toEqual({ n: Math.floor(raid.seconds), of: 40 });
    expect(raidGot(raid).n).toBeLessThan(40);
  });

  it('against the golem is the share of the grumps he had this time', () => {
    let fight = startFight(rulesOf('boss'), 'help', 3, { friends: 0, plus: 0 });
    expect(fightGot(fight).n).toBe(0);
    fight = bossTurn(heroTurn(fight, 'attack', () => 0.5)!.fight, () => 0.5).fight;
    expect(fightGot(fight).n).toBe(Math.floor(((fight.maxGrumps - fight.grumps) / fight.maxGrumps) * 100));
    expect(fightGot(fight).n).toBeGreaterThan(0);
  });

  it('in the woods is the farthest step, also after running back', () => {
    let sneak = startSneak(rulesOf('tiptoe'), 'help', 0);
    sneak = rollOn(sneak, () => 0.7)!.sneak;
    const far = sneak.at;
    while (sneak.status === 'sneaking') sneak = rollOn(sneak, () => 0)!.sneak;
    expect(sneak).toMatchObject({ status: 'lost', at: 0 });
    expect(sneakGot(sneak)).toEqual({ n: far, of: 35 });
  });
});

describe('the lost card', () => {
  it('says that it was close only when it was', () => {
    expect(lostTitle(CLOSE, 0)).toBe('So close!');
    for (const share of [0, 0.2, 0.5, 0.84]) for (const before of [0, 0.1, 1]) expect(lostTitle(share, before)).not.toBe('So close!');
    expect(lostTitle(0.5, 0.4)).toBe('Your best yet!');
    expect(lostTitle(0.5, 0.5)).toBe('Good try!');
    expect(lostTitle(0.1, 0)).toBe('Nice start!');
  });

  it('never rounds a lost try up to the goal', () => {
    expect(gotPart(99.99, 100).n).toBe(99);
    expect(sayGot(99, gotPart(99.99, 100))).toBe('99%');
    expect(shareOf({ n: 9, of: 12 })).toBe(0.75);
  });
});
