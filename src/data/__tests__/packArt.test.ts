import { PACK_COINS, PACK_LOGS, packStep } from '../packArt';
import { CARRY_MAX } from '../../game/world';

it.each([PACK_LOGS.length, PACK_COINS.length])('fills the pack in %i steps, from the first piece to a full load', (steps) => {
  const shown = Array.from({ length: CARRY_MAX + 1 }, (_, n) => packStep(n, steps));
  expect(shown[0]).toBe(0);
  expect(shown[1]).toBe(1);
  expect(shown.indexOf(steps)).toBe(CARRY_MAX);
  expect(new Set(shown).size).toBe(steps + 1);
  expect([...shown].sort((a, b) => a - b)).toEqual(shown);
});
