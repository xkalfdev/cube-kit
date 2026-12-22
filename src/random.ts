/** A random source: returns a number in [0, 1), like `Math.random`. */
export type Rng = () => number;

/** The default source: 53 random bits from the platform's cryptographic generator. */
export const cryptoRng: Rng = () => {
  const [high = 0, low = 0] = crypto.getRandomValues(new Uint32Array(2));
  return ((high >>> 5) * 2 ** 26 + (low >>> 6)) / 2 ** 53;
};

/**
 * A uniform integer in [0, n). Scaling a 53-bit fraction has no meaningful bias for the tiny `n` used here,
 * unlike taking a remainder.
 */
export function randomInt(rng: Rng, n: number): number {
  const value = rng();
  if (!(value >= 0 && value < 1))
    throw new RangeError(`rng must return a number in [0, 1), got ${value}`);
  return Math.floor(value * n);
}
