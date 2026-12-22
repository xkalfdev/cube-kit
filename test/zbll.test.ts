import { describe, expect, test } from "bun:test";
import {
  ollCases,
  pllCases,
  scramble,
  scramblers,
  zbllCases,
  type Neutrality,
  type ZbllCaseName,
} from "../src/index";
import { PLL_ALGORITHMS } from "./algorithms";
import { FACE_TURNS, hasRedundantTurn, scripted, seeded } from "./helpers";
import { reachable, sameCase, viewMove, viewOf } from "./last-layer";
import { apply, fingerprint, pieces, SOLVED, type Cube } from "./simulator";

const AUF = ["", "U", "U2", "U'"];
const SOLVED_UP_TO_AUF = AUF.map((turn) => fingerprint(apply(turn)));
const SOLVED_VIEW = viewOf(SOLVED);

/** All last layers with oriented edges: what these algorithms, which keep the edges oriented, lead to. */
const ALL_VIEWS = reachable(
  SOLVED_VIEW,
  ["U", "R U R' U R U2 R'", "R U R' U' R' F R2 U' R' U' R U R' F'"].map(
    viewMove,
  ),
);

/** The same, grouped into cases by turning U before and after. */
const CLASSES: Set<string>[] = [];
const classOf = new Map<string, Set<string>>();
for (const view of ALL_VIEWS) {
  if (classOf.has(view)) continue;
  const views = sameCase(view);
  CLASSES.push(views);
  for (const member of views) classOf.set(member, views);
}

const nameOf = new Map(
  zbllCases.map(({ name, diagram }) => [classOf.get(diagram), name] as const),
);
/** The case in the U layer. */
const caseOn = (cube: Cube) => nameOf.get(classOf.get(viewOf(cube)));

/** Whether everything below the U layer is solved. */
const isF2lSolved = (cube: Cube): boolean =>
  (["corner", "edge"] as const).every((kind) =>
    pieces(cube, kind)
      .slice(4)
      .every((p, i) => p.piece === i + 4 && p.orientation === 0),
  );

/** Whether all of one layer is solved. */
const isLayerSolved = (cube: Cube, layer: "U" | "D" = "U"): boolean =>
  (["corner", "edge"] as const).every((kind) => {
    const from = layer === "U" ? 0 : 4;
    return pieces(cube, kind)
      .slice(from, from + 4)
      .every((p, i) => p.piece === i + from && p.orientation === 0);
  });

const isMiddleSolved = (cube: Cube): boolean =>
  pieces(cube, "edge")
    .slice(8)
    .every((p, i) => p.piece === i + 8 && p.orientation === 0);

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

/** A view with only the last-layer colour, as in OLL diagrams. */
const orientationOf = (view: string) => view.replace(/[^D]/g, "G");

/** The OLL case that shows the corner twists of each set. */
const SETS = {
  ...{ Sune: "27", "Anti-Sune": "26", Pi: "22", H: "21" },
  ...{ U: "23", T: "24", L: "25" },
} as const;

/**
 * Well-known public algorithms and the names of the cases they solve. The names are written out so that a change
 * of the numbering is noticed.
 */
const ALGORITHMS: [algorithm: string, name: ZbllCaseName][] = [
  ["R U R' U R U2 R'", "Sune 6"],
  ["R' U2 R U R' U R", "Sune 8"],
  ["R U2 R' U' R U' R'", "Anti-Sune 3"],
  ["R' U' R U' R' U2 R", "Anti-Sune 7"],
  ["R U2 R2 U' R2 U' R2 U2 R", "Pi 8"],
  ["R U R' U R U' R' U R U2 R'", "H 2"],
  ["F R U R' U' R U R' U' R U R' U' F'", "H 40"],
  ["R' U' R U' R' U2 R2 U R' U R U2 R'", "U 4"],
  ["R2 D' R U2 R' D R U2 R", "U 29"],
  ["R2 D R' U2 R D' R' U2 R'", "U 37"],
  ["R U R' U R U2 R' L' U' L U' L' U2 L", "T 1"],
  ["Rw U R' U' Rw' F R F'", "T 49"],
  ["F' Rw U R' U' Rw' F R", "L 29"],
  ["F R' F' Rw U R U' Rw'", "L 57"],
  [PLL_ALGORITHMS.T, "T"],
  [PLL_ALGORITHMS.Ua, "Ua"],
];

const inverse = (moves: string): string =>
  moves
    .split(" ")
    .reverse()
    .map((move) =>
      move.endsWith("'")
        ? move.slice(0, -1)
        : move.endsWith("2")
          ? move
          : `${move}'`,
    )
    .join(" ");

const isSolvedBy = (algorithm: string, cube: Cube): boolean =>
  AUF.some((turn) =>
    SOLVED_UP_TO_AUF.includes(fingerprint(apply(`${turn} ${algorithm}`, cube))),
  );

/** The corner set in a name, or nothing for a PLL name. */
const setOf = (name: string) =>
  Object.keys(SETS).find((set) => name.startsWith(`${set} `));

const permutations = (items: number[]): number[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((first) =>
        permutations(items.filter((i) => i !== first)).map((rest) => [
          first,
          ...rest,
        ]),
      );
const isOdd = (perm: number[]) =>
  perm.flatMap((a, i) => perm.slice(i).filter((b) => b < a)).length % 2 === 1;

/** Every legal order of the pieces in a set, in the digits and the order that `ZbllCaseName` documents. */
const ORDERS = permutations([1, 2, 3]).flatMap((three) =>
  permutations([0, 1, 2, 3])
    .filter((edges) => isOdd(three) === isOdd(edges))
    .map((edges) => `0${three.join("")} ${edges.join("")}`),
);

/** The digits of a cube held as it is, or half a turn round if `offset` is 2. */
function orderOf(cube: Cube, offset = 0): string {
  const homes = (kind: "corner" | "edge") =>
    [0, 1, 2, 3].map((i) => pieces(cube, kind)[(i + offset) % 4]!.piece);
  const [first = 0] = homes("corner");
  return (["corner", "edge"] as const)
    .map((kind) => homes(kind).map((home) => (home - first + 4) % 4))
    .map((digits) => digits.join(""))
    .join(" ");
}

/** The orders that number H, which leaves out those that come earlier from the other side. */
const H_ORDERS = ORDERS.filter((order) => {
  const digits = order.split(" ").map((part) => [...part].map(Number));
  const first = digits[0]![2]!;
  const other = digits.map((part) =>
    [2, 3, 0, 1].map((i) => (part[i]! - first + 4) % 4).join(""),
  );
  return other.join(" ") >= order;
});

/** The name that the documented numbering gives a cube, read off the simulator only. */
function documentedName(cube: Cube): string | undefined {
  for (const [set, oll] of Object.entries(SETS)) {
    const { diagram } = ollCases.find(({ name }) => name === oll)!;
    const held = AUF.map((turn) => apply(turn, cube)).find(
      (c) => orientationOf(viewOf(c)) === diagram,
    );
    if (!held) continue;
    const number =
      set === "H"
        ? H_ORDERS.indexOf([orderOf(held), orderOf(held, 2)].sort()[0]!)
        : ORDERS.indexOf(orderOf(held));
    return `${set} ${number + 1}`;
  }
}

describe("ZBLL case data", () => {
  test("covers each of the 7,776 last layers with oriented edges once", () => {
    expect(ALL_VIEWS.size).toBe(7776);
    expect(CLASSES).toHaveLength(494);
    expect(zbllCases).toHaveLength(494);
    for (const { diagram } of zbllCases) expect(ALL_VIEWS).toContain(diagram);
    // Different cases have different classes, so together they are all of them.
    expect(nameOf.size).toBe(494);
  });

  test("weights are proportional to the number of states", () => {
    for (const { diagram, weight } of zbllCases)
      expect(weight).toBe(classOf.get(diagram)!.size / 4);
    expect(zbllCases.reduce((sum, { weight }) => sum + weight, 0)).toBe(1944);
  });

  test("names are unique, and numbered without gaps within each set", () => {
    const names = zbllCases.map(({ name }) => name);
    expect(new Set<string>(names).size).toBe(494);
    const upTo = (set: string, n: number) =>
      Array.from({ length: n }, (_, i) => `${set} ${i + 1}`);
    expect(names).toEqual([
      ...upTo("Sune", 72),
      ...upTo("Anti-Sune", 72),
      ...upTo("Pi", 72),
      ...upTo("H", 40),
      ...upTo("U", 72),
      ...upTo("T", 72),
      ...upTo("L", 72),
      ...pllCases.map(({ name }) => name),
    ] as ZbllCaseName[]);
  });

  test("diagrams show each set from the same angle as its OLL case", () => {
    for (const { name, diagram } of zbllCases) {
      const oll = SETS[setOf(name) as keyof typeof SETS] ?? "oriented";
      expect(orientationOf(diagram)).toBe(
        ollCases.find((c) => c.name === oll)!.diagram,
      );
    }
  });

  test("the scramblers record lists the cases", () => {
    expect(scramblers.zbll.cases).toBe(zbllCases);
    expect(scramblers.zbllx2.cases).toBe(zbllCases);
  });
});

describe("requesting a ZBLL case", () => {
  test("gives that case, numbered as documented, for all 494", () => {
    const rng = seeded(70);
    for (const { name, diagram } of zbllCases) {
      const moves = scramble("zbll", { cases: [name], rng });
      expect(moves).toMatch(FACE_TURNS);
      expect(moves.split(" ").length).toBeWithin(2, 22);
      expect(hasRedundantTurn(moves)).toBe(false);
      const cube = apply(moves);
      expect(isF2lSolved(cube)).toBe(true);
      expect(fingerprint(cube)).not.toBe(fingerprint(SOLVED));
      expect(classOf.get(viewOf(cube))).toBe(classOf.get(diagram)!);
      if (setOf(name)) expect(documentedName(cube)).toBe(name);
    }
  });

  test.each(ALGORITHMS)("%s solves %s from every angle", (algorithm, name) => {
    const rng = seeded(71);
    const views = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const cube = apply(scramble("zbll", { cases: [name], rng }));
      expect(isSolvedBy(algorithm, cube)).toBe(true);
      views.add(viewOf(cube));
    }
    expect(views).toEqual(classOf.get(viewOf(apply(inverse(algorithm))))!);
  });

  test("solved is only a turn of U, given the long way round", () => {
    const rng = seeded(72);
    for (let i = 0; i < 10; i++) {
      const moves = scramble("zbll", { cases: ["solved"], rng });
      expect(moves.split(" ").length).toBeGreaterThan(1);
      expect(SOLVED_UP_TO_AUF.slice(1)).toContain(fingerprint(apply(moves)));
    }
  });
});

/** How often each case but `solved` comes up if every weight is given one draw. */
const ONCE_PER_WEIGHT = new Map(
  zbllCases.flatMap(({ name, weight }) =>
    name === "solved" ? [] : [[name, weight] as const],
  ),
);
const TOTAL = 1943;

test("without cases, ZBLL gives all but solved by weight", () => {
  // The first draw picks the case, so going through its whole range in even steps gives exact counts.
  const rest = seeded(73);
  const names = count(
    Array.from({ length: TOTAL }, (_, i) =>
      caseOn(
        apply(scramble("zbll", { rng: scripted([(i + 0.5) / TOTAL], rest) })),
      ),
    ),
  );
  expect(names).toEqual(ONCE_PER_WEIGHT);
});

describe("zbllx2", () => {
  /** The same cube held upside down: what was done to D is now done to U. */
  const turnedOver = (moves: string) => apply(`z2 ${moves} z2`);

  test("without cases, solves the middle layer and gives each layer all but solved by weight", () => {
    const rest = seeded(74);
    const [tops, bottoms] = [[], []] as (ZbllCaseName | undefined)[][];
    for (let i = 0; i < TOTAL; i++) {
      // The first two draws pick the cases. 1943 is not a multiple of 5, so the second has its full range too.
      const draws = [i, (i * 5) % TOTAL].map((n) => (n + 0.5) / TOTAL);
      const moves = scramble("zbllx2", { rng: scripted(draws, rest) });
      expect(moves).toMatch(FACE_TURNS);
      expect(moves.split(" ").length).toBeWithin(2, 22);
      expect(hasRedundantTurn(moves)).toBe(false);
      const cube = apply(moves);
      expect(isMiddleSolved(cube)).toBe(true);
      tops!.push(caseOn(cube));
      bottoms!.push(caseOn(turnedOver(moves)));
    }
    expect(count(tops!)).toEqual(ONCE_PER_WEIGHT);
    expect(count(bottoms!)).toEqual(ONCE_PER_WEIGHT);
  }, 20_000);

  test("picks from each list on its own, by weight", () => {
    const rng = seeded(75);
    const cases = ["Sune 6", "H 1"] as const;
    const bottomCases = ["Ua", "H", "solved"] as const;
    const pairs = count(
      times(400, () => {
        const moves = scramble("zbllx2", { cases, bottomCases, rng });
        return `${caseOn(apply(moves))}/${caseOn(turnedOver(moves))}`;
      }),
    );
    // Weights 4 and 2 on top, and 4, 1 and 1 below.
    expect(pairs.size).toBe(6);
    for (const [top, p] of [
      ["Sune 6", 4 / 6],
      ["H 1", 2 / 6],
    ] as const)
      for (const [bottom, q] of [
        ["Ua", 4 / 6],
        ["H", 1 / 6],
        ["solved", 1 / 6],
      ] as const)
        expectFrequency(pairs.get(`${top}/${bottom}`)!, 400, p * q);
  });

  test("each layer is solved by its own algorithm, from angles that don't depend on each other", () => {
    const rng = seeded(76);
    const angles = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const moves = scramble("zbllx2", {
        cases: ["Sune 6"],
        bottomCases: ["Pi 8"],
        rng,
      });
      const cube = apply(moves);
      angles.add(`${viewOf(cube)} ${viewOf(turnedOver(moves))}`);
      if (i >= 20) continue;
      const done = AUF.some((turn) => {
        const top = apply(`${turn} R U R' U R U2 R'`, cube);
        return AUF.some((last) => isLayerSolved(apply(last, top)));
      });
      // The same moves done to the D layer, by turning the cube over for them.
      const doneBelow = AUF.some((turn) => {
        const bottom = apply(`z2 ${turn} R U2 R2 U' R2 U' R2 U2 R z2`, cube);
        return ["", "D", "D2", "D'"].some((last) =>
          isLayerSolved(apply(last, bottom), "D"),
        );
      });
      expect([done, doneBelow]).toEqual([true, true]);
    }
    // Of 16 * 16 combinations, 600 draws are expected to find about 232. Shared angles would give up to 64.
    expect(angles.size).toBeGreaterThan(200);
  });

  test("bottomCases doesn't follow cases, and cases doesn't follow bottomCases", () => {
    const rng = seeded(77);
    const top = times(20, () => scramble("zbllx2", { cases: ["T"], rng }));
    expect(top.every((moves) => caseOn(apply(moves)) === "T")).toBe(true);
    expect(new Set(top.map((m) => caseOn(turnedOver(m)))).size).toBeGreaterThan(
      10,
    );
    const bottom = times(20, () =>
      scramble("zbllx2", { bottomCases: ["T"], rng }),
    );
    expect(bottom.every((moves) => caseOn(turnedOver(moves)) === "T")).toBe(
      true,
    );
    expect(new Set(bottom.map((m) => caseOn(apply(m)))).size).toBeGreaterThan(
      10,
    );
  });

  test("solved can be asked for in both layers, but never gives a solved cube or a single turn", () => {
    const rng = seeded(78);
    const only = ["solved"] as const;
    for (let i = 0; i < 20; i++) {
      const moves = scramble("zbllx2", { cases: only, bottomCases: only, rng });
      expect(moves.split(" ").length).toBeGreaterThan(1);
      const cube = apply(moves);
      for (const layer of [cube, turnedOver(moves)]) {
        expect(caseOn(layer)).toBe("solved");
        expect(viewOf(layer)).not.toBe(SOLVED_VIEW);
      }
    }
  });
});

describe("options", () => {
  test("neutrality puts the cases on other colours", () => {
    const rng = seeded(79);
    // Each brings another colour to the top. For zbllx2, opposite colours have the same middle layer.
    const tilts = ["", "z2", "z", "z'", "x", "x'"];
    const colours = (type: "zbll" | "zbllx2", neutrality: Neutrality) =>
      new Set(
        times(60, () => {
          const moves = scramble(type, { neutrality, cases: ["Sune 6"], rng });
          const fitting = tilts.filter((tilt) => {
            const undo = `${tilt} ${tilt} ${tilt}`;
            const cube = apply(`${tilt} ${moves} ${undo}`);
            return (
              caseOn(cube) === "Sune 6" &&
              (type === "zbll" ? isF2lSolved(cube) : isMiddleSolved(cube))
            );
          });
          expect(fitting.length).toBeGreaterThan(0);
          return fitting[0]!;
        }),
      ).size;
    for (const type of ["zbll", "zbllx2"] as const) {
      expect(colours(type, "none")).toBe(1);
      expect(colours(type, "yz")).toBe(2);
      expect(colours(type, "full")).toBe(6);
    }
  });

  test("a name that doesn't exist fails at compile time and throws", () => {
    // @ts-expect-error there are 72
    expect(() => scramble("zbll", { cases: ["Sune 73"] })).toThrow(/"Sune 73"/);
    // @ts-expect-error numbers start at 1
    expect(() => scramble("zbll", { cases: ["Pi 0"] })).toThrow(/"Pi 0"/);
    // @ts-expect-error H has only 40
    expect(() => scramble("zbll", { cases: ["H 41"] })).toThrow(/"H 41"/);
    // @ts-expect-error not a set
    expect(() => scramble("zbllx2", { bottomCases: ["Sun 1"] })).toThrow(
      /"Sun 1"/,
    );
  });

  test("an empty list throws, naming the option", () => {
    expect(() => scramble("zbll", { cases: [] })).toThrow(/^cases must/);
    expect(() => scramble("zbllx2", { cases: [] })).toThrow(/^cases must/);
    expect(() => scramble("zbllx2", { bottomCases: [] })).toThrow(
      /^bottomCases must/,
    );
  });

  test("only zbllx2 has a second list, and it rejects other options", () => {
    // @ts-expect-error one layer
    expect(() => scramble("zbll", { bottomCases: ["T"] })).toThrow(
      /"bottomCases"/,
    );
    // @ts-expect-error misspelt
    expect(() => scramble("zbllx2", { bottomcases: ["T"] })).toThrow(
      /"bottomcases".*bottomCases/,
    );
  });
});
