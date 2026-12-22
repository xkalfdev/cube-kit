/** Scrambles for cubes too large to solve for a random state: random moves, as many as the WCA uses. */
import { scrambler } from "./options";
import { axisOf, randomMoves } from "./random-moves";

/**
 * Nothing checks that the cube ends up at least two moves from solved, although random moves can't guarantee it.
 * That would take a model of the cube, for something that won't happen: a 5x5x5 has over 10^74 states, the larger
 * ones far more, and only a few dozen of them are less than two moves from solved.
 */
const bigCube = (layers: number, length: number) =>
  scrambler((rng) => {
    const axes = ["RL", "UD", "FB"].map(([near, far]) =>
      axisOf(near!, far!, layers),
    );
    return randomMoves(axes, length, rng).join(" ");
  });

/** `555`: 60 random moves for the 5x5x5, of one or two layers. */
export const scramble555 = bigCube(5, 60);

/** `666`: 80 random moves for the 6x6x6, of up to three layers. Only R, U and F turn three, as in `3Rw`. */
export const scramble666 = bigCube(6, 80);

/** `777`: 100 random moves for the 7x7x7, of up to three layers. */
export const scramble777 = bigCube(7, 100);
