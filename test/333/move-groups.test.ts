import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../../src/index";
import { count, inFreshProcess, scripted, seeded, times } from "../helpers";
import { FACE_TURNS, hasRedundantTurn, SINGLE_TURNS } from "./helpers";
import { apply, colourAt, fingerprint, pieces, SOLVED } from "./simulator";

/** Chi-squared test that `values` spread evenly over exactly `cells` different values. */
function expectUniform(values: unknown[], cells: number): void {
  const counts = count(values);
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
  let scrambles: string[];
  let cubes: (typeof SOLVED)[];
  beforeAll(() => {
    const rng = seeded(10);
    scrambles = times(1200, () => scramble(type, { rng }));
    cubes = scrambles.map((moves) => apply(moves));
  }, 60_000);

  test("uses only the group's own moves and leaves an unsolved cube", () => {
    scrambles.forEach((scrambled, i) => {
      const moves = scrambled.split(" ");
      for (const move of moves) expect(move).toMatch(turn);
      expect(moves.length).toBeWithin(2, limit + 1);
      moves.forEach((move, m) =>
        expect(move[0]).not.toBe(moves[m - 1]?.[0] ?? ""),
      );
      expect(fingerprint(cubes[i]!)).not.toBe(fingerprint(SOLVED));
    });
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const first = scramble(type, { rng: seeded(3) });
    expect(scramble(type, { rng: seeded(3) })).toBe(first);
    expect(scramble(type, { rng: seeded(4) })).not.toBe(first);
  });

  test("is sampled uniformly from the group", () => {
    switch (type) {
      case "2gen":
      case "2genl":
        // Two-generator turning famously reaches only 120 of the 720 arrangements of its six corners.
        expectUniform(cubes.map(cornerPermutation), 120);
        expectUniformPieces(cubes, "corner", 6, 3);
        expectUniformPieces(cubes, "edge", 7, 1);
        break;
      case "half":
        expectUniform(cubes.map(cornerPermutation), 96);
        expectUniformPieces(cubes, "corner", 4, 1);
        expectUniformPieces(cubes, "edge", 4, 1);
        break;
      case "roux":
        // Four turns of the U corners times four offsets of the M slice.
        expectUniform(
          cubes.map((cube) => cornerPermutation(cube) + topCentre(cube)),
          16,
        );
        expectUniformPieces(cubes, "edge", 6, 2);
        break;
    }
  });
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
  // RrU needs the most samples, for its 120 corner permutations.
  {
    type: "3gen_F",
    samples: 720,
    untouched: ["-1,-1,-1", "-1,-1,0", "-1,0,-1", "0,-1,-1"],
  },
  { type: "3gen_L", samples: 720, untouched: ["0,-1,1", "0,-1,-1"] },
  {
    type: "RrU",
    samples: 1200,
    untouched: ["-1,-1,1", "-1,-1,-1", "-1,-1,0", "-1,0,1", "-1,0,-1"],
  },
  { type: "333drud", samples: 400, untouched: [] },
] as const)("scramble('$type')", ({ type, samples, untouched }) => {
  let scrambles: string[];
  let cubes: (typeof SOLVED)[];
  beforeAll(() => {
    const rng = seeded(20);
    scrambles = times(samples, () => scramble(type, { rng }));
    cubes = scrambles.map((moves) => apply(moves));
  }, 60_000);
  const oriented = (kind: "corner" | "edge") =>
    cubes.every((cube) => pieces(cube, kind).every((p) => p.orientation === 0));

  test("is 2-21 face turns, then a rotation exactly when the centres move", () => {
    scrambles.forEach((moves, i) => {
      const turns = moves.replace(ROTATION, "");
      expect(turns).toMatch(FACE_TURNS);
      expect(turns.split(" ").length).toBeWithin(2, 22);
      expect(hasRedundantTurn(turns)).toBe(false);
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

const TYPES = [
  ...(["2gen", "2genl", "half", "roux"] as const),
  ...(["3gen_F", "3gen_L", "RrU", "333drud"] as const),
];

/** Moves of each group, besides face turns, that count as a single turn. */
const OTHER_TURNS: Partial<Record<(typeof TYPES)[number], string[]>> = {
  roux: ["M", "M2", "M'"],
  RrU: ["Rw", "Rw2", "Rw'"],
};

test.each(TYPES)(
  "scramble('%s') draws again for a solved cube or one a single turn away",
  (type) => {
    const trivial = new Set([
      fingerprint(SOLVED),
      ...SINGLE_TURNS,
      ...(OTHER_TURNS[type] ?? []).map((turn) => fingerprint(apply(turn))),
    ]);
    // Too rare to meet by chance. Zeros pick the identity, and one other value usually a cube near it.
    for (let position = 0; position < 24; position++) {
      for (let value = 0; value < 1; value += 0.1) {
        const draws = new Array<number>(24).fill(0).with(position, value);
        const moves = scramble(type, { rng: scripted(draws, seeded(7)) });
        expect(
          moves.replace(ROTATION, "").split(" ").length,
        ).toBeGreaterThanOrEqual(2);
        expect(trivial.has(fingerprint(apply(moves)))).toBe(false);
      }
    }
  },
  60_000,
);

test.each(TYPES)(
  "scramble('%s') throws instead of hanging when the random source never varies",
  (type) => {
    expect(() => scramble(type, { rng: () => 0 })).toThrow(/rng/);
  },
);

test.each(TYPES)("scramble('%s') takes no option but rng", (type) => {
  for (const [option, value] of Object.entries({
    neutrality: "none",
    cases: ["1"],
    length: 3,
    pieces: { orient: ["UF", "UB"] },
  })) {
    // Deliberately bypasses the types, which the next test checks.
    const options: object = { rng: seeded(5), [option]: value };
    expect(() => scramble(type, options)).toThrow(
      new RegExp(`"${option}".* rng$`),
    );
  }
  expect(scramble(type, {})).not.toBeEmpty();
});

test("other options are also rejected at compile time", () => {
  const rejected = [
    // @ts-expect-error the group's moves fix the colours
    () => scramble("2gen", { neutrality: "y" }),
    // @ts-expect-error the group's moves fix the colours
    () => scramble("2genl", { neutrality: "y" }),
    // @ts-expect-error there are no cases
    () => scramble("half", { cases: ["1"] }),
    // @ts-expect-error the length isn't limited
    () => scramble("roux", { length: 3 }),
    // @ts-expect-error the group's moves fix the colours
    () => scramble("3gen_F", { neutrality: "y" }),
    // @ts-expect-error only 333custom has pieces
    () => scramble("3gen_L", { pieces: { orient: ["UF", "UB"] } }),
    // @ts-expect-error the group's moves fix the colours
    () => scramble("RrU", { neutrality: "y" }),
    // @ts-expect-error the group's moves fix the colours
    () => scramble("333drud", { neutrality: "y" }),
  ];
  for (const call of rejected) expect(call).toThrow(/Unsupported option/);
});

test("small groups build their own tables on their first call only, and never the main solver's", () => {
  const [onImport, roux, rouxAgain, half, solver] = inFreshProcess(`
    const added = (type) => {
      const before = bytes();
      cubeKit.scramble(type, { rng: Math.random });
      return bytes() - before;
    };
    return [bytes(), added("roux"), added("roux"), added("half"), added("333")];
  `) as number[];
  expect(onImport).toBe(0);
  expect(roux).toBeGreaterThan(0);
  expect(rouxAgain).toBe(0);
  expect(half).toBeGreaterThan(0);
  // Still to be built after those.
  expect(solver).toBeGreaterThan(1_000_000);
});
