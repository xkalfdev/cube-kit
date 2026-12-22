/** Megaminx scrambles in the style of the official ones: random moves, not a random state. */
import { scrambler } from "./options";
import { randomInt, type Rng } from "./random";

const ROWS = 7;
const PAIRS_PER_ROW = 5;

/** `R` and `D` in turn, then a turn of U. That one isn't random: officially it goes the way of the last `D`. */
function row(rng: Rng): string {
  const moves: string[] = [];
  let clockwise = true;
  for (let i = 0; i < PAIRS_PER_ROW; i++)
    for (const slices of ["R", "D"]) {
      clockwise = randomInt(rng, 2) === 0;
      moves.push(slices + (clockwise ? "++" : "--"));
    }
  return [...moves, clockwise ? "U" : "U'"].join(" ");
}

/**
 * Megaminx: 7 rows of 10 random `R++`, `R--`, `D++` and `D--` moves and a `U` or `U'`, all on one line.
 *
 * A state less than 2 moves from solved isn't ruled out, only far too unlikely among 2^70 scrambles to matter.
 */
export const scrambleMinx = scrambler((rng) =>
  Array.from({ length: ROWS }, () => row(rng)).join(" "),
);
