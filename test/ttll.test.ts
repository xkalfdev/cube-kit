import { describe, expect, test } from "bun:test";
import { scramble, scramblers, ttllCases } from "../src/index";
import { FACE_TURNS, hasRedundantTurn, scripted, seeded } from "./helpers";
import { sameCase, viewOf } from "./last-layer";
import { apply, fingerprint, pieces, SOLVED, type Cube } from "./simulator";

const AUF = ["", "U", "U2", "U'"];
const SOLVED_UP_TO_AUF = AUF.map((turn) => fingerprint(apply(turn)));

/**
 * The pieces in the U layer clockwise from the front right corner, with the slot's corner (4) and what is in the
 * slot, and the edges clockwise from the right one. Only for cubes as in the definition of TTLL.
 */
interface State {
  corners: number[];
  slot: number;
  edges: number[];
}

const text = ({ corners, slot, edges }: State) =>
  `${corners.join("")}${slot} ${edges.join("")}`;

/** The state of a cube, or an error if it isn't as TTLL is defined. */
function stateOf(cube: Cube): State {
  const [corners, edges] = [pieces(cube, "corner"), pieces(cube, "edge")];
  for (const { orientation } of [...corners, ...edges])
    expect(orientation).toBe(0);
  const numbers = (list: typeof corners) => list.map(({ piece }) => piece);
  // Position 4 is the slot. Beyond it, and below the U edges, everything is solved.
  expect(numbers(corners).slice(5)).toEqual([5, 6, 7]);
  expect(numbers(edges).slice(4)).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
  const [slot = 4] = numbers(corners).slice(4);
  expect(slot).not.toBe(4);
  return {
    corners: numbers(corners).slice(0, 4),
    slot,
    edges: numbers(edges).slice(0, 4),
  };
}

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

/** Every state that fits the definition. */
const ALL_STATES = permutations([0, 1, 2, 3, 4]).flatMap((corners) =>
  corners[4] === 4
    ? []
    : permutations([0, 1, 2, 3])
        .filter((edges) => isOdd(edges) === isOdd(corners))
        .map((edges) => ({
          corners: corners.slice(0, 4),
          slot: corners[4]!,
          edges,
        })),
);

/** The state after a turn of U, and the one if U had been turned before everything else. */
const turnAfter = ({ corners, slot, edges }: State): State => ({
  corners: [corners[3]!, ...corners.slice(0, 3)],
  slot,
  edges: [edges[3]!, ...edges.slice(0, 3)],
});
const turnBefore = ({ corners, slot, edges }: State): State => {
  const next = (piece: number) => (piece === 4 ? 4 : (piece + 1) % 4);
  return {
    corners: corners.map(next),
    slot: next(slot),
    edges: edges.map(next),
  };
};

/** The digits of the numbering that `TtllCaseName` documents. */
function orderOf(state: State): string {
  while (state.corners[0] !== 4) state = turnAfter(state);
  const digits = (list: number[]) =>
    list.map((piece) => (piece - state.slot + 4) % 4).join("");
  return `${digits(state.corners.slice(1))} ${digits(state.edges)}`;
}
const ORDERS = [...new Set(ALL_STATES.map(orderOf))].sort();
const documentedName = (state: State) =>
  `${ORDERS.indexOf(orderOf(state)) + 1}`;

test("the definition of TTLL gives 1,152 states in 72 cases of 16", () => {
  // This checks the oracle that the other tests use.
  expect(ALL_STATES).toHaveLength(1152);
  const seen = new Set<string>();
  const sizes: number[] = [];
  for (const state of ALL_STATES) {
    if (seen.has(text(state))) continue;
    const states = new Set<string>();
    let current = state;
    for (let i = 0; i < 16; i++) {
      states.add(text(current));
      // All of them keep the documented number.
      expect(orderOf(current)).toBe(orderOf(state));
      current = turnAfter(i % 4 === 3 ? turnBefore(current) : current);
    }
    states.forEach((member) => seen.add(member));
    sizes.push(states.size);
  }
  expect(sizes).toEqual(new Array(72).fill(16));
  expect([ORDERS[0], ORDERS.at(-1)]).toEqual(["123 0132", "321 3210"]);
});

describe("TTLL case data", () => {
  test("has 72 numbered cases of equal weight, all different", () => {
    expect(ttllCases.map(({ name }) => String(name))).toEqual(
      Array.from({ length: 72 }, (_, i) => `${i + 1}`),
    );
    for (const { weight } of ttllCases) expect(weight).toBe(4);
    const views = ttllCases.map(({ diagram }) => sameCase(diagram));
    for (const same of views) expect(same.size).toBe(16);
    expect(new Set(views.flatMap((same) => [...same])).size).toBe(1152);
  });

  test("diagrams show the slot's corner at the front right, cross colour up", () => {
    for (const { diagram } of ttllCases)
      // Top of the front right corner, then its F and R side.
      expect([8, 11, 12].map((i) => diagram[i])).toEqual(["U", "L", "F"]);
  });

  test("the scramblers record lists the cases", () => {
    expect(scramblers.ttll.cases).toBe(ttllCases);
  });
});

describe("requesting a TTLL case", () => {
  test("gives that case as documented and drawn, from every angle", () => {
    const rng = seeded(80);
    const angles = new Set<string>();
    for (const { name, diagram } of ttllCases) {
      const same = sameCase(diagram);
      for (let i = 0; i < 6; i++) {
        const moves = scramble("ttll", { cases: [name], rng });
        expect(moves).toMatch(FACE_TURNS);
        expect(moves.split(" ").length).toBeWithin(2, 22);
        expect(hasRedundantTurn(moves)).toBe(false);
        const cube = apply(moves);
        const state = stateOf(cube);
        expect(documentedName(state)).toBe(name);
        expect(same).toContain(viewOf(cube));
        angles.add(`${state.corners.indexOf(4)} ${state.slot}`);
      }
    }
    expect(angles.size).toBe(16);
  });

  test("a well-known algorithm and its inverse solve the cases they are for", () => {
    const algorithm = "R2 U R2 U R2 U2 R2";
    const inverse = "R2 U2 R2 U' R2 U' R2";
    const rng = seeded(81);
    for (const [solves, undone] of [
      [algorithm, inverse],
      [inverse, algorithm],
    ] as const) {
      const name = documentedName(stateOf(apply(undone)));
      const { name: known } = ttllCases.find((c) => c.name === name)!;
      const states = new Set<string>();
      for (let i = 0; i < 120; i++) {
        const cube = apply(scramble("ttll", { cases: [known], rng }));
        states.add(fingerprint(cube));
        const solved = AUF.some((turn) =>
          SOLVED_UP_TO_AUF.includes(
            fingerprint(apply(`${turn} ${solves}`, cube)),
          ),
        );
        expect(solved).toBe(true);
      }
      expect(states.size).toBe(16);
    }
  });
});

test("without cases, TTLL gives every case equally", () => {
  // The first draw picks the case, so going through its whole range in even steps gives exact counts.
  const rest = seeded(82);
  const names = Array.from({ length: 288 }, (_, i) =>
    documentedName(
      stateOf(
        apply(scramble("ttll", { rng: scripted([(i + 0.5) / 288], rest) })),
      ),
    ),
  );
  for (const { name } of ttllCases)
    expect(names.filter((n) => n === name)).toHaveLength(4);
});

test("neutrality puts TTLL on other colours", () => {
  const rng = seeded(83);
  const cross = new Set(
    Array.from({ length: 40 }, () => {
      const moves = scramble("ttll", {
        cases: ["1"],
        neutrality: "full",
        rng,
      });
      expect(fingerprint(apply(moves))).not.toBe(fingerprint(SOLVED));
      const fitting = ["", "z2", "z", "z'", "x", "x'"].filter((tilt) => {
        const cube = apply(`${tilt} ${moves} ${tilt} ${tilt} ${tilt}`);
        return pieces(cube, "edge")
          .slice(4)
          .every((p, i) => p.piece === i + 4 && p.orientation === 0);
      });
      expect(fitting).toHaveLength(1);
      return fitting[0]!;
    }),
  );
  expect(cross.size).toBe(6);
});

test("a case that doesn't exist fails at compile time and throws", () => {
  // @ts-expect-error there are 72
  expect(() => scramble("ttll", { cases: ["73"] })).toThrow(/"73"/);
  // @ts-expect-error a ZBLL name
  expect(() => scramble("ttll", { cases: ["Sune 1"] })).toThrow(/"Sune 1"/);
  expect(() => scramble("ttll", { cases: [] })).toThrow(/at least one case/);
});
