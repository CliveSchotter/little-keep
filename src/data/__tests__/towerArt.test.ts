import { FLAG_FRAMES, GUARD_COLS, GUARD_ROWS, WATCH_MS, aimCell, aimDir, flagFrame, watchCell } from '../towerArt';

describe('tower archer frames', () => {
  it('turns to the nearest of eight directions, clockwise from the right', () => {
    const ways = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    expect(ways.map(([x, y]) => aimDir(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(aimDir(10, -1)).toBe(0);
  });

  it('looks both ways on watch and never leaves the first row', () => {
    const seen = new Set<number>();
    for (let t = -500; t < WATCH_MS * 2; t += 40) seen.add(watchCell(t));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('looses, reaches for an arrow, draws and holds', () => {
    expect([0, 150, 300, 400].map((t) => aimCell(2, t, 9999) - GUARD_COLS - 8)).toEqual([1, 2, 3, 0]);
    expect(aimCell(7, 9999, 0)).toBe(GUARD_COLS * GUARD_ROWS - 1);
  });

  it('keeps the flag on its sheet', () => {
    for (let t = -100; t < 3000; t += 30) {
      expect(flagFrame(t)).toBeGreaterThanOrEqual(0);
      expect(flagFrame(t)).toBeLessThan(FLAG_FRAMES);
    }
  });
});
