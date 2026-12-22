/** What every scrambler shares: checking its options and drawing again when a draw is no use. */
import { equalCubes, SOLVED, type Cube } from "./cube";
import type { Draw } from "./offsets";
import type { Rng } from "./random";
import { getTables } from "./tables";

/** Options every scramble type accepts. */
export interface ScrambleOptions {
  /** Random source returning a number in [0, 1). Defaults to `crypto.getRandomValues`. */
  rng?: Rng;
}

/** Throws unless `value` is an object with nothing given under any key that isn't in `known`. */
export function checkKeys(value: object, known: readonly string[]): void {
  // Callers without type checking can pass anything.
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(
      `Options must be an object. Supported here: ${known.join(", ")}`,
    );
  const unknown = Object.entries(value).find(
    ([key, given]) => given !== undefined && !known.includes(key),
  );
  if (unknown)
    throw new Error(
      `Unsupported option "${unknown[0]}". Supported here: ${known.join(", ")}`,
    );
}

/** More than any working random source needs: the most restrictive types are trivial half of the time. */
const MAX_DRAWS = 1000;

/** What `draw` gives, drawing again while that is nothing. */
export function redraw<T>(draw: (rng: Rng) => T | undefined, rng: Rng): T {
  for (let i = 0; i < MAX_DRAWS; i++) {
    const drawn = draw(rng);
    if (drawn !== undefined) return drawn;
  }
  throw new Error(
    `Drew ${MAX_DRAWS} unusable cubes in a row; is rng returning random numbers?`,
  );
}

/**
 * Whether the cube is solved or one face turn away, which is too easy to be a scramble. This has to look at
 * the cube because the solver takes the first sequence it finds: for a U2 it can return ten moves.
 */
const isTrivial = (cube: Cube): boolean =>
  [SOLVED, ...getTables().moveCubes].some((easy) => equalCubes(easy, cube));

/** A cube from `draw`, drawing again while it is missing or trivial. */
export const drawCube = <T extends Cube>(draw: Draw<T>, rng: Rng): T =>
  redraw((r) => {
    const cube = draw(r);
    return cube && !isTrivial(cube) ? cube : undefined;
  }, rng);
