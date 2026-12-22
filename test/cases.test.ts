import { describe, expect, test } from "bun:test";
import {
  ollCases,
  pllCases,
  scramble,
  scramblers,
  type Neutrality,
  type OllCaseName,
  type PllCaseName,
} from "../src/index";
import { OLL_ALGORITHMS, PLL_ALGORITHMS } from "./algorithms";
import { FACE_TURNS, hasRedundantTurn, seeded } from "./helpers";
import { apply, colourAt, fingerprint, SOLVED, type Cube } from "./simulator";

const AUF = ["", "U", "U2", "U'"];
const SOLVED_UP_TO_AUF = AUF.map((turn) => fingerprint(apply(turn)));
const SOLVED_VIEW = "DDDDDDDDDFFFLLLBBBRRR";

/** Where each sticker of a last-layer diagram is on a cube, and the face it is on. */
const STICKERS: [position: [number, number, number], face: string][] = [
  ...[-1, 0, 1].flatMap((z) =>
    [-1, 0, 1].map((x): [[number, number, number], string] => [[x, 1, z], "U"]),
  ),
  // Left to right as seen when facing each side.
  ...[-1, 0, 1].map((x): [[number, number, number], string] => [
    [x, 1, 1],
    "F",
  ]),
  ...[1, 0, -1].map((z): [[number, number, number], string] => [
    [1, 1, z],
    "R",
  ]),
  ...[1, 0, -1].map((x): [[number, number, number], string] => [
    [x, 1, -1],
    "B",
  ]),
  ...[-1, 0, 1].map((z): [[number, number, number], string] => [
    [-1, 1, z],
    "L",
  ]),
];

/** The last layer in the format of a diagram: a cube turned over sideways swaps U with D and R with L. */
const viewOf = (cube: Cube): string =>
  STICKERS.map(
    ([position, face]) =>
      ({ U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" })[
        colourAt(cube, position, face)
      ],
  ).join("");

const grey = (view: string) => view.replace(/[^D]/g, "G");

/** The diagram after a U turn: every sticker moves on, keeping its colour. */
const turnU = (view: string): string =>
  [
    ...[6, 3, 0, 7, 4, 1, 8, 5, 2],
    ...[12, 13, 14, 15, 16, 17, 18, 19, 20, 9, 10, 11],
  ]
    .map((from) => view.charAt(from))
    .join("");

/** The diagram if U had been turned first: every last-layer piece is replaced by the next one round. */
const nextPieces = (view: string): string =>
  view.replace(/[FLBR]/g, (colour) =>
    "FLBR".charAt(("FLBR".indexOf(colour) + 1) % 4),
  );

const fourTimes = (view: string, step: (view: string) => string): string[] => {
  const views = [view];
  for (let i = 0; i < 3; i++) views.push(step(views[i]!));
  return views;
};

/** Every diagram that shows the same case. */
const sameCase = (view: string): Set<string> =>
  new Set(fourTimes(view, turnU).flatMap((v) => fourTimes(v, nextPieces)));

/** What is left of a view when a turn of U afterwards is ignored. */
const upToAuf = (view: string) => fourTimes(view, turnU).sort()[0]!;

const isCrossAndF2lSolved = (cube: Cube): boolean =>
  // Everything below the last layer, compared with a solved cube.
  cube
    .filter(({ position }) => position[1] < 1)
    .every(
      ({ colour, position, normal }) =>
        colour ===
        SOLVED.find(
          (s) =>
            String(s.position) === String(position) &&
            String(s.normal) === String(normal),
        )!.colour,
    );

const ollOf = new Map(
  ollCases.flatMap(({ name, diagram }) =>
    [...sameCase(diagram)].map((view) => [view, name] as const),
  ),
);
const pllOf = new Map(
  pllCases.flatMap(({ name, diagram }) =>
    [...sameCase(diagram)].map((view) => [view, name] as const),
  ),
);

const count = <T>(items: Iterable<T>): Map<T, number> => {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
};

/** Checks that something with probability `p` happened about as often as that. */
function expectFrequency(times: number, samples: number, p: number) {
  const tolerance = 4 * Math.sqrt(samples * p * (1 - p));
  expect(Math.abs(times - samples * p)).toBeLessThanOrEqual(tolerance);
}

const times = <T>(n: number, make: () => T): T[] =>
  Array.from({ length: n }, make);

describe("case data", () => {
  test("OLL has cases 1 to 57 and oriented, covering all 216 orientations once", () => {
    expect(ollCases.map(({ name }) => name)).toEqual(
      Object.keys(OLL_ALGORITHMS) as OllCaseName[],
    );
    expect(ollCases).toHaveLength(58);
    expect(ollCases.reduce((sum, { weight }) => sum + weight, 0)).toBe(216);
    // Different views of different cases: together as many as there are legal orientations, 3^3 * 2^3.
    expect(ollOf.size).toBe(216);
    for (const { diagram, weight } of ollCases) {
      expect(diagram).toMatch(/^[DG]{21}$/);
      expect(sameCase(diagram).size).toBe(weight);
    }
  });

  test("PLL has 21 cases and solved, covering all 288 permutations once", () => {
    expect(pllCases.map(({ name }) => name).sort()).toEqual(
      (Object.keys(PLL_ALGORITHMS) as PllCaseName[]).sort(),
    );
    expect(pllCases).toHaveLength(22);
    expect(pllCases.reduce((sum, { weight }) => sum + weight, 0)).toBe(72);
    // 4! * 4! / 2, which is 72 for each of the four turns of U.
    expect(pllOf.size).toBe(288);
    for (const { diagram, weight } of pllCases) {
      expect(diagram).toMatch(/^D{9}[FLBR]{12}$/);
      expect(sameCase(diagram).size).toBe(weight * 4);
    }
  });

  test("PLL arrows take every piece home", () => {
    // The stickers of the piece at each place on top, clockwise from the top one.
    const at: Record<number, number[]> = {
      ...{ 0: [0, 18, 17], 2: [2, 15, 14], 6: [6, 9, 20], 8: [8, 12, 11] },
      ...{ 1: [1, 16], 3: [3, 19], 5: [5, 13], 7: [7, 10] },
    };
    for (const { diagram, arrows } of pllCases) {
      const result = [...diagram];
      for (const [from, to] of arrows)
        at[from]!.forEach((sticker, i) => {
          result[at[to]![i]!] = diagram.charAt(sticker);
        });
      expect(result.join("")).toBe(SOLVED_VIEW);
    }
  });

  test("PLL arrows show the swaps and 3-cycles each case is known for", () => {
    const shapes = Object.fromEntries(
      pllCases.map(({ name, arrows }) => {
        const next = new Map(arrows);
        // Corners are at even places. A piece in a swap is back where it started after two arrows.
        const describe = (parity: number) =>
          arrows
            .filter(([from]) => from % 2 === parity)
            .map(([from, to]) => (next.get(to) === from ? 2 : 3))
            .join("");
        return [name, `${describe(0)}/${describe(1)}`];
      }),
    );
    const swaps = { corners: "2222/", edges: "/2222", both: "22/22" };
    expect(shapes).toEqual({
      ...{ Aa: "333/", Ab: "333/", E: swaps.corners },
      ...{ Ua: "/333", Ub: "/333", H: swaps.edges, Z: swaps.edges },
      ...{ F: swaps.both, Ja: swaps.both, Jb: swaps.both, T: swaps.both },
      ...{ Na: swaps.both, Nb: swaps.both, V: swaps.both, Y: swaps.both },
      ...{ Ra: swaps.both, Rb: swaps.both },
      ...{ Ga: "333/333", Gb: "333/333", Gc: "333/333", Gd: "333/333" },
      solved: "/",
    });
  });

  test("the scramblers record lists the cases", () => {
    expect(scramblers.oll.cases).toBe(ollCases);
    expect(scramblers.pll.cases).toBe(pllCases);
  });
});

describe("requesting a case", () => {
  test.each(ollCases)(
    "OLL $name is oriented by its algorithm, matches its diagram and comes from every angle",
    ({ name, weight, diagram }) => {
      const rng = seeded(30);
      const views = new Set<string>();
      for (let i = 0; i < 24; i++) {
        const moves = scramble("oll", { cases: [name], rng });
        expect(moves).toMatch(FACE_TURNS);
        expect(moves.split(" ").length).toBeWithin(2, 22);
        expect(hasRedundantTurn(moves)).toBe(false);
        const cube = apply(moves);
        expect(isCrossAndF2lSolved(cube)).toBe(true);
        expect(SOLVED_UP_TO_AUF).not.toContain(fingerprint(cube));
        views.add(grey(viewOf(cube)));
        const oriented = AUF.some((turn) => {
          const after = apply(`${turn} ${OLL_ALGORITHMS[name]}`, cube);
          return (
            isCrossAndF2lSolved(after) && viewOf(after).startsWith("DDDDDDDDD")
          );
        });
        expect(oriented).toBe(true);
      }
      expect(views).toEqual(sameCase(diagram));
      expect(views.size).toBe(weight);
    },
  );

  test.each(pllCases)(
    "PLL $name is solved by its algorithm, matches its diagram and comes from every angle",
    ({ name, weight, diagram }) => {
      const rng = seeded(31);
      const angles = new Set<string>();
      for (let i = 0; i < 20; i++) {
        const moves = scramble("pll", { cases: [name], rng });
        expect(moves).toMatch(FACE_TURNS);
        expect(moves.split(" ").length).toBeWithin(2, 22);
        expect(hasRedundantTurn(moves)).toBe(false);
        const cube = apply(moves);
        expect(isCrossAndF2lSolved(cube)).toBe(true);
        expect(fingerprint(cube)).not.toBe(fingerprint(SOLVED));
        expect(sameCase(diagram)).toContain(viewOf(cube));
        angles.add(upToAuf(viewOf(cube)));
        const solved = AUF.some((turn) =>
          SOLVED_UP_TO_AUF.includes(
            fingerprint(apply(`${turn} ${PLL_ALGORITHMS[name]}`, cube)),
          ),
        );
        expect(solved).toBe(true);
      }
      expect(angles.size).toBe(weight);
    },
  );

  test("the solved PLL is only a turn of U, given the long way round", () => {
    const rng = seeded(32);
    const states = count(
      times(60, () =>
        fingerprint(apply(scramble("pll", { cases: ["solved"], rng }))),
      ),
    );
    expect([...states.keys()].sort()).toEqual(SOLVED_UP_TO_AUF.slice(1).sort());
    for (const seen of states.values()) expectFrequency(seen, 60, 1 / 3);
  });

  test("everything the case leaves open is uniform", () => {
    const rng = seeded(33);
    const pll = count(
      times(240, () => viewOf(apply(scramble("pll", { cases: ["T"], rng })))),
    );
    expect(pll.size).toBe(16);
    for (const seen of pll.values()) expectFrequency(seen, 240, 1 / 16);

    // An OLL case can have any of the 288 permutations, of which pieces are read off by their colours.
    const cubes = times(600, () =>
      apply(scramble("oll", { cases: ["27"], rng })),
    );
    for (const isPiece of [
      (position: readonly number[]) => position[0] !== 0 && position[2] !== 0,
      (position: readonly number[]) =>
        (position[0] === 0) !== (position[2] === 0),
    ]) {
      const arrangements = count(
        cubes.map((cube) =>
          cube
            .filter(({ position }) => position[1] === 1 && isPiece(position))
            .map(({ piece, position }) => `${position}:${piece}`)
            .sort()
            .join(" "),
        ),
      );
      expect(arrangements.size).toBe(24);
      for (const seen of arrangements.values())
        expectFrequency(seen, 600, 1 / 24);
    }
  });
});

describe("choosing between cases", () => {
  const ollName = (moves: string) => ollOf.get(grey(viewOf(apply(moves))))!;
  const pllName = (moves: string) => pllOf.get(viewOf(apply(moves)))!;

  test("without cases, OLL gives all 58 by weight", () => {
    const rng = seeded(34);
    const names = count(times(1500, () => ollName(scramble("oll", { rng }))));
    expect(names.size).toBe(58);
    for (const weight of [1, 2, 4]) {
      const group = ollCases.filter((c) => c.weight === weight);
      const seen = group.reduce((sum, c) => sum + names.get(c.name)!, 0);
      expectFrequency(seen, 1500, (group.length * weight) / 216);
    }
  });

  test("without cases, PLL gives all but solved by weight", () => {
    const rng = seeded(35);
    const names = count(times(400, () => pllName(scramble("pll", { rng }))));
    expect(names.size).toBe(21);
    expect(names).not.toContainKey("solved");
    for (const weight of [1, 2, 4]) {
      const group = pllCases.filter(
        (c) => c.weight === weight && c.name !== "solved",
      );
      const seen = group.reduce((sum, c) => sum + names.get(c.name)!, 0);
      expectFrequency(seen, 400, (group.length * weight) / 71);
    }
  });

  test("with cases, only those appear, by weight", () => {
    const rng = seeded(36);
    // Naming a case twice doesn't make it more likely.
    const oll = count(
      times(700, () =>
        ollName(
          scramble("oll", { cases: ["27", "oriented", "21", "21"], rng }),
        ),
      ),
    );
    expect([...oll.keys()].sort()).toEqual(["21", "27", "oriented"]);
    expectFrequency(oll.get("oriented")!, 700, 1 / 7);
    expectFrequency(oll.get("21")!, 700, 2 / 7);
    expectFrequency(oll.get("27")!, 700, 4 / 7);

    const pll = count(
      times(280, () =>
        pllName(scramble("pll", { cases: ["solved", "E", "T"], rng })),
      ),
    );
    expect([...pll.keys()].sort()).toEqual(["E", "T", "solved"]);
    expectFrequency(pll.get("solved")!, 280, 1 / 7);
    expectFrequency(pll.get("E")!, 280, 2 / 7);
    expectFrequency(pll.get("T")!, 280, 4 / 7);
  });
});

describe("options", () => {
  test("neutrality puts the chosen case on every allowed colour equally", () => {
    // Turning about the vertical axis only changes the angle, so what counts is which face the case is on.
    const faces = { U: "", D: "z2", L: "z", R: "z'", F: "x'", B: "x" };
    const undo = { U: "", D: "z2", L: "z'", R: "z", F: "x", B: "x'" };
    const names = Object.keys(faces) as (keyof typeof faces)[];
    const allowed: [Neutrality, number][] = [
      ["none", 1],
      ["y", 1],
      ["yz", 2],
      ["full", 6],
    ];
    const rng = seeded(37);
    for (const [neutrality, colours] of allowed) {
      const samples = colours * 30;
      const seen = count(
        times(samples, () => {
          const moves = scramble("oll", { cases: ["27"], neutrality, rng });
          const fitting = names.filter((face) => {
            const cube = apply(`${faces[face]} ${moves} ${undo[face]}`);
            return (
              isCrossAndF2lSolved(cube) &&
              ollOf.get(grey(viewOf(cube))) === "27"
            );
          });
          expect(fitting).toHaveLength(1);
          return fitting[0]!;
        }),
      );
      expect(seen.size).toBe(colours);
      for (const n of seen.values()) expectFrequency(n, samples, 1 / colours);
      if (colours === 2) expect([...seen.keys()].sort()).toEqual(["D", "U"]);
    }
    // The long way round to a U turn is recoloured as well.
    const turned = new Set(
      times(60, () => {
        const options = { cases: ["solved"], neutrality: "full", rng } as const;
        return fingerprint(apply(scramble("pll", options)));
      }),
    );
    const singleTurns = [..."URFDLB"].flatMap((face) =>
      ["", "2", "'"].map((suffix) => fingerprint(apply(face + suffix))),
    );
    for (const state of turned) expect(singleTurns).toContain(state);
    expect(turned.size).toBeGreaterThan(9);
  });

  test("an unknown case throws, naming it and the known ones", () => {
    // @ts-expect-error not a case, also at compile time
    expect(() => scramble("oll", { cases: ["27", "58"] })).toThrow(/"58".*57/);
    // @ts-expect-error case names are exact
    expect(() => scramble("pll", { cases: ["aa"] })).toThrow(/"aa".*Aa/);
    // @ts-expect-error a name from another type
    expect(() => scramble("pll", { cases: ["27"] })).toThrow(/"27"/);
    // @ts-expect-error not even a name
    expect(() => scramble("pll", { cases: [undefined] })).toThrow(/Unknown/);
  });

  test("an empty list, or something that isn't one, throws", () => {
    expect(() => scramble("oll", { cases: [] })).toThrow(/at least one case/);
    expect(() => scramble("pll", { cases: [] })).toThrow(/at least one case/);
    // @ts-expect-error a name on its own
    expect(() => scramble("pll", { cases: "T" })).toThrow(/list/);
    // @ts-expect-error null isn't a list
    expect(() => scramble("pll", { cases: null })).toThrow(/list/);
  });

  test("types without cases reject the option, and types with cases reject unknown ones", () => {
    // @ts-expect-error f2l has no cases
    expect(() => scramble("f2l", { cases: ["T"] })).toThrow(/"cases"/);
    // @ts-expect-error misspelt
    expect(() => scramble("pll", { case: ["T"] })).toThrow(/"case".*cases/);
  });
});
