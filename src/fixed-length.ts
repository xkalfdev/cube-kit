/** Scrambles that always have the same number of moves, for puzzles small enough to search. */
import { groupSampler, type Perm } from "./groups";
import { lazyScrambler, redraw } from "./options";
import type { Rng } from "./random";
import { powersOf, wordSearch } from "./words";

/** What there is to know about a puzzle. The rest is the same for all of them. */
interface Puzzle {
  /** One turn of each kind, by the name of the move. */
  turns: () => Readonly<Record<string, Perm>>;
  /** The points to follow while searching. See `wordSearch`. */
  views: readonly (readonly number[])[];
  /**
   * Every state that is far enough from solved must have a scramble of exactly this many moves, or of one more if each
   * move changes a parity.
   */
  length: number;
  /** A state must need at least this many moves. */
  minimum: number;
  /** Random moves to put at the end, which no other move can do the work of. They count towards the minimum. */
  ending?: (rng: Rng) => string[];
}

/** The scrambler of a puzzle: all states that are far enough from solved are equally likely. */
export const fixedLengthScrambler = ({
  turns,
  views,
  length,
  minimum,
  ending = () => [],
}: Puzzle) =>
  lazyScrambler(() => {
    const moves = powersOf(turns());
    const sample = groupSampler(moves.map(({ perm }) => perm));
    const { ofLength, isCloserThan } = wordSearch(moves, views);
    return (rng) => {
      const { state, end } = redraw((r) => {
        const state = sample(r);
        const end = ending(r);
        return isCloserThan(state, minimum - end.length)
          ? undefined
          : { state, end };
      }, rng);
      const scramble =
        ofLength(state, length, rng) ?? ofLength(state, length + 1, rng)!;
      return [...scramble, ...end];
    };
  });
