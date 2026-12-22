/** Checking options, and what every scrambler shares: drawing again when a draw is no use. */
import { cryptoRng, type Rng } from "./random";

/** Options every scramble type accepts. */
export interface ScrambleOptions {
  /** Random source returning a number in [0, 1). Defaults to `crypto.getRandomValues`. */
  rng?: Rng;
}

/**
 * Throws unless `value` is an object with nothing given under any key that isn't in `known`. `kind` is what the
 * keys are called in the message.
 */
export function checkKeys(
  value: object,
  known: readonly string[],
  kind: "option" | "colour" = "option",
): void {
  // Callers without type checking can pass anything.
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(
      `${kind === "option" ? "Options" : "Colours"} must be an object. Supported here: ${known.join(", ")}`,
    );
  const unknown = Object.entries(value).find(
    ([key, given]) => given !== undefined && !known.includes(key),
  );
  if (unknown)
    throw new Error(
      `Unsupported ${kind} "${unknown[0]}". Supported here: ${known.join(", ")}`,
    );
}

/** The scrambler of a type that takes no options but `rng`. */
export const scrambler =
  (make: (rng: Rng) => string) =>
  (options: ScrambleOptions = {}): string => {
    checkKeys(options, ["rng"]);
    return make(options.rng ?? cryptoRng);
  };

/** As `scrambler`, for one that first has to build tables. It does so on its first call, and gives single moves. */
export function lazyScrambler(build: () => (rng: Rng) => string[]) {
  let make: ReturnType<typeof build> | undefined;
  return scrambler((rng) => (make ??= build())(rng).join(" "));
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
    `Drew ${MAX_DRAWS} unusable states in a row; is rng returning random numbers?`,
  );
}
