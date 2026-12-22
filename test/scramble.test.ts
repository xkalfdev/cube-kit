import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import {
  scramble,
  scramble333,
  scramblers,
  type ScrambleType,
} from "../src/index";
import {
  drawsFor,
  expectFrequency,
  FACE_TURNS,
  hasRedundantTurn,
  inFreshProcess,
  isOddPermutation,
  scripted,
  seeded,
  times,
  twistSum,
} from "./helpers";
import { apply, fingerprint, pieces, SOLVED, type Cube } from "./simulator";

describe("scramble('333')", () => {
  const samples = 600;
  let scrambles: string[];
  let cubes: Cube[];
  beforeAll(() => {
    const rng = seeded(5);
    scrambles = times(samples, () => scramble("333", { rng }));
    cubes = scrambles.map((moves) => apply(moves));
  }, 60_000);

  test("is WCA notation, 2-21 face turns, and never turns a face twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(FACE_TURNS);
      expect(moves.split(" ").length).toBeWithin(2, 22);
      expect(hasRedundantTurn(moves)).toBe(false);
    }
  });

  test("leaves a legal, unsolved cube", () => {
    for (const cube of cubes) {
      expect(fingerprint(cube)).not.toBe(fingerprint(SOLVED));

      const corners = pieces(cube, "corner");
      const edges = pieces(cube, "edge");
      expect(new Set(corners.map((c) => c.piece)).size).toBe(8);
      expect(new Set(edges.map((e) => e.piece)).size).toBe(12);
      expect(twistSum(corners) % 3).toBe(0);
      expect(twistSum(edges) % 2).toBe(0);
      expect(isOddPermutation(corners)).toBe(isOddPermutation(edges));
    }
  });

  test.each([
    [
      "solved",
      [0, 1, 2, 3, 4, 5, 6, 7],
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    ],
    [
      "one U turn from solved",
      [3, 0, 1, 2, 4, 5, 6, 7],
      [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
    ],
  ])("draws again when the cube is %s", (_, corners, edges) => {
    // Equal to the fallback's own scramble only if exactly the scripted cube was thrown away.
    const redrawn = scramble("333", {
      rng: scripted(drawsFor(corners, edges), seeded(7)),
    });
    expect(redrawn).toBe(scramble("333", { rng: seeded(7) }));
  });

  // Too rare to meet by chance: for these seeds the solver passes over a 22-move answer before finding a
  // shorter one, so they exceed 21 under any higher limit. Changing the sampling or search order would
  // make them ordinary seeds; look for new ones then.
  test.each([2798, 4109, 5628])(
    "stays within 21 face turns for hard seed %i",
    (seed) => {
      const moves = scramble("333", { rng: seeded(seed) });
      expect(moves.split(" ").length).toBeLessThanOrEqual(21);
    },
  );

  test("the same seed gives the same scramble, and different seeds differ", () => {
    expect(scramble("333", { rng: seeded(3) })).toBe(
      scramble("333", { rng: seeded(3) }),
    );
    expect(scramble("333", { rng: seeded(3) })).not.toBe(
      scramble("333", { rng: seeded(4) }),
    );
  });

  test("draws from crypto.getRandomValues by default", () => {
    const random = spyOn(crypto, "getRandomValues");
    try {
      expect(scramble("333")).not.toBe(scramble("333"));
      expect(random).toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
  });

  test("piece positions and orientations are roughly uniform", () => {
    const kinds = [
      { kind: "corner", count: 8, orientations: 3 },
      { kind: "edge", count: 12, orientations: 2 },
    ] as const;
    const placed = kinds.map(({ count }) =>
      new Array<number>(count * count).fill(0),
    );
    const turned = kinds.map(({ count, orientations }) =>
      new Array<number>(count * orientations).fill(0),
    );
    let odd = 0;

    for (const cube of cubes) {
      kinds.forEach(({ kind, count, orientations }, k) => {
        const found = pieces(cube, kind);
        if (kind === "corner" && isOddPermutation(found)) odd++;
        found.forEach(({ piece, orientation }, position) => {
          placed[k]![position * count + piece]!++;
          turned[k]![position * orientations + orientation]!++;
        });
      });
    }

    const expectShare = (counts: number[], p: number) => {
      for (const count of counts) expectFrequency(count, samples, p);
    };
    kinds.forEach(({ count, orientations }, k) => {
      expectShare(placed[k]!, 1 / count);
      expectShare(turned[k]!, 1 / orientations);
    });
    expectShare([odd], 1 / 2);
  });
});

describe("public API", () => {
  test("an unknown type throws an error naming it and the known types", () => {
    // @ts-expect-error unknown types are also rejected at compile time
    expect(() => scramble("334")).toThrow(/"334".*333/);
    // Inherited object properties are not types either.
    expect(() => scramble("toString" as ScrambleType)).toThrow(/"toString"/);
  });

  test("unknown options are rejected at compile time", () => {
    // @ts-expect-error `333` has no cases
    const call = () => scramble("333", { cases: ["Aa"] });
    expect(call).toBeFunction();
  });

  test("the named function and the record produce what the dispatcher does", () => {
    const expected = scramble("333", { rng: seeded(6) });
    expect(scramble333({ rng: seeded(6) })).toBe(expected);
    expect(scramblers["333"].scramble({ rng: seeded(6) })).toBe(expected);
  });

  test("a random source outside [0, 1) throws instead of giving a skewed scramble", () => {
    for (const bad of [1, -0.1, NaN]) {
      expect(() => scramble("333", { rng: () => bad })).toThrow(/rng/);
    }
  });

  test("importing the package builds no tables; the first scramble does", () => {
    const [onImport, afterFirstCall] = inFreshProcess(`
      const onImport = bytes();
      cubeKit.scramble("333", { rng: Math.random });
      return [onImport, bytes()];
    `) as number[];
    expect(onImport).toBe(0);
    // Shows that counting typed arrays really does notice the tables.
    expect(afterFirstCall).toBeGreaterThan(0);
  });
});
