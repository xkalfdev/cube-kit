import { describe, expect, test } from "bun:test";
import {
  scramble,
  scramble2gen,
  scramble2genl,
  scrambleHalf,
  scrambleRoux,
  scramblers,
} from "../src/index";
import { apply, colourAt, fingerprint, pieces, SOLVED } from "./simulator";

/** mulberry32: a tiny seeded generator, so failures can be reproduced. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Chi-squared test that `values` spread evenly over exactly `cells` different values. */
function expectUniform(values: unknown[], cells: number): void {
  const counts = new Map<string, number>();
  for (const value of values)
    counts.set(String(value), (counts.get(String(value)) ?? 0) + 1);
  expect(counts.size).toBe(cells);
  const expected = values.length / cells;
  const statistic = [...counts.values()].reduce(
    (sum, count) => sum + (count - expected) ** 2 / expected,
    0,
  );
  // Five standard deviations above the mean is loose, and the seeds are fixed anyway.
  const freedom = cells - 1;
  expect(statistic).toBeLessThan(freedom + 5 * Math.sqrt(2 * freedom));
}

const cornerPermutation = (cube: typeof SOLVED) =>
  pieces(cube, "corner")
    .map(({ piece }) => piece)
    .join();

/** The colour of the centre on the U face, which tells how far the M slice is offset. */
const topCentre = (cube: typeof SOLVED) => colourAt(cube, [0, 1, 0], "U");

/** Checks that each piece that moves at all is equally often in each place and orientation it can have. */
function expectUniformPieces(
  cubes: (typeof SOLVED)[],
  kind: "corner" | "edge",
  places: number,
  orientations: number,
): void {
  const placed = cubes.map((cube) => pieces(cube, kind));
  const moving = pieces(SOLVED, kind)
    .map(({ piece }) => piece)
    .filter((i) => placed.some((all) => all[i]!.piece !== i));
  for (const i of moving) {
    expectUniform(
      placed.map((all) => `${all[i]!.piece} ${all[i]!.orientation}`),
      places * orientations,
    );
  }
}

describe.each([
  // The limits are the diameters of the groups.
  { type: "2gen", turn: /^[UR][2']?$/, limit: 20 },
  { type: "2genl", turn: /^[UL][2']?$/, limit: 20 },
  { type: "half", turn: /^[URFDLB]2$/, limit: 15 },
  { type: "roux", turn: /^[MU][2']?$/, limit: 20 },
] as const)("scramble('$type')", ({ type, turn, limit }) => {
  test("uses only the group's own moves and leaves an unsolved cube", () => {
    const rng = seeded(1);
    for (let i = 0; i < 300; i++) {
      const moves = scramble(type, { rng }).split(" ");
      for (const move of moves) expect(move).toMatch(turn);
      expect(moves.length).toBeWithin(2, limit + 1);
      moves.forEach((move, m) =>
        expect(move[0]).not.toBe(moves[m - 1]?.[0] ?? ""),
      );
      expect(fingerprint(apply(moves.join(" ")))).not.toBe(fingerprint(SOLVED));
    }
  });

  test("draws again for a solved cube or one a single turn away", () => {
    // Too rare to meet by chance. Zeros pick the identity, and one other value usually a cube near it.
    for (let position = 0; position < 20; position++) {
      for (let value = 0; value < 1; value += 0.1) {
        const draws = new Array<number>(20).fill(0).with(position, value);
        const rest = seeded(7);
        const moves = scramble(type, { rng: () => draws.shift() ?? rest() });
        expect(moves.split(" ").length).toBeGreaterThanOrEqual(2);
      }
    }
  }, 60_000);

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const first = scramble(type, { rng: seeded(3) });
    expect(scramble(type, { rng: seeded(3) })).toBe(first);
    expect(scramble(type, { rng: seeded(4) })).not.toBe(first);
  });
});

describe("small move groups are sampled uniformly", () => {
  const sample = (type: "2gen" | "2genl" | "half" | "roux", seed: number) => {
    const rng = seeded(seed);
    return Array.from({ length: 2000 }, () => apply(scramble(type, { rng })));
  };

  test.each(["2gen", "2genl"] as const)(
    "%s",
    (type) => {
      const cubes = sample(type, 10);
      // Two-generator turning famously reaches only 120 of the 720 arrangements of its six corners.
      expectUniform(cubes.map(cornerPermutation), 120);
      expectUniformPieces(cubes, "corner", 6, 3);
      expectUniformPieces(cubes, "edge", 7, 1);
    },
    60_000,
  );

  test("half", () => {
    const cubes = sample("half", 11);
    expectUniform(cubes.map(cornerPermutation), 96);
    expectUniformPieces(cubes, "corner", 4, 1);
    expectUniformPieces(cubes, "edge", 4, 1);
  }, 60_000);

  test("roux", () => {
    const cubes = sample("roux", 12);
    // Four turns of the U corners times four offsets of the M slice.
    expectUniform(
      cubes.map((cube) => cornerPermutation(cube) + topCentre(cube)),
      16,
    );
    expectUniformPieces(cubes, "edge", 6, 2);
  }, 60_000);
});

test("each type's tables are built on its first call only, without the main solver's", () => {
  // A fresh process, because this one has already scrambled. It counts typed array elements being created.
  const script = `
    let created = 0;
    for (const name of ["Uint8Array", "Uint16Array", "Uint32Array", "Int8Array", "Int16Array", "Int32Array"]) {
      globalThis[name] = new Proxy(globalThis[name], {
        construct(target, args) {
          const array = new target(...args);
          created += array.length;
          return array;
        },
      });
    }
    const { scramble } = await import(${JSON.stringify(import.meta.resolve("../src/index"))});
    const counts = [created];
    for (const type of ["roux", "roux", "half"]) {
      const before = created;
      scramble(type, { rng: Math.random });
      counts.push(created - before);
    }
    console.log(JSON.stringify(counts));
  `;
  const { stdout, stderr } = Bun.spawnSync([process.execPath, "-e", script]);
  expect(stderr.toString()).toBe("");
  const [onImport, roux, rouxAgain, half] = JSON.parse(stdout.toString());
  expect(onImport).toBe(0);
  expect(roux).toBeWithin(1, 1_000_000);
  expect(rouxAgain).toBe(0);
  expect(half).toBeWithin(1, 1_000_000);
});

test.each([
  ["2gen", scramble2gen],
  ["2genl", scramble2genl],
  ["half", scrambleHalf],
  ["roux", scrambleRoux],
] as const)(
  "the named function and the record produce what scramble('%s') does",
  (type, named) => {
    const expected = scramble(type, { rng: seeded(6) });
    expect(named({ rng: seeded(6) })).toBe(expected);
    expect(scramblers[type].scramble({ rng: seeded(6) })).toBe(expected);
  },
);
