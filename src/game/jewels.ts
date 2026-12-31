import type { JewelRules } from '../data/miniGames';
import type { Luck } from './luck';
import type { Got } from './tries';

type Rand = () => number;
export type Jewel = {
  id: number;
  kind: number;
  /** Made by lining up four. It clears its whole row and column when it goes. */
  star?: boolean;
};
export type Board = {
  cols: number;
  rows: number;
  kinds: number;
  /** Row by row from the top left. */
  cells: Jewel[];
  /** Squares with a rune lock behind them, broken by clearing the jewel in front. */
  locks: boolean[];
  nextId: number;
};

/** Runs of three or more of a kind, across and down. */
export function runsOf({ cols, rows, cells }: Pick<Board, 'cols' | 'rows' | 'cells'>): number[][] {
  const runs: number[][] = [];
  const scan = (line: number[]) => {
    let run = [line[0]];
    for (const at of line.slice(1)) {
      if (cells[at].kind === cells[run[0]].kind) run.push(at);
      else {
        if (run.length >= 3) runs.push(run);
        run = [at];
      }
    }
    if (run.length >= 3) runs.push(run);
  };
  for (let y = 0; y < rows; y++) scan(Array.from({ length: cols }, (_, x) => y * cols + x));
  for (let x = 0; x < cols; x++) scan(Array.from({ length: rows }, (_, y) => y * cols + x));
  return runs;
}

export function besides(board: Pick<Board, 'cols'>, a: number, b: number): boolean {
  const { cols } = board;
  return Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) === 1;
}

export function swap(board: Board, a: number, b: number): Board {
  const cells = [...board.cells];
  [cells[a], cells[b]] = [cells[b], cells[a]];
  return { ...board, cells };
}

/** Every swap that lines something up. */
export function movesOf(board: Board): [number, number][] {
  const { cols, rows, cells } = board;
  const moves: [number, number][] = [];
  for (let at = 0; at < cells.length; at++) {
    if (at % cols < cols - 1 && runsOf(swap(board, at, at + 1)).length) moves.push([at, at + 1]);
    if (at < cols * (rows - 1) && runsOf(swap(board, at, at + cols)).length) moves.push([at, at + cols]);
  }
  return moves;
}

/**
 * What goes now: every run, and the row and column of each star in one.
 * A run of four or more leaves a star behind, where the player's jewel landed if it is in the run.
 */
export function burst(board: Board, moved: number[] = []): { gone: number[]; stars: number[]; broken: number[] } {
  const { cols, rows, cells, locks } = board;
  const runs = runsOf(board);
  const gone = new Set(runs.flat());
  const stars = runs.filter((r) => r.length >= 4).map((r) => r.find((at) => moved.includes(at)) ?? r[Math.floor(r.length / 2)]);
  const lit = [...gone].filter((at) => cells[at].star);
  for (let at = lit.pop(); at !== undefined; at = lit.pop()) {
    const row = Math.floor(at / cols);
    const line = [...Array.from({ length: cols }, (_, x) => row * cols + x), ...Array.from({ length: rows }, (_, y) => y * cols + (at! % cols))];
    for (const next of line) {
      if (gone.has(next)) continue;
      gone.add(next);
      if (cells[next].star) lit.push(next);
    }
  }
  return { gone: [...gone], stars, broken: [...gone].filter((at) => locks[at]) };
}

/** Clears the burst, breaks its locks, and lets the jewels above fall down with new ones on top. */
export function settle(board: Board, { gone, stars, broken }: ReturnType<typeof burst>, rand: Rand = Math.random): Board {
  const { cols, rows, kinds } = board;
  let { nextId } = board;
  const cells = [...board.cells];
  const out = new Set(gone);
  for (const at of stars) {
    out.delete(at);
    cells[at] = { id: nextId++, kind: cells[at].kind, star: true };
  }
  const next = [...cells];
  for (let x = 0; x < cols; x++) {
    const kept: Jewel[] = [];
    for (let y = rows - 1; y >= 0; y--) if (!out.has(y * cols + x)) kept.push(cells[y * cols + x]);
    for (let y = rows - 1; y >= 0; y--) next[y * cols + x] = kept.shift() ?? { id: nextId++, kind: Math.floor(rand() * kinds) };
  }
  return { ...board, cells: next, locks: board.locks.map((l, i) => l && !broken.includes(i)), nextId };
}

export const locksLeft = (board: Board) => board.locks.filter(Boolean).length;

/** Locks broken, out of all there were. */
export function locksGot(rules: JewelRules, board: Board): Got {
  const of = [...rules.gate.join('')].filter((c) => c === 'x').length;
  return { n: of - locksLeft(board), of };
}

/** New jewels everywhere, nothing lined up yet, and at least one move to make. Stars and locks stay. */
export function shuffle(board: Board, rand: Rand = Math.random): Board {
  for (;;) {
    let { nextId } = board;
    const cells: Jewel[] = [];
    for (let at = 0; at < board.cols * board.rows; at++) {
      const x = at % board.cols;
      const taken = (k: number) =>
        (x > 1 && cells[at - 1].kind === k && cells[at - 2].kind === k) ||
        (at >= board.cols * 2 && cells[at - board.cols].kind === k && cells[at - board.cols * 2].kind === k);
      const free = Array.from({ length: board.kinds }, (_, k) => k).filter((k) => !taken(k));
      cells.push({ id: nextId++, kind: free[Math.floor(rand() * free.length)], star: board.cells[at]?.star });
    }
    const next = { ...board, cells, nextId };
    if (movesOf(next).length) return next;
  }
}

export function makeBoard(rules: JewelRules, rand: Rand = Math.random): Board {
  const cols = rules.gate[0].length;
  const locks = rules.gate.flatMap((row) => [...row].map((c) => c === 'x'));
  return shuffle({ cols, rows: rules.gate.length, kinds: rules.kinds, cells: [], locks, nextId: 0 }, rand);
}

/** Moves to break the locks with. Every lost try adds some, so nobody is stuck. */
export function movesFor(rules: JewelRules, luck: Luck, losses: number): number {
  return rules.moves + rules.luck[luck] + Math.min(losses, 5) * 3;
}
