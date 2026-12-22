/**
 * Scrambles for cubes and cuboids too large to solve for a random state: random moves, as many as the WCA uses up to
 * the 7x7x7.
 */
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

/** `888`: 120 random moves for the 8x8x8, of up to four layers. Only R, U and F turn four. */
export const scramble888 = bigCube(8, 120);

/** `999`: 120 random moves for the 9x9x9, of up to four layers. */
export const scramble999 = bigCube(9, 120);

/** `101010`: 120 random moves for the 10x10x10, of up to five layers. Only R, U and F turn five. */
export const scramble101010 = bigCube(10, 120);

/** `111111`: 120 random moves for the 11x11x11, of up to five layers. */
export const scramble111111 = bigCube(11, 120);

/**
 * A cuboid 3 wide, 3 deep and `height` high. Only the layers about the vertical axis are square, so the others make
 * half turns. As for big cubes, nothing checks that it takes two moves to solve: even the smallest, the 2x3x3, has 1.6
 * billion states, of which only a few dozen are closer.
 */
const cuboid = (height: number, length: number) =>
  scrambler((rng) =>
    randomMoves(
      [
        axisOf("U", "D", height),
        axisOf("R", "L", 3, true),
        axisOf("F", "B", 3, true),
      ],
      length,
      rng,
    ).join(" "),
  );

/** `233`: 25 random moves for the 2x3x3, held flat. */
export const scramble233 = cuboid(2, 25);

/** `334`: 40 random moves for the 3x3x4, held upright. */
export const scramble334 = cuboid(4, 40);

/** `335`: 40 random moves for the 3x3x5, held upright. */
export const scramble335 = cuboid(5, 40);

/** `336`: 40 random moves for the 3x3x6, held upright. */
export const scramble336 = cuboid(6, 40);

/** `337`: 40 random moves for the 3x3x7, held upright. */
export const scramble337 = cuboid(7, 40);
