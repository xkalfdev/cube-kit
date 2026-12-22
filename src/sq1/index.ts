/** Square-1. Everything exported here is public. */
import { redraw, scrambler } from "../options";
import { randomInt, type Rng } from "../random";
import { canSlash, type Slots, type State } from "./puzzle";
import { isTooEasy, solve, type Solution } from "./solver";

/**
 * Any state in which `/` is possible, all equally likely, or nothing if the draw has to be repeated.
 *
 * A state is which piece is where, including how far each layer is turned, and the shape of the middle layer; its
 * left half stays in place. The pieces are put in random order and laid out one after the other, first around the
 * top and then around the bottom. If `/` is possible, only that order gives that state. So all states are equally
 * likely, and a shape comes up in proportion to its states without having to count them. All of them can be reached:
 * 3678 shapes, counting each angle, times 8! for the corners, 8! for the edges and 2 for the middle layer.
 */
function drawState(rng: Rng): State | undefined {
  const pieces = [...Array(16).keys()];
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
  }
  const slots: Slots = pieces.flatMap((piece) =>
    piece < 8 ? [piece, piece] : [piece],
  );
  // The pieces of a layer have to fill it exactly.
  if (slots[11] === slots[12] || !canSlash(slots)) return undefined;
  return { slots, flipped: randomInt(rng, 2) === 0 ? 0 : 1 };
}

/** The moves that undo a solution, which are the same turns the other way in reverse order. */
function undo(solution: Solution): string {
  const back = (n: number) => (n > 6 ? 12 - n : n === 6 ? 6 : 0 - n);
  return solution
    .toReversed()
    .map(([x, y]) => (x === 0 && y === 0 ? "" : `(${back(x)},${back(y)})`))
    .join(" / ")
    .trim();
}

/**
 * Square-1: any state in which `/` is possible and that needs at least 11 moves, all equally likely, in the notation
 * of WCA Regulation 12c. `(X,Y)` counts as one move and `/` as another.
 */
export const scrambleSq1 = scrambler((rng) =>
  undo(
    solve(
      redraw((draw) => {
        const state = drawState(draw);
        return state && !isTooEasy(state) ? state : undefined;
      }, rng),
    ),
  ),
);
