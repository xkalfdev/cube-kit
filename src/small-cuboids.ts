/** The cuboids that are small enough to search. Everything exported here is public. */
import { fixedLengthScrambler } from "./fixed-length";
import { turnOf, type Vector } from "./vectors";

/** The middles of the layers across. */
const THREE = [-1, 0, 1];
const TWO = [-1, 1];

const grid = (xs: number[], ys: number[], zs: number[]) =>
  xs.flatMap((x) => ys.flatMap((y) => zs.map((z): Vector => [x, y, z])));

/** The top and the bottom of each piece of the 1x3x3, as only the middle ones of a side can be flipped in place. */
const FLAT = grid(THREE, TWO, THREE).filter(([x, , z]) => x !== 0 || z !== 0);

/** `133`: a random state of the 1x3x3 that needs at least 2 moves, as 8 or 9 half turns of its sides. */
export const scramble133 = fixedLengthScrambler({
  turns: () => ({
    R2: turnOf(FLAT, [1, 0, 0], 1 / 2, 0),
    L2: turnOf(FLAT, [-1, 0, 0], 1 / 2, 0),
    F2: turnOf(FLAT, [0, 0, 1], 1 / 2, 0),
    B2: turnOf(FLAT, [0, 0, -1], 1 / 2, 0),
  }),
  views: [FLAT.map((_, i) => i)],
  // Every state can be solved in 8 moves. Each move swaps two corners, so half of the states need an odd number.
  length: 8,
  minimum: 2,
});

/** The pieces of the 2x2x3. Its half turns don't let them turn in place. The one that never moves holds the rest. */
const TALL = grid(TWO, THREE, TWO);

const onLayers = (...heights: number[]) =>
  TALL.flatMap(([, y], i) => (heights.includes(y) ? [i] : []));

/** `223`: a random state of the 2x2x3 that needs at least 2 moves, always as 14 moves of U, D, R2 and F2. */
export const scramble223 = fixedLengthScrambler({
  turns: () => ({
    U: turnOf(TALL, [0, 1, 0], 1 / 4, 0),
    D: turnOf(TALL, [0, -1, 0], 1 / 4, 0),
    R2: turnOf(TALL, [1, 0, 0], 1 / 2, 0),
    F2: turnOf(TALL, [0, 0, 1], 1 / 2, 0),
  }),
  views: [onLayers(-1, 1), onLayers(0, 1)],
  // Every state can be solved in 14 moves, and also has a scramble of exactly 14.
  length: 14,
  minimum: 2,
});
