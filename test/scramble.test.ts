import { describe, expect, spyOn, test } from "bun:test";
import {
  scramble,
  scramble333,
  scramblers,
  type ScrambleType,
} from "../src/index";
import {
  drawsFor,
  FACE_TURNS,
  hasRedundantTurn,
  isOddPermutation,
  scripted,
  seeded,
  twistSum,
} from "./helpers";
import { apply, fingerprint, pieces, SOLVED } from "./simulator";

describe("scramble('333')", () => {
  test("is WCA notation, 2-21 face turns, and never turns a face twice in a row", () => {
    const rng = seeded(1);
    for (let i = 0; i < 300; i++) {
      const moves = scramble("333", { rng });
      expect(moves).toMatch(FACE_TURNS);
      expect(moves.split(" ").length).toBeWithin(2, 22);
      expect(hasRedundantTurn(moves)).toBe(false);
    }
  });

  test("leaves a legal, unsolved cube", () => {
    const rng = seeded(2);
    for (let i = 0; i < 100; i++) {
      const cube = apply(scramble("333", { rng }));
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
    const samples = 1000;
    const rng = seeded(5);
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

    for (let i = 0; i < samples; i++) {
      const cube = apply(scramble("333", { rng }));
      kinds.forEach(({ kind, count, orientations }, k) => {
        const found = pieces(cube, kind);
        if (kind === "corner" && isOddPermutation(found)) odd++;
        found.forEach(({ piece, orientation }, position) => {
          placed[k]![position * count + piece]!++;
          turned[k]![position * orientations + orientation]!++;
        });
      });
    }

    // Every count is binomial; five standard deviations is loose, and the seed is fixed anyway.
    const expectUniform = (counts: number[], p: number) => {
      const tolerance = 5 * Math.sqrt(samples * p * (1 - p));
      for (const count of counts)
        expect(Math.abs(count - samples * p)).toBeLessThan(tolerance);
    };
    kinds.forEach(({ count, orientations }, k) => {
      expectUniform(placed[k]!, 1 / count);
      expectUniform(turned[k]!, 1 / orientations);
    });
    expectUniform([odd], 1 / 2);
  }, 60_000);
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
    // A fresh process, because this one has already scrambled. It counts the typed arrays being created.
    const script = `
      let created = 0;
      for (const name of ["Uint8Array", "Uint16Array", "Uint32Array", "Int8Array", "Int16Array", "Int32Array"]) {
        globalThis[name] = new Proxy(globalThis[name], {
          construct(target, args) {
            created++;
            return new target(...args);
          },
        });
      }
      const { scramble } = await import(${JSON.stringify(import.meta.resolve("../src/index"))});
      const onImport = created;
      scramble("333", { rng: Math.random });
      console.log(JSON.stringify({ onImport, onFirstCall: created - onImport }));
    `;
    const { stdout, stderr } = Bun.spawnSync([process.execPath, "-e", script]);
    expect(stderr.toString()).toBe("");
    const { onImport, onFirstCall } = JSON.parse(stdout.toString());
    expect(onImport).toBe(0);
    // Shows that counting typed arrays really does notice the tables.
    expect(onFirstCall).toBeGreaterThan(0);
  });
});
