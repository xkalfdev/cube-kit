/** Scrambles that always have the same number of moves, for puzzles small enough to search. */
import { compose, groupSampler, type Perm } from "./groups";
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
  /** Other states to leave out, given what each move does. */
  isTooEasy?: (state: Perm, moves: readonly Perm[]) => boolean;
  /**
   * Turns of the whole puzzle, if nobody can tell how it is held. It is then enough that a state has a scramble of
   * the right length when held in one of these ways.
   */
  rotations?: () => readonly Perm[];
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
  isTooEasy = () => false,
  rotations = () => [],
}: Puzzle) =>
  lazyScrambler(() => {
    const moves = powersOf(turns());
    const perms = moves.map(({ perm }) => perm);
    const sample = groupSampler(perms);
    const { ofLength, isCloserThan } = wordSearch(moves, views);
    const ways = rotations();
    function scrambleOf(state: Perm, rng: Rng): string[] {
      for (const exactly of [length, length + 1])
        for (const held of [state, ...ways.map((way) => compose(state, way))]) {
          const found = ofLength(held, exactly, rng);
          if (found) return found;
        }
      throw new Error("A state has no scramble of the fixed length");
    }
    return (rng) => {
      const { state, end } = redraw((r) => {
        const state = sample(r);
        const end = ending(r);
        return isTooEasy(state, perms) ||
          isCloserThan(state, minimum - end.length)
          ? undefined
          : { state, end };
      }, rng);
      return [...scrambleOf(state, rng), ...end];
    };
  });
