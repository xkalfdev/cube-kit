import type { ScrambleType } from "../src/index";
import { times } from "./helpers";

/** Always as many, so that a seed gives the same scrambles on every computer. */
const WORKERS = 6;

/** Scrambles from several workers at once, for the types that take long. `count` has to be a multiple of 6. */
export async function manyScrambles(
  type: ScrambleType,
  count: number,
  seed: number,
): Promise<string[]> {
  if (count % WORKERS !== 0)
    throw new Error(`${count} isn't a multiple of ${WORKERS}`);
  const shares = times(WORKERS, () => 0).map(async (_, i) => {
    const worker = new Worker(new URL("./scramble-worker.ts", import.meta.url));
    try {
      return await new Promise<string[]>((resolve, reject) => {
        worker.onmessage = ({ data }) => resolve(data);
        worker.onerror = ({ message }) => reject(new Error(message));
        // Far apart, as the generator with the next seed is not the same but close.
        worker.postMessage({
          ...{ type, count: count / WORKERS },
          seed: seed * 1000 + i,
        });
      });
    } finally {
      worker.terminate();
    }
  });
  return (await Promise.all(shares)).flat();
}
