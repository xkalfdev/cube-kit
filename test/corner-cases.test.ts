import { describe, expect, test } from "bun:test";
import {
  cllCases,
  collCases,
  ollCases,
  scramble,
  scramblers,
  type CornerCaseName,
  type Neutrality,
} from "../src/index";
import {
  FACE_TURNS,
  hasRedundantTurn,
  isOddPermutation,
  seeded,
  twistSum,
} from "./helpers";
import { apply, colourAt, fingerprint, pieces, type Cube } from "./simulator";

/**
 * An algorithm for case 1 of each group: a single Sune, the usual H or Pi, or a few Sunes joined together. They
 * only turn R and U, so they never change the order of the corners. Each is done from the angle that OLL sheets
 * show the group from, and ends with the AUF that leaves every corner where it was.
 */
const ORIENT = {
  S: { oll: "27", algorithm: "R U R' U R U2 R' U2" },
  AS: { oll: "26", algorithm: "R U2 R' U' R U' R' U2" },
  Pi: { oll: "22", algorithm: "R U2 R2 U' R2 U' R2 U2 R U2" },
  H: { oll: "21", algorithm: "R U2 R' U' R U R' U' R U' R'" },
  U: { oll: "23", algorithm: "R' U' R U' R' U2 R2 U R' U R U2 R'" },
  T: { oll: "24", algorithm: "R U R' U R U2 R' U2 R' U' R U' R' U2 R U2" },
  L: { oll: "25", algorithm: "R' U' R U' R' U R U' R' U R U' R' U2 R U2" },
} as const;

const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'";
const Y_PERM = "F R U' R' U' R U R' F' R U R' U' R' F R F'";

/** What swaps the corners that the number of a case stands for. The T perm swaps the two on the right. */
const SWAPS = {
  "1": "",
  "2": Y_PERM,
  "3": `y' ${T_PERM} y`,
  "4": T_PERM,
  "5": `y ${T_PERM} y'`,
  "6": `y2 ${T_PERM} y2`,
} as const;

const entries = Object.entries as <K extends string, V>(
  record: Readonly<Record<K, V>>,
) => [K, V][];

/** An algorithm that solves the corners of each case, put together as its name says. */
const ALGORITHMS = new Map<string, string>([
  ...entries(ORIENT).flatMap(([group, { algorithm }]) =>
    entries(SWAPS)
      // H looks the same from the back, so 5 and 6 would repeat 3 and 4.
      .filter(([number]) => group !== "H" || number <= "4")
      .map(([number, swap]): [string, string] => [
        group + number,
        `${algorithm} ${swap}`,
      ]),
  ),
  ["adjacent", T_PERM],
  ["diagonal", Y_PERM],
  ["solved", ""],
]);

const inverse = (moves: string): string =>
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

/** Where each corner sticker of a diagram is on the cube: its place in the diagram, position and face. */
const CORNER_STICKERS: [number, [number, number, number], string][] = [
  [0, [-1, 1, -1], "U"],
  [2, [1, 1, -1], "U"],
  [6, [-1, 1, 1], "U"],
  [8, [1, 1, 1], "U"],
  // The outer two of each side, left to right as seen when facing it.
  [9, [-1, 1, 1], "F"],
  [11, [1, 1, 1], "F"],
  [12, [1, 1, 1], "R"],
  [14, [1, 1, -1], "R"],
  [15, [1, 1, -1], "B"],
  [17, [-1, 1, -1], "B"],
  [18, [-1, 1, -1], "L"],
  [20, [-1, 1, 1], "L"],
];

const cornersOf = (diagram: string): string =>
  CORNER_STICKERS.map(([place]) => diagram.charAt(place)).join("");

/** The U corners as a diagram colours them: a cube turned over sideways swaps U with D and R with L. */
const viewOf = (cube: Cube): string =>
  CORNER_STICKERS.map(
    ([, position, face]) =>
      ({ U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" })[
        colourAt(cube, position, face)
      ],
  ).join("");

const AUF = ["", "U", "U2", "U'"];
const SOLVED_UP_TO_AUF = AUF.map((turn) => fingerprint(apply(turn)));

/** Every view of each case, from its algorithm: U can be turned before and after. */
const VIEWS = new Map(
  [...ALGORITHMS].map(([name, algorithm]) => [
    name,
    new Set(
      AUF.flatMap((before) =>
        AUF.map((after) =>
          viewOf(apply(`${before} ${inverse(algorithm)} ${after}`)),
        ),
      ),
    ),
  ]),
);
const CASE_OF = new Map(
  [...VIEWS].flatMap(([name, views]) =>
    [...views].map((view) => [view, name] as const),
  ),
);

const TYPES = ["coll", "cll", "cmll"] as const;
type CornerType = (typeof TYPES)[number];

/** The edges each type leaves open, numbered as in `PIECE_NAMES`, and how many ways up they can be. */
const EDGES = {
  coll: { places: [0, 1, 2, 3], orientations: 1 },
  cll: { places: [0, 1, 2, 3], orientations: 2 },
  cmll: { places: [0, 1, 2, 3, 5, 7], orientations: 2 },
} as const;

/** Reads the case and edges off a cube, or gives nothing if it isn't a state of this type. */
function read(type: CornerType, cube: Cube) {
  // The case is judged against the blocks, as the cube is held, wherever the centres are.
  const view = viewOf(cube);
  let offset = 0;
  while (
    colourAt(cube, [0, 1, 0], "U") !== "U" ||
    colourAt(cube, [0, 0, 1], "F") !== "F"
  ) {
    if (type !== "cmll" || ++offset === 4) return undefined;
    cube = apply("M'", cube);
  }
  const corners = pieces(cube, "corner");
  const edges = pieces(cube, "edge");
  const places: readonly number[] = EDGES[type].places;
  const fits =
    corners.every((c, i) => i < 4 || (c.piece === i && c.orientation === 0)) &&
    edges.every((edge, i) =>
      places.includes(i)
        ? places.includes(edge.piece) &&
          edge.orientation < EDGES[type].orientations
        : edge.piece === i && edge.orientation === 0,
    );
  const name = CASE_OF.get(view);
  if (!fits || !name) return undefined;
  return { name, view, offset, corners, edges };
}

/** Scrambles `count` times, checking the notation and state each time. */
function sample(
  type: CornerType,
  count: number,
  rng: () => number,
  cases?: readonly CornerCaseName[],
) {
  return Array.from({ length: count }, () => {
    const moves = scramble(type, { rng, cases });
    const turns = type === "cmll" ? moves.replace(/ x[2']?$/, "") : moves;
    expect(turns).toMatch(FACE_TURNS);
    expect(turns.split(" ").length).toBeWithin(2, 22);
    expect(hasRedundantTurn(turns)).toBe(false);
    const cube = apply(moves);
    const state = read(type, cube);
    if (!state) throw new Error(`${moves} does not give a ${type} state`);
    // Every state a cube can really be in, and never a solved one or one that only needs AUF.
    expect(twistSum(state.corners) % 3).toBe(0);
    expect(twistSum(state.edges) % 2).toBe(0);
    expect(isOddPermutation(state.corners)).toBe(isOddPermutation(state.edges));
    expect(SOLVED_UP_TO_AUF).not.toContain(fingerprint(cube));
    return state;
  });
}

const count = <T>(items: Iterable<T>): Map<T, number> => {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
};

/** Checks that something with probability `p` happened about as often as that. */
function expectFrequency(times: number, samples: number, p: number) {
  const tolerance = 4.5 * Math.sqrt(samples * p * (1 - p));
  expect(Math.abs(times - samples * p)).toBeLessThanOrEqual(tolerance);
}

/** Checks that `outcomes` results turned up, all about equally often. */
function expectUniform(items: readonly unknown[], outcomes: number) {
  const seen = count(items);
  expect(seen.size).toBe(outcomes);
  for (const times of seen.values())
    expectFrequency(times, items.length, 1 / outcomes);
}

describe("corner case data", () => {
  test("the known algorithms give 43 different cases that cover every corner state", () => {
    // 27 orientations and 24 permutations, with no view shared between two cases.
    expect(VIEWS.size).toBe(43);
    expect(CASE_OF.size).toBe(27 * 24);
    expect([...VIEWS.values()].reduce((sum, { size }) => sum + size, 0)).toBe(
      27 * 24,
    );
  });

  test.each([
    ["collCases", collCases],
    ["cllCases", cllCases],
  ])("%s has those cases, with weights out of 162", (_, cases) => {
    expect(cases).toHaveLength(43);
    expect(cases.map(({ name }) => name).sort()).toEqual(
      ([...ALGORITHMS.keys()] as CornerCaseName[]).sort(),
    );
    expect(cases.reduce((sum, { weight }) => sum + weight, 0)).toBe(162);
    for (const { name, weight } of cases)
      expect(weight * 4).toBe(VIEWS.get(name)!.size);
  });

  test("diagrams show the case from the angle of its OLL, and only the edges that matter", () => {
    for (const cases of [collCases, cllCases])
      for (const { name, diagram } of cases)
        expect(VIEWS.get(name)!).toContain(cornersOf(diagram));
    // Between the corners: oriented edges on top for coll, grey ones for cll and cmll. Side stickers are grey.
    for (const { diagram } of collCases)
      expect(diagram).toMatch(/^.D.DDD.D.(?:[^G]G[^G]){4}$/);
    for (const { diagram } of cllCases)
      expect(diagram).toMatch(/^.G.GDG.G.(?:[^G]G[^G]){4}$/);

    const shape = (diagram: string) => cornersOf(diagram).replace(/[^D]/g, "G");
    for (const { name, diagram } of [...collCases, ...cllCases]) {
      const group = entries(ORIENT).find(
        ([key]) => key === name.replace(/\d$/, ""),
      );
      const oll = group?.[1].oll ?? "oriented";
      const shown = ollCases.find((c) => c.name === oll)!;
      expect(shape(diagram)).toBe(shape(shown.diagram));
    }
  });

  test("the scramblers record lists the cases", () => {
    expect(scramblers.coll.cases).toBe(collCases);
    expect(scramblers.cll.cases).toBe(cllCases);
    expect(scramblers.cmll.cases).toBe(cllCases);
  });
});

describe.each(TYPES)("scramble('%s')", (type) => {
  test("gives each requested case, with the right edges random", () => {
    const rng = seeded(60);
    const samples = cllCases.flatMap(({ name }) => {
      const states = sample(type, 6, rng, [name]);
      for (const state of states) expect(state.name).toBe(name);
      return states;
    });
    const { places, orientations } = EDGES[type];
    for (const place of places) {
      const here = samples.map(({ edges }) => edges[place]!);
      expectUniform(
        here.map(({ piece }) => piece),
        places.length,
      );
      expectUniform(
        here.map(({ orientation }) => orientation),
        orientations,
      );
    }
    expectUniform(
      samples.map(({ offset }) => offset),
      type === "cmll" ? 4 : 1,
    );
  }, 60_000);

  test("shows a case from every angle, whatever the offset", () => {
    const samples = sample(type, 160, seeded(61), ["L4"]);
    expect(new Set(samples.map(({ view }) => view))).toEqual(VIEWS.get("L4")!);
    expectUniform(
      samples.map(({ view }) => view),
      16,
    );
    // Which piece is at the front right follows the turns of U, so it shows whether they and M go together.
    expectUniform(
      samples.map(({ corners, offset }) => `${corners[0]!.piece} ${offset}`),
      type === "cmll" ? 16 : 4,
    );
  }, 60_000);

  test("chooses between cases by weight, solved included", () => {
    const rng = seeded(62);
    const some = sample(type, 120, rng, ["H1", "H3", "T2", "solved"]);
    const seen = count(some.map(({ name }) => name));
    for (const [name, weight] of [
      ["H1", 2],
      ["H3", 4],
      ["T2", 4],
      ["solved", 1],
    ] as const)
      expectFrequency(seen.get(name) ?? 0, 120, weight / 11);
    expect([...seen.keys()].sort()).toEqual(["H1", "H3", "T2", "solved"]);

    const names = sample(type, 700, rng).map(({ name }) => name);
    expect(new Set(names).size).toBe(43);
    const all = count(names.map((name) => name.replace(/\d$/, "")));
    for (const group of ["S", "AS", "Pi", "U", "T", "L"])
      expectFrequency(all.get(group) ?? 0, 700, 24 / 162);
    expectFrequency(all.get("H") ?? 0, 700, 12 / 162);
  }, 60_000);

  test("on random colours, keeps the case and uses the allowed rotations equally", () => {
    const tilts = ["", "z2", "z", "z'", "x", "x'"];
    const rotations = tilts.flatMap((tilt) =>
      ["", "y", "y2", "y'"].map((turn) => `${tilt} ${turn}`),
    );
    // The corners, cross or blocks look right from several sides, so those rotations can't be told apart.
    const alike = type === "cmll" ? 2 : 4;
    const allowed: [Neutrality, number][] = [
      ["y", 4],
      ["yz", 8],
      ["full", 24],
    ];
    const rng = seeded(63);
    for (const [neutrality, used] of allowed) {
      const seen: string[] = [];
      const offsets: number[] = [];
      for (let i = 0; i < used * 2 + 24; i++) {
        const cases = ["Pi5"] as const;
        const moves = scramble(type, { rng, cases, neutrality });
        const fitting = rotations.flatMap((rotation, r) => {
          const cube = apply(`${rotation} ${moves} ${inverse(rotation)}`);
          const state = read(type, cube);
          return state ? [{ ...state, r }] : [];
        });
        expect(fitting.map(({ name }) => name)).toEqual(
          new Array(alike).fill("Pi5"),
        );
        seen.push(fitting.map(({ r }) => r).join());
        offsets.push(fitting[0]!.offset);
      }
      expectUniform(seen, used / alike);
      expectUniform(offsets, type === "cmll" ? 4 : 1);
    }
  }, 60_000);
});

test("unknown case names are rejected, also at compile time", () => {
  // @ts-expect-error H only has four cases
  expect(() => scramble("coll", { cases: ["H5"] })).toThrow(/"H5".*H4/);
  // @ts-expect-error a name from another type
  expect(() => scramble("cll", { cases: ["27"] })).toThrow(/"27"/);
  // @ts-expect-error case names are exact
  expect(() => scramble("cmll", { cases: ["Sune"] })).toThrow(/"Sune"/);
  expect(() => scramble("cmll", { cases: [] })).toThrow(/at least one case/);
});
