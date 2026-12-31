import type { TiptoeRules } from '../data/miniGames';
import { rollSix, type Rand } from './dice';
import type { Luck } from './luck';
import type { Got } from './tries';
import { canCast, MAX_SPARKS, sparksAfter } from './spells';

/**
 * Sneaking past sleeping trolls. Every roll goes that many steps ahead, but a low one snaps a twig, and then everything
 * since the last bush is lost. So the question is always whether to roll again or to hide.
 */
export type Sneak = {
  rules: TiptoeRules;
  /** The step you stand on, and the one with your last bush. */
  at: number;
  bush: number;
  /** The farthest step reached. */
  far: number;
  /** How often you can still hide. */
  hides: number;
  /** Snaps until the trolls wake up, and how many there were at the start. */
  hush: number;
  maxHush: number;
  sparks: number;
  /** The bubble is up and hushes the next snap. */
  bubble: boolean;
  status: 'sneaking' | 'won' | 'lost';
};

export function startSneak(rules: TiptoeRules, luck: Luck, losses: number): Sneak {
  const start = rules.luck[luck];
  const hush = rules.snaps + rules.easier.snaps * Math.min(losses, rules.easier.times);
  return {
    rules,
    at: start.ahead,
    bush: start.ahead,
    far: start.ahead,
    hides: rules.hides + start.hides,
    hush,
    maxHush: hush,
    sparks: Math.min(MAX_SPARKS, start.sparks),
    bubble: false,
    status: 'sneaking',
  };
}

/** Which troll a step is close to, counted from the first, or null. */
export function trollBy(rules: TiptoeRules, step: number): number | null {
  const i = rules.trolls.findIndex((t) => Math.abs(t - step) <= rules.near);
  return i < 0 ? null : i;
}

/** The numbers that snap a twig from where you stand. */
export function snapsOn(s: Sneak): number[] {
  const most = trollBy(s.rules, s.at) === null ? s.rules.snap : s.rules.snapNear;
  return Array.from({ length: most }, (_, i) => i + 1);
}

/** What happened: you went on, the bubble hushed a snap, or a twig snapped. */
export type Step = { sneak: Sneak; die: number; how: 'on' | 'hushed' | 'snap'; /** A 6 found one. */ spark: boolean };

export function rollOn(s: Sneak, rand: Rand = Math.random): Step | null {
  if (s.status !== 'sneaking') return null;
  const die = rollSix(rand);
  if (snapsOn(s).includes(die)) {
    if (s.bubble) return { sneak: { ...s, bubble: false }, die, how: 'hushed', spark: false };
    const hush = s.hush - 1;
    return { sneak: { ...s, at: s.bush, hush, status: hush === 0 ? 'lost' : 'sneaking' }, die, how: 'snap', spark: false };
  }
  const at = Math.min(s.rules.steps, s.at + die);
  const spark = die === 6 && s.sparks < MAX_SPARKS;
  return { sneak: { ...s, at, far: Math.max(s.far, at), sparks: s.sparks + (spark ? 1 : 0), status: at === s.rules.steps ? 'won' : 'sneaking' }, die, how: 'on', spark };
}

/** The farthest step, out of all the way to the scale. */
export const sneakGot = (s: Sneak): Got => ({ n: s.far, of: s.rules.steps });

export function canHide(s: Sneak): boolean {
  return s.status === 'sneaking' && s.hides > 0 && s.at > s.bush;
}

/** A bush grows where you stand, and a snap brings you back no further than that. */
export function hide(s: Sneak): Sneak {
  return canHide(s) ? { ...s, bush: s.at, hides: s.hides - 1 } : s;
}

export function canBubble(s: Sneak): boolean {
  return s.status === 'sneaking' && !s.bubble && canCast('shield', s.sparks);
}

export function blowBubble(s: Sneak): Sneak {
  return canBubble(s) ? { ...s, bubble: true, sparks: sparksAfter('shield', s.sparks) } : s;
}

/** What is worth doing now, for the hint under the woods. The tests play by it too. */
export function advice(s: Sneak): 'roll' | 'hide' | 'bubble' {
  const gone = s.at - s.bush;
  const close = trollBy(s.rules, s.at) !== null;
  if (close && canBubble(s)) return 'bubble';
  if (canHide(s) && (gone >= 8 || (close && !s.bubble && gone >= 4))) return 'hide';
  return 'roll';
}

/** Stones in one row. After each row one more lies at its end, on the way up to the next. */
const ROW = 8;

/** Where a step lies, as shares of the width and height: up in bends from the bottom left to the scale at the top. */
export function stoneAt(rules: TiptoeRules, step: number): { x: number; y: number } {
  const row = Math.floor(step / (ROW + 1));
  const i = step - row * (ROW + 1);
  const rows = Math.ceil((rules.steps + 1) / (ROW + 1));
  const pitch = 0.79 / (rows - 1 + 0.55);
  const across = i < ROW ? 0.12 + (0.74 * i) / (ROW - 1) : 0.925;
  const y = 0.93 - row * pitch - (i < ROW ? 0.014 * Math.sin(i * 1.5) : pitch * 0.5);
  return { x: row % 2 ? 1 - across : across, y };
}
