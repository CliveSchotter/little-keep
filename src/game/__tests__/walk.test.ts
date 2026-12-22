import { WALK_SPEED, walkSpeed } from '../world';

describe('walkSpeed', () => {
  it('follows how far the stick is pushed', () => {
    expect(walkSpeed(1, 0)).toBe(WALK_SPEED);
    expect(walkSpeed(0.5, 0)).toBeCloseTo(WALK_SPEED / 2);
    expect(walkSpeed(0, 0)).toBe(0);
  });

  it('is no faster on a diagonal or with stick and keys together', () => {
    expect(walkSpeed(Math.SQRT2, 0)).toBe(WALK_SPEED);
    expect(walkSpeed(2, 0)).toBe(WALK_SPEED);
  });

  it('slows down with a full back', () => {
    expect(walkSpeed(1, 1)).toBeLessThan(walkSpeed(1, 0));
    expect(walkSpeed(1, 1)).toBeGreaterThan(0);
  });
});
