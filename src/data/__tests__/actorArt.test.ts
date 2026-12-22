import { ACTIONS, SHEET_COLS, frameAt, type ActorAction } from '../actorArt';

describe('actor frames', () => {
  const actions = Object.keys(ACTIONS) as ActorAction[];

  it('shows every frame of an action once per cycle, in order', () => {
    for (const action of actions) {
      const { frames } = ACTIONS[action];
      const seen = Array.from({ length: frames }, (_, i) => frameAt(action, ((i + 0.5) / frames) * 600, 600));
      expect(seen).toEqual(Array.from({ length: frames }, (_, i) => i));
      expect(frames).toBeLessThanOrEqual(SHEET_COLS);
    }
  });

  it('loops, and starts part way in when asked', () => {
    expect(frameAt('walk', 600 * 7, 600)).toBe(0);
    expect(frameAt('attack', 0, 720, 4 / 6)).toBe(4);
    expect(frameAt('attack', 300, 720, 4 / 6)).toBe(0);
  });

  it('never leaves the sheet', () => {
    for (const action of actions) {
      for (let t = -50; t < 3000; t += 7) {
        const f = frameAt(action, t, 333, 0.9);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThan(ACTIONS[action].frames);
      }
    }
  });
});
