import { spotBase } from '../spots';

/** The lowest a spot's picture reaches below its x/y, see `SPOT_RISE`. */
const FRONT = { patch: 0.23, kitten: 0.19, 'far-tower': 0.38, bumble: 0.38 } as const;

describe('spotBase', () => {
  it.each(['patch', 'kitten', 'far-tower', 'bumble'] as const)('keeps a hero below %s in front of it', (id) => {
    for (const done of [false, true]) for (const dx of [-0.6, -0.2, 0, 0.2, 0.6]) expect(spotBase(id, done, dx)).toBeLessThan(FRONT[id]);
  });

  it('keeps a hero on the vegetables in front of the patch, and one behind the fence hidden by it', () => {
    expect(spotBase('patch', true, 0)).toBeLessThan(-0.3);
    expect(spotBase('patch', true, 0)).toBeGreaterThan(-0.45);
    expect(spotBase('patch', true, 0.4)).toBeGreaterThan(spotBase('patch', true, 0));
  });
});
