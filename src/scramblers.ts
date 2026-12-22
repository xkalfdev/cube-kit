import { randomCube, type Cube } from "./cube";
import {
  scramble2gen,
  scramble2genl,
  scrambleHalf,
  scrambleRoux,
} from "./move-groups";
import { cryptoRng, type Rng } from "./random";
import { generate } from "./solver";

/** Options every scramble type accepts. */
export interface ScrambleOptions {
  /** Random source returning a number in [0, 1). Defaults to `crypto.getRandomValues`. */
  rng?: Rng;
}

/** Scrambles to a cube from `draw`, drawing again when it is solved or takes fewer than two moves. */
function randomStateScramble(
  draw: (rng: Rng) => Cube,
  { rng = cryptoRng }: ScrambleOptions,
): string {
  while (true) {
    // A solved cube comes back as no moves at all, so this also redraws those.
    const moves = generate(draw(rng));
    if (moves.length >= 2) return moves.join(" ");
  }
}

/** `333`: a uniformly random legal cube. */
export const scramble333 = (options: ScrambleOptions = {}): string =>
  randomStateScramble(randomCube, options);

/** Every scramble type, keyed by name. */
export const scramblers = {
  "333": { scramble: scramble333 },
  "2gen": { scramble: scramble2gen },
  "2genl": { scramble: scramble2genl },
  half: { scramble: scrambleHalf },
  roux: { scramble: scrambleRoux },
} as const;

export type ScrambleType = keyof typeof scramblers;

/** The options accepted by one scramble type. */
export type OptionsFor<T extends ScrambleType> = NonNullable<
  Parameters<(typeof scramblers)[T]["scramble"]>[0]
>;

/**
 * Returns a scramble in WCA notation. Applying it to a solved cube gives the practice state.
 *
 * @throws if `type` is unknown or an option is invalid.
 */
export function scramble<T extends ScrambleType>(
  type: T,
  options?: OptionsFor<T>,
): string {
  if (!Object.hasOwn(scramblers, type)) {
    throw new Error(
      `Unknown scramble type "${type}". Known types: ${Object.keys(scramblers).join(", ")}`,
    );
  }
  return scramblers[type].scramble(options);
}
