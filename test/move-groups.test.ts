import { beforeAll, describe, expect, test } from "bun:test";
import {
  scramble,
  scramble2gen,
  scramble2genl,
  scramble333drud,
  scramble3genF,
  scramble3genL,
  scrambleHalf,
  scrambleRoux,
  scrambleRrU,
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

/** Checks that every place in `among` that changes at all holds each piece, each way up, equally often. */
function expectUniformPieces(
  cubes: (typeof SOLVED)[],
  kind: "corner" | "edge",
  places: number,
  orientations: number,
  among = pieces(SOLVED, kind).map(({ piece }) => piece),
): void {
  const placed = cubes.map((cube) => pieces(cube, kind));
  const changing = among.filter((i) =>
    placed.some((all) => all[i]!.piece !== i),
  );
  expect(changing).not.toBeEmpty();
  for (const i of changing) {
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

/** The solved positions of all pieces, centres included, with a sticker out of place. */
const movedPieces = (cube: typeof SOLVED) =>
  new Set(
    cube
      .filter(
        ({ position, normal }, i) =>
          String([position, normal]) !==
          String([SOLVED[i]!.position, SOLVED[i]!.normal]),
      )
      .map(({ piece }) => piece),
  );

const ROTATION = / x[2']?$/;

describe.each([
  { type: "3gen_F", untouched: ["-1,-1,-1", "-1,-1,0", "-1,0,-1", "0,-1,-1"] },
  { type: "3gen_L", untouched: ["0,-1,1", "0,-1,-1"] },
  {
    type: "RrU",
    untouched: ["-1,-1,1", "-1,-1,-1", "-1,-1,0", "-1,0,1", "-1,0,-1"],
  },
  { type: "333drud", untouched: [] },
] as const)("scramble('$type')", ({ type, untouched }) => {
  let scrambles: string[];
  let cubes: (typeof SOLVED)[];
  beforeAll(() => {
    const rng = seeded(20);
    scrambles = Array.from({ length: 1500 }, () => scramble(type, { rng }));
    cubes = scrambles.map((moves) => apply(moves));
  }, 60_000);
  const oriented = (kind: "corner" | "edge") =>
    cubes.every((cube) => pieces(cube, kind).every((p) => p.orientation === 0));

  test("is 2-21 face turns, then a rotation exactly when the centres move", () => {
    scrambles.forEach((moves, i) => {
      const turns = moves.replace(ROTATION, "").split(" ");
      expect(turns.length).toBeWithin(2, 22);
      for (const turn of turns) expect(turn).toMatch(/^[URFDLB][2']?$/);
      expect(ROTATION.test(moves)).toBe(topCentre(cubes[i]!) !== "U");
      expect(movedPieces(cubes[i]!).size).toBeGreaterThan(0);
    });
  }, 60_000);

  test("leaves exactly the pieces its moves cannot reach solved", () => {
    const moved = new Set(cubes.flatMap((cube) => [...movedPieces(cube)]));
    const centres =
      type === "RrU"
        ? ["1,0,0", "-1,0,0"]
        : ["1,0,0", "-1,0,0", "0,1,0", "0,-1,0", "0,0,1", "0,0,-1"];
    expect(
      SOLVED.map(({ piece }) => piece)
        .filter((piece) => !moved.has(piece))
        .sort(),
    ).toEqual(
      SOLVED.map(({ piece }) => piece)
        .filter((piece) =>
          ([...untouched, ...centres] as string[]).includes(piece),
        )
        .sort(),
    );
  }, 60_000);

  // Together with the pieces left solved, these say which states are in the group and that all are as likely.
  switch (type) {
    case "3gen_F":
      test("every other piece is anywhere, turned any way", () => {
        expectUniformPieces(cubes, "corner", 7, 3);
        expectUniformPieces(cubes, "edge", 9, 2);
      }, 60_000);
      break;
    case "3gen_L":
      test("edges stay oriented, and every other piece is anywhere", () => {
        expect(oriented("edge")).toBe(true);
        expectUniformPieces(cubes, "corner", 8, 3);
        expectUniformPieces(cubes, "edge", 10, 1);
      }, 60_000);
      break;
    case "RrU":
      test("all four centre positions occur, equally often", () => {
        expectUniform(cubes.map(topCentre), 4);
      }, 60_000);
      test("corners are arranged as turning only R and U can", () => {
        // Rw moves corners just as R does.
        const [right, up] = ["R", "U"].map((move) =>
          pieces(apply(move), "corner").map(({ piece }) => piece),
        );
        const reachable = new Set([cornerPermutation(SOLVED)]);
        for (const arrangement of reachable) {
          const placed = arrangement.split(",");
          for (const turn of [right!, up!])
            reachable.add(turn.map((from) => placed[from]!).join());
        }
        expect(reachable.size).toBe(120);
        for (const cube of cubes)
          expect(reachable.has(cornerPermutation(cube))).toBe(true);
        expectUniform(cubes.map(cornerPermutation), 120);
        expectUniformPieces(cubes, "corner", 6, 3);
        expectUniformPieces(cubes, "edge", 9, 2);
      }, 60_000);
      break;
    case "333drud":
      test("everything stays oriented, and middle-layer edges in the middle layer", () => {
        expect(oriented("corner")).toBe(true);
        expect(oriented("edge")).toBe(true);
        for (const cube of cubes) {
          for (const { piece, position } of cube) {
            const startsInMiddle = piece.split(",")[1] === "0";
            expect(position[1] === 0).toBe(startsInMiddle);
          }
        }
        expectUniformPieces(cubes, "corner", 8, 1);
        // U and D together move every edge but the middle layer's.
        const [outer, middle] = [false, true].map((stays) =>
          pieces(apply("U D"), "edge")
            .map(({ piece }, i) => (stays === (piece === i) ? i : -1))
            .filter((i) => i >= 0),
        );
        expectUniformPieces(cubes, "edge", 8, 1, outer);
        expectUniformPieces(cubes, "edge", 4, 1, middle);
      }, 60_000);
      break;
  }
});

test.each([
  "2gen",
  "2genl",
  "half",
  "roux",
  "3gen_F",
  "3gen_L",
  "RrU",
  "333drud",
] as const)(
  "scramble('%s') draws again for a solved cube or one a single turn away",
  (type) => {
    // Too rare to meet by chance. Zeros pick the identity, and one other value usually a cube near it.
    for (let position = 0; position < 24; position++) {
      for (let value = 0; value < 1; value += 0.1) {
        const draws = new Array<number>(24).fill(0).with(position, value);
        const rest = seeded(7);
        const moves = scramble(type, { rng: () => draws.shift() ?? rest() });
        expect(
          moves.replace(ROTATION, "").split(" ").length,
        ).toBeGreaterThanOrEqual(2);
      }
    }
  },
  60_000,
);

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
  ["3gen_F", scramble3genF],
  ["3gen_L", scramble3genL],
  ["RrU", scrambleRrU],
  ["333drud", scramble333drud],
] as const)(
  "the named function and the record produce what scramble('%s') does",
  (type, named) => {
    const expected = scramble(type, { rng: seeded(6) });
    expect(named({ rng: seeded(6) })).toBe(expected);
    expect(scramblers[type].scramble({ rng: seeded(6) })).toBe(expected);
  },
);
