/** Finds every state of a small puzzle and how far it is from solved, for the tests. */

/** The sticker at each place. Stickers are numbered by their places when solved. */
type Puzzle = readonly number[];

/** What there is to see of a part of the puzzle. A move may not make a difference between puzzles that look alike. */
type Look = (puzzle: Puzzle) => readonly unknown[];

/** The look of only the stickers at some places. */
export const at =
  (places: readonly number[]): Look =>
  (puzzle) =>
    places.map((place) => puzzle[place]);

/** Numbers every look that moves can give, starting with that of the solved puzzle. */
function enumerate(solved: Puzzle, moves: readonly Puzzle[], look: Look) {
  const keyOf = (puzzle: Puzzle) => String(look(puzzle));
  const puzzles = [solved];
  const numbers = new Map([[keyOf(solved), 0]]);
  const next: number[] = [];
  for (const puzzle of puzzles)
    for (const move of moves) {
      const after = move.map((from) => puzzle[from]!);
      const key = keyOf(after);
      if (!numbers.has(key)) numbers.set(key, puzzles.push(after) - 1);
      next.push(numbers.get(key)!);
    }
  return {
    size: puzzles.length,
    next: Uint16Array.from(next),
    of: (puzzle: Puzzle) => numbers.get(keyOf(puzzle))!,
  };
}

/**
 * Searches breadth-first through all pairs of the two looks, which have to tell every state apart. `moves` has the
 * place that each place gets its sticker from.
 */
export function searchStates(
  moves: readonly Puzzle[],
  ...looks: readonly [Look, Look]
) {
  const solved = moves[0]!.map((_, i) => i);
  const a = enumerate(solved, moves, looks[0]);
  const b = enumerate(solved, moves, looks[1]);
  // 255 for a pair that no moves lead to.
  const distances = new Uint8Array(a.size * b.size).fill(255);
  const queue = new Uint32Array(distances.length);
  distances[0] = 0;
  let end = 1;
  for (let i = 0; i < end; i++) {
    const state = queue[i]!;
    const inA = Math.floor(state / b.size) * moves.length;
    const inB = (state % b.size) * moves.length;
    for (let m = 0; m < moves.length; m++) {
      const after = a.next[inA + m]! * b.size + b.next[inB + m]!;
      if (distances[after] !== 255) continue;
      distances[after] = distances[state]! + 1;
      queue[end++] = after;
    }
  }
  return {
    /** How many moves each state needs, by its number. */
    distances,
    /** The number of a puzzle's state. */
    stateOf: (puzzle: Puzzle) => a.of(puzzle) * b.size + b.of(puzzle),
    /** The number of the first and of the second look in a state. */
    looksOf: (state: number) =>
      [Math.floor(state / b.size), state % b.size] as const,
  };
}
