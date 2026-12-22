/** Finds the states that at most 10 moves can solve, which Regulation 4b3 doesn't allow. */
import {
  piecesOf,
  slash,
  SOLVED,
  turn,
  turnsBeforeSlash,
  type State,
} from "./puzzle";
import type { Shapes } from "./shapes";

/** The same for two states if and only if turning the layers takes one to the other. */
function keyOf({ slots, flipped }: State): string {
  const layers = [slots.slice(0, 12), slots.slice(12)].map((layer) => {
    const pieces = piecesOf(layer);
    const first = pieces.indexOf(Math.min(...pieces));
    return [...pieces.slice(first), ...pieces.slice(0, first)].join();
  });
  return `${layers.join("/")}/${flipped}`;
}

const slashState = ({ slots, flipped }: State): State => ({
  slots: slash(slots),
  flipped: flipped === 0 ? 1 : 0,
});

/** The keys of all states that at most `left` times `/` take to `state`, with any turns before, between and after. */
function around(state: State, left: number, keys: Set<string>): Set<string> {
  keys.add(keyOf(state));
  if (left > 0)
    for (const by of turnsBeforeSlash(state.slots))
      around(
        slashState({ ...state, slots: turn(state.slots, by) }),
        left - 1,
        keys,
      );
  return keys;
}

/**
 * Returns a function that says whether at most 10 moves can solve a state. It leaves nothing out and adds nothing,
 * because turns and `/` alternate:
 *
 * - up to 4 times `/` are at most 9 moves, whatever the turns are;
 * - 5 times `/` are 10 moves if there is no turn before the first or none after the last, and otherwise 11;
 * - 6 times `/` are at least 11 moves.
 *
 * So the state, or what `/` makes of it, has to be 4 times `/` from solved, or the state has to be that far from what
 * `/` makes of the solved puzzle. Two of the four are taken from each side, to meet in the middle.
 */
export function easyStates({
  nodeOf,
  moves,
  distance,
}: Shapes): (state: State) => boolean {
  const solved: State = { slots: SOLVED, flipped: 0 };
  const nearSolved = around(solved, 2, new Set());
  const nearEither = around(slashState(solved), 2, new Set(nearSolved));

  /** Whether at most `left` times `/` lead to one of `keys`. */
  function reaches(
    state: State,
    node: number,
    left: number,
    keys: ReadonlySet<string>,
  ): boolean {
    // The keys are up to 3 times `/` from solved. This only saves time: most shapes are too far from square.
    if (distance[node]! > left + 3) return false;
    if (keys.has(keyOf(state))) return true;
    if (left === 0) return false;
    return moves[node >> 1]!.some(({ turn: by, next, odd }) =>
      reaches(
        slashState({ ...state, slots: turn(state.slots, by) }),
        next * 2 + ((node & 1) ^ odd),
        left - 1,
        keys,
      ),
    );
  }

  return (state) => {
    const from = (start: State, keys: ReadonlySet<string>) =>
      reaches(start, nodeOf(start.slots), 2, keys);
    return from(state, nearEither) || from(slashState(state), nearSolved);
  };
}
