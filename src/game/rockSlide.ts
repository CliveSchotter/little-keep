export const SIDE = 6;
/** Lies along its longer side, and slides only that way. */
export type Rock = { x: number; y: number; w: number; h: number };
/** The first one is the dragon stone. It is free once it reaches the top. */
export type Pile = Rock[];
export type Slide = { rock: number; by: number };

/** Reads a pile from its 36 squares, row by row: a letter for each rock, A for the dragon stone, and a dot for grass. */
export function readPile(map: string): Pile {
  return [...new Set(map.replace(/\./g, ''))].sort().map((letter) => {
    const at = [...map].flatMap((c, i) => (c === letter ? [i] : []));
    const xs = at.map((i) => i % SIDE);
    const ys = at.map((i) => Math.floor(i / SIDE));
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
  });
}

export const isFree = (pile: Pile) => pile[0].y === 0;

/** How far a rock can go back and forth, in squares: up or left first, as a number below zero. */
export function roomFor(pile: Pile, rock: number): [number, number] {
  const r = pile[rock];
  const taken = new Set(pile.flatMap((o, i) => (i === rock ? [] : squares(o))));
  const clear = (by: number) => {
    const { x, y, w, h } = slid(r, by);
    return x >= 0 && y >= 0 && x + w <= SIDE && y + h <= SIDE && squares({ x, y, w, h }).every((s) => !taken.has(s));
  };
  let min = 0;
  let max = 0;
  while (clear(min - 1)) min--;
  while (clear(max + 1)) max++;
  return [min, max];
}

function squares({ x, y, w, h }: Rock): number[] {
  return Array.from({ length: w * h }, (_, i) => (y + Math.floor(i / w)) * SIDE + x + (i % w));
}

function slid(r: Rock, by: number): Rock {
  return r.h > r.w ? { ...r, y: r.y + by } : { ...r, x: r.x + by };
}

export function slide(pile: Pile, { rock, by }: Slide): Pile {
  return pile.map((r, i) => (i === rock ? slid(r, by) : r));
}

const keyOf = (pile: Pile) => pile.map((r) => (r.h > r.w ? r.y : r.x)).join('');

/** The fewest slides that free the stone, or null when nothing does. */
export function solvePile(pile: Pile): Slide[] | null {
  type Step = { pile: Pile; from?: Step; slide?: Slide };
  const seen = new Set([keyOf(pile)]);
  let edge: Step[] = [{ pile }];
  while (edge.length) {
    const next: Step[] = [];
    for (const step of edge) {
      if (isFree(step.pile)) {
        const way: Slide[] = [];
        for (let s: Step | undefined = step; s?.slide; s = s.from) way.unshift(s.slide);
        return way;
      }
      for (let rock = 0; rock < step.pile.length; rock++) {
        const [min, max] = roomFor(step.pile, rock);
        for (let by = min; by <= max; by++) {
          if (!by) continue;
          const to = slide(step.pile, { rock, by });
          const key = keyOf(to);
          if (seen.has(key)) continue;
          seen.add(key);
          next.push({ pile: to, from: step, slide: { rock, by } });
        }
      }
    }
    edge = next;
  }
  return null;
}
