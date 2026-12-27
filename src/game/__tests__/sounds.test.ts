import { makeFoe } from '../monsters';
import { SOUND_GAP_MS, soundReady, tuneOn } from '../sounds';

const calm = { sound: true, started: true, playing: null, scene: null, foes: [] };
const troll = makeFoe('troll', 1, 'w1-1-0', { x: 5, y: 5 });

describe('the sounds', () => {
  it('keeps a handful of coins from rattling all at once', () => {
    expect(soundReady('coin', undefined, 0)).toBe(true);
    expect(soundReady('coin', 1000, 1000 + SOUND_GAP_MS.coin - 1)).toBe(false);
    expect(soundReady('coin', 1000, 1000 + SOUND_GAP_MS.coin)).toBe(true);
  });

  it('plays the tune in a calm camp', () => {
    expect(tuneOn(calm)).toBe(true);
    expect(tuneOn({ ...calm, started: false })).toBe(false);
    expect(tuneOn({ ...calm, sound: false })).toBe(false);
  });

  it('rests the tune during a raid, a quest and a scene', () => {
    expect(tuneOn({ ...calm, foes: [troll] })).toBe(false);
    expect(tuneOn({ ...calm, playing: 'golem' })).toBe(false);
    expect(tuneOn({ ...calm, scene: 'stone' })).toBe(false);
  });

  it('plays on past trolls that raid nothing, and once a raid is shooed', () => {
    expect(tuneOn({ ...calm, foes: [{ ...troll, still: true }] })).toBe(true);
    expect(tuneOn({ ...calm, foes: [{ ...troll, wild: true }] })).toBe(true);
    expect(tuneOn({ ...calm, foes: [{ ...troll, hp: 0 }] })).toBe(true);
  });
});
