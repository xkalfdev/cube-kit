/** Practice states whose centres are turned relative to the solved pieces. */
import { multiplyCubes, type Cube } from "./cube";
import { randomInt, type Rng } from "./random";
import {
  faceOf,
  FACES,
  inverseMove,
  MOVE_CUBES,
  MOVE_NAMES,
  moveOf,
} from "./turns";

/** Draws a cube, or nothing if the draw has to be repeated. */
export type Draw<T extends Cube = HeldCube> = (rng: Rng) => T | undefined;

/** A cube seen from its centres, with the turn of the whole cube that shows it as it should be held. */
export interface HeldCube extends Cube {
  /** The face turn that turns the same way, such as `L2`, so it can be renamed like any other move. */
  readonly rotateLike?: string;
}

/** The faces on either side of each slice. The slice turns in the direction of the second. */
const SLICES = { M: ["R", "L"], E: ["U", "D"] } as const;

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
    const [opposite, like] = SLICES[slice].map((face) =>
      moveOf(FACES.indexOf(face), quarterTurns),
    ) as [number, number];
    return {
      ...[cube, MOVE_CUBES[opposite]!, MOVE_CUBES[inverseMove(like)]!].reduce(
        multiplyCubes,
      ),
      rotateLike: MOVE_NAMES[like],
    };
  };

/** The rotation of the whole cube that turns like the given face turn: `R` gives `x` and `L` gives `x'`. */
function rotationLike(move: string): string {
  const number = MOVE_NAMES.indexOf(move);
  const face = faceOf(number);
  // Seen from the other side, clockwise is anticlockwise.
  const like = face < 3 ? number : inverseMove(number);
  return "yxz".charAt(face % 3) + MOVE_NAMES[like]!.slice(1);
}

/** What a scramble has to end with so that the cube is held right: one rotation or none. `rename` is applied first. */
export const rotationAfter = (
  { rotateLike }: HeldCube,
  rename = (move: string) => move,
): string[] =>
  rotateLike === undefined ? [] : [rotationLike(rename(rotateLike))];
