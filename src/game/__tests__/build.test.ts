import { NOTHING_BUILT } from '../../data/catalog';
import type { BuildingId } from '../../data/types';
import { TOWN_SITES, buildPlan, findText, nextBuild, shortText, type BuildSnap } from '../build';

type Over = Partial<Omit<BuildSnap, 'buildingLevels'>> & { levels?: Partial<Record<BuildingId, number>> };

function snap({ levels, ...over }: Over = {}): BuildSnap {
  return {
    buildingLevels: { ...NOTHING_BUILT, castle: 1, ...levels },
    towerLevels: [0, 0, 0, 0],
    resources: { food: 0, wood: 0, stars: 0, coins: 0 },
    carryingWood: 0,
    carryingCoins: 0,
    buildingFund: {},
    ...over,
  };
}

/** Every building the later maps bring, finished. */
const town = Object.fromEntries(TOWN_SITES.map((id) => [id, 3]));

describe('build plans', () => {
  it('counts the hall, your back and what is already in the plot', () => {
    const plan = buildPlan(
      snap({
        resources: { food: 0, wood: 3, stars: 0, coins: 4 },
        carryingWood: 2,
        buildingFund: { 'tower-1': { wood: 3, coins: 4 } },
      }),
      'tower-1'
    );
    expect(plan.cost).toEqual([
      { kind: 'wood', have: 8, need: 8, paid: 3 },
      { kind: 'coins', have: 8, need: 8, paid: 4 },
    ]);
    expect(plan.status).toBe('ready');
  });

  it('says exactly what is missing and where to get it', () => {
    const plan = buildPlan(snap({ resources: { food: 0, wood: 8, stars: 0, coins: 3 } }), 'farm');
    expect(plan.status).toBe('short');
    expect(shortText(plan)).toBe('1 more coin');
    expect(findText(plan)).toBe('Shoo trolls to get coins.');
  });

  it('locks a plot until the hut is big enough, and says so', () => {
    expect(buildPlan(snap(), 'mill')).toMatchObject({ status: 'locked', lock: 'Hut 3' });
    expect(buildPlan(snap({ towerLevels: [1, 1, 0, 0] }), 'castle')).toMatchObject({ status: 'locked', lock: '2/4 towers' });
    expect(buildPlan(snap({ levels: { castle: 3 } }), 'mill').status).toBe('short');
  });

  it('has no cost left at the top level', () => {
    expect(buildPlan(snap({ levels: { farm: 5 } }), 'farm')).toMatchObject({ status: 'maxed', cost: [] });
  });

  it('points at corners first, then empty plots, then the hut, then nothing', () => {
    expect(nextBuild(snap({ towerLevels: [1, 0, 0, 0] }))?.site).toBe('tower-1');
    expect(nextBuild(snap({ buildingFund: { 'tower-2': { wood: 3, coins: 0 } } }))?.site).toBe('tower-2');
    expect(nextBuild(snap({ towerLevels: [1, 1, 1, 1] }))?.site).toBe('farm');
    expect(nextBuild(snap({ towerLevels: [1, 1, 1, 1], levels: { ...town, farm: 1, hut: 1, workshop: 1 } }))?.site).toBe('castle');
    expect(
      nextBuild(
        snap({ towerLevels: [4, 4, 4, 4], levels: { ...town, castle: 5, farm: 5, hut: 5, workshop: 3, mill: 5 } })
      )
    ).toBeNull();
  });
});
