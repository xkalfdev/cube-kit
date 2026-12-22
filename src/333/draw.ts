/** Draws cubes until one is worth scrambling to. */
import { equalCubes, SOLVED, type Cube } from "./cube";
import { redraw } from "../options";
import type { Rng } from "../random";
import { MOVE_CUBES } from "./turns";

/** A cube seen from its centres, with the turn of the whole cube that shows it as it should be held. */
export interface HeldCube extends Cube {
  /** The face turn that turns the same way, such as `L2`, so it can be renamed like any other move. */
  readonly rotateLike?: string;
}

/** Draws a cube, or nothing if the draw has to be repeated. */
export type Draw<T extends Cube = HeldCube> = (rng: Rng) => T | undefined;

/**
 * Whether the cube is solved or one face turn away, which is too easy to be a scramble. This has to look at
 * the cube because the solver takes the first sequence it finds: for a U2 it can return ten moves.
 */
const isTrivial = (cube: Cube): boolean =>
  [SOLVED, ...MOVE_CUBES].some((easy) => equalCubes(easy, cube));

/** A cube from `draw`, drawing again while it is missing or trivial. */
export const drawCube = <T extends Cube>(draw: Draw<T>, rng: Rng): T =>
  redraw((r) => {
    const cube = draw(r);
    return cube && !isTrivial(cube) ? cube : undefined;
  }, rng);
