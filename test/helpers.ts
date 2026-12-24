/** What the tests of every puzzle share. */
import { expect } from "bun:test";

/** mulberry32: a tiny seeded generator, so failures can be reproduced. */
export function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Returns `draws` in turn, then carries on with `rest`. */
export function scripted(draws: number[], rest: () => number): () => number {
  const queue = [...draws];
  return () => queue.shift() ?? rest();
}

/** The moves that undo `moves`. */
export const inverse = (moves: string): string =>
  moves
    .split(" ")
    .filter(Boolean)
    .reverse()
    .map((move) =>
      move.endsWith("2")
        ? move
        : move.endsWith("'")
          ? move.slice(0, -1)
          : `${move}'`,
    )
    .join(" ");

export const permutations = (items: number[]): number[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((first) =>
        permutations(items.filter((i) => i !== first)).map((rest) => [
          first,
          ...rest,
        ]),
      );
export const isOdd = (perm: number[]): boolean =>
  perm.flatMap((a, i) => perm.slice(i).filter((b) => b < a)).length % 2 === 1;

export const times = <T>(n: number, make: () => T): T[] =>
  Array.from({ length: n }, make);

export const tally = (seen: Map<string, number>, key: string | number) =>
  seen.set(String(key), (seen.get(String(key)) ?? 0) + 1);

export function count<T>(items: Iterable<T>): Map<T, number> {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

/** Checks that something with probability `p` happened about as often as that, within 4.5 standard deviations. */
export function expectFrequency(seen: number, samples: number, p: number) {
  const tolerance = 4.5 * Math.sqrt(samples * p * (1 - p));
  expect(Math.abs(seen - samples * p)).toBeLessThanOrEqual(tolerance);
}

/** Checks that every one of `outcomes` equally likely results turned up about equally often. */
export function expectUniform(
  seen: ReadonlyMap<unknown, number>,
  outcomes: number,
) {
  const samples = [...seen.values()].reduce((sum, n) => sum + n, 0);
  expect(seen.size).toBe(outcomes);
  for (const n of seen.values()) expectFrequency(n, samples, 1 / outcomes);
}

/**
 * Runs the body of an async function in a fresh process, where no tables exist yet, and returns its result. It
 * can use the package as `cubeKit`, and `bytes()` for the size of all typed arrays created so far.
 */
export function inFreshProcess(body: string): unknown {
  const script = `
    let total = 0;
    for (const name of ["Uint8Array", "Uint16Array", "Uint32Array", "Int8Array", "Int16Array", "Int32Array"]) {
      const count = (array) => ((total += array.byteLength), array);
      globalThis[name] = new Proxy(globalThis[name], {
        construct: (target, args) => count(new target(...args)),
        get: (target, key) => key === "from" ? (...args) => count(target.from(...args)) : target[key],
      });
    }
    const bytes = () => total;
    const cubeKit = await import(${JSON.stringify(import.meta.resolve("../src/index"))});
    console.log(JSON.stringify(await (async () => { ${body} })()));
  `;
  const { stdout, stderr, exitedDueToTimeout } = Bun.spawnSync(
    [process.execPath, "-e", script],
    // Nothing else can stop an endless loop.
    { timeout: 100_000 },
  );
  if (exitedDueToTimeout) throw new Error("The process never finished");
  expect(stderr.toString()).toBe("");
  return JSON.parse(stdout.toString());
}

/** The length and a hash of every typed array in `value`, by its path. */
export function hashes(value: object, path = ""): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    if (ArrayBuffer.isView(child)) {
      const array = child as Uint8Array;
      const hash = new Bun.CryptoHasher("sha256").update(array).digest("hex");
      found[path + key] = `${array.length} ${hash.slice(0, 16)}`;
    } else if (typeof child === "object") {
      Object.assign(found, hashes(child, `${path}${key}.`));
    }
  }
  return found;
}
