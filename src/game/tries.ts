/** How far a try at a mini game got: `n` out of `of`, in whole locks, seconds, steps or hundredths. */
export type Got = { n: number; of: number; /** They are hundredths, for games whose goal is another number each try. */ part?: boolean };

/** Rounded down, so a try that was lost never shows the whole of the goal. */
export const gotPart = (n: number, of: number): Got => ({ n: Math.floor((n / of) * 100), of: 100, part: true });
export const shareOf = ({ n, of }: Got) => Math.min(1, Math.max(0, n / of));

/** From this share of the way on, it really was close. */
export const CLOSE = 0.85;

/** What the lost card says on top. `before` is the best share of earlier tries, and 0 when there was none. */
export function lostTitle(share: number, before: number): string {
  if (share >= CLOSE) return 'So close!';
  if (before > 0 && share > before) return 'Your best yet!';
  return share >= 0.4 ? 'Good try!' : 'Nice start!';
}

/** A number as it stands under the bar. */
export const sayGot = (n: number, { part }: Pick<Got, 'part'>) => (part ? `${n}%` : `${n}`);
