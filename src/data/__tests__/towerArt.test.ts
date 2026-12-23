import { TOWER_SHOT_MS } from '../../game/towers';
import { FLAG_FRAMES, GUARD_COLS, GUARD_ROWS, RELOAD_MS, WATCH_MS, aimCell, aimDir, flagFrame, watchCell } from '../towerArt';

describe('tower archer frames', () => {
  it('turns to the nearest of eight directions, clockwise from the right', () => {
    const ways = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    expect(ways.map(([x, y]) => aimDir(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(aimDir(10, -1)).toBe(0);
  });

  it('breathes and looks round on watch, and never leaves the first two rows', () => {
    const seen = new Set<number>();
    for (let t = -500; t < WATCH_MS * 2; t += 40) seen.add(watchCell(t));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });

  it('looses, reaches for an arrow, draws and holds', () => {
    const row = 4 * GUARD_COLS;
    expect([0, 100, 180, 240, 300, 360, 400].map((t) => aimCell(2, t, 9999) - row)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(aimCell(7, RELOAD_MS + 200, 9999)).toBe(GUARD_COLS * GUARD_ROWS - 1);
  });

  it('is at full draw again before a lone tower shoots', () => {
    expect(RELOAD_MS).toBeLessThan(TOWER_SHOT_MS);
  });

  it('reaches for an arrow when a troll comes in range', () => {
    expect(aimCell(0, 9999, 0) - 2 * GUARD_COLS).toBe(2);
    expect(aimCell(0, 30, 200) - 2 * GUARD_COLS).toBe(0);
  });

  it('keeps the flag on its sheet', () => {
    for (let t = -100; t < 3000; t += 30) {
      expect(flagFrame(t)).toBeGreaterThanOrEqual(0);
      expect(flagFrame(t)).toBeLessThan(FLAG_FRAMES);
    }
  });
});
