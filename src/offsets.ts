/** Practice states whose centres are turned relative to the solved pieces. */
import { multiplyCubes, type Cube } from "./cube";

import { randomInt, type Rng } from "./random";
import { FACES } from "./solver";
import { getTables } from "./tables";

/** Draws a cube, or nothing if the draw has to be repeated. */
export type Draw<T extends Cube = HeldCube> = (rng: Rng) => T | undefined;

/** A cube seen from its centres, with the turn of the whole cube that shows it as it should be held. */
export interface HeldCube extends Cube {
  /** The face turn that turns the same way, such as `L2`, so it can be renamed like any other move. */
  readonly rotateLike?: string;
}

/** The faces on either side of each slice. The slice turns in the direction of the second. */
const SLICES = { M: ["R", "L"], E: ["U", "D"] } as const;

const SUFFIXES = ["", "2", "'"];

/**
 * Follows a draw by 0-3 random quarter turns of a slice, centres included. Face turns can't move the centres,
 * so M becomes R L' and then the whole cube turned like L, and E becomes U D' and the cube turned like D.
 */
export const withOffset =
  (draw: Draw<Cube>, slice: keyof typeof SLICES): Draw =>
  (rng) => {
    const cube = draw(rng);
    const quarterTurns = randomInt(rng, 4);
    if (!cube || quarterTurns === 0) return cube;
    const { moveCubes } = getTables();
    const [opposite, face] = SLICES[slice];
    const forward = moveCubes[FACES.indexOf(opposite) * 3 + quarterTurns - 1]!;
    const backward = moveCubes[FACES.indexOf(face) * 3 + 3 - quarterTurns]!;
    return {
      ...multiplyCubes(multiplyCubes(cube, forward), backward),
      rotateLike: face + SUFFIXES[quarterTurns - 1],
    };
  };

/** The rotation of the whole cube that turns like the given face turn: `R` gives `x` and `L` gives `x'`. */
export function rotationLike(move: string): string {
  const face = FACES.indexOf(move.charAt(0));
  const suffix = move.slice(1);
  const reversed = suffix === "" ? "'" : suffix === "'" ? "" : suffix;
  return "yxz".charAt(face % 3) + (face < 3 ? suffix : reversed);
}
