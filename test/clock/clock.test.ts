import { describe, expect, test } from "bun:test";
import { scramble } from "../../src/index";
import {
  expectUniform,
  inFreshProcess,
  scripted,
  seeded,
  tally,
  times,
} from "../helpers";
import { apply, DIALS, INDEPENDENT } from "./simulator";

const mod12 = (n: number) => ((n % 12) + 12) % 12;
const independent = (state: number[]) => INDEPENDENT.map((i) => state[i]!);

/** What each dial shows, as `front` and `back` in reading order, both seen from their own side. */
function faces(moves: string) {
  const state = apply(moves);
  const hour = (side: string, x: number, y: number) =>
    state[DIALS.findIndex((d) => d.side === side && d.x === x && d.y === y)]!;
  const rows = (side: string, columns: number[]) =>
    [1, 0, -1].map((y) => columns.map((x) => hour(side, x, y)));
  return { front: rows("front", [-1, 0, 1]), back: rows("back", [1, 0, -1]) };
}
const blank = [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
];

describe("the simulator", () => {
  test("turns the dials around the pins that are up, and the corners behind them the other way", () => {
    expect(faces("UR1+")).toEqual({
      front: [
        [0, 1, 1],
        [0, 1, 1],
        [0, 0, 0],
      ],
      back: [
        [11, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
    });
    expect(faces("D2-")).toEqual({
      front: [
        [0, 0, 0],
        [10, 10, 10],
        [10, 10, 10],
      ],
      back: [
        [0, 0, 0],
        [0, 0, 0],
        [2, 0, 2],
      ],
    });
    expect(faces("y2 L1+")).toEqual({
      front: [
        [0, 0, 11],
        [0, 0, 0],
        [0, 0, 11],
      ],
      back: [
        [1, 1, 0],
        [1, 1, 0],
        [1, 1, 0],
      ],
    });
  });

  test("cancels corners when both sides turn alike", () => {
    const cross = [
      [0, 1, 0],
      [1, 1, 1],
      [0, 1, 0],
    ];
    expect(faces("ALL1+ y2 ALL1+")).toEqual({ front: cross, back: cross });
  });

  test("is back to the start after 12 hours, or a turn and its inverse", () => {
    for (const pins of ["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"]) {
      const solved = { front: blank, back: blank };
      expect(faces(`${pins}6+ ${pins}6+`)).toEqual(solved);
      expect(faces(`${pins}5+ y2 y2 ${pins}5-`)).toEqual(solved);
      expect(faces(`${pins}5+`)).not.toEqual(solved);
    }
  });

  test("needs a pin to be up", () => {
    expect(() => apply("3+")).toThrow();
    expect(() => apply("UR y2 3+")).toThrow();
    expect(() => apply("X3+")).toThrow();
  });
});

/** The moves of a scramble with their hours clockwise, in the order they are written. */
const hoursOf = (moves: string): number[] =>
  moves
    .split(" ")
    .filter((move) => move !== "y2")
    .map((move) =>
      mod12(
        parseInt(move.replace(/^[A-Z]+/, "")) * (move.endsWith("-") ? -1 : 1),
      ),
    );

/** The state after one hour of each move of a scramble on its own */
function effects(moves: string): number[][] {
  const [front = [], back = []] = moves
    .split(" y2 ")
    .map((side) => side.split(" ").map((move) => move.replace(/\d+.$/, "1+")));
  return [...front, ...back.map((move) => `y2 ${move}`)].map((move) =>
    independent(apply(move)),
  );
}

/** Rows times rows, mod 12. */
const multiply = (a: number[][], b: number[][]): number[][] =>
  a.map((row) =>
    b[0]!.map((_, j) =>
      mod12(row.reduce((sum, value, k) => sum + value * b[k]![j]!, 0)),
    ),
  );
const range = (n: number) => [...Array(n).keys()];
const identity = (n: number) =>
  range(n).map((i) => range(n).map((j) => (i === j ? 1 : 0)));

/** The inverse of a square matrix mod 12. If there is none, the result isn't one either: check it. */
function invert(matrix: number[][]): number[][] {
  const n = matrix.length;
  const rows = matrix.map((row, i) => [...row, ...identity(n)[i]!]);
  const subtract = (to: number, from: number, factor: number) => {
    rows[to] = rows[to]!.map((v, k) => mod12(v - factor * rows[from]![k]!));
  };
  for (let c = 0; c < n; c++) {
    // Euclid's algorithm on whole rows, since not every number can be divided by mod 12.
    for (let r = c + 1; r < n; r++)
      while (rows[r]![c]) {
        subtract(c, r, Math.floor(rows[c]![c]! / rows[r]![c]!));
        [rows[c], rows[r]] = [rows[r]!, rows[c]!];
      }
    // 1, 5, 7 and 11 are their own inverses. Nothing else has one.
    const pivot = rows[c]![c]!;
    rows[c] = rows[c]!.map((v) => mod12(v * pivot));
    for (let r = 0; r < c; r++) subtract(r, c, rows[r]![c]!);
  }
  return rows.map((row) => row.slice(n));
}

/** Row i has the state after one hour of move i. */
const MAP = effects(scramble("clock", { rng: seeded(1) }));
const INVERSE = invert(MAP);

/** A random source whose first draws lead to `state`, given by its independent dials. */
const leadingTo = (state: number[], seed: number) =>
  scripted(
    multiply([state], INVERSE)[0]!.map((hours) => (hours + 0.5) / 12),
    seeded(seed),
  );

describe("clock", () => {
  const rng = seeded(20);
  const scrambles = times(10_000, () => scramble("clock", { rng }));
  const states = scrambles.map(apply);

  test("is nine turns, y2 and five turns, each by at most six hours", () => {
    const hours = "([0-6]\\+|[1-5]-)";
    const turns = (pins: string) =>
      pins
        .split(" ")
        .map((pin) => pin + hours)
        .join(" ");
    const notation = new RegExp(
      `^${turns("UR DR DL UL U R D L ALL")} y2 ${turns("U R D L ALL")}$`,
    );
    for (const moves of scrambles) expect(moves).toMatch(notation);
  });

  test("its turns reach every state in exactly one way", () => {
    expect(MAP.length).toBe(14);
    expect(INDEPENDENT.length).toBe(14);
    // An inverse on both sides makes the map from hours to independent dials one to one and onto.
    expect(multiply(MAP, INVERSE)).toEqual(identity(14));
    expect(multiply(INVERSE, MAP)).toEqual(identity(14));
    // That it is a linear map: a whole scramble is the sum of its turns.
    for (const [i, moves] of scrambles.slice(0, 500).entries())
      expect(multiply([hoursOf(moves)], MAP)[0]!).toEqual(
        independent(states[i]!),
      );
  });

  test("every position of every dial is equally likely", () => {
    for (const dial of DIALS.keys()) {
      const seen = new Map<string, number>();
      for (const state of states) tally(seen, state[dial]!);
      expectUniform(seen, 12);
    }
  });

  test("the independent dials are independent of each other", () => {
    for (const a of INDEPENDENT)
      for (const b of INDEPENDENT.filter((b) => b > a)) {
        const seen = new Map<string, number>();
        for (const state of states) tally(seen, state[a]! * 12 + state[b]!);
        expectUniform(seen, 144);
      }
  });

  test("states that are solved or one turn from it are drawn again", () => {
    const corners = ["UR", "DR", "DL", "UL"];
    const pinSets = range(15).map((i) =>
      corners.filter((_, pin) => (i + 1) & (1 << pin)).join(" "),
    );
    const easy = ["", "y2 "].flatMap((side) =>
      pinSets.flatMap((pins) =>
        range(12).map((hours) => `${side}${pins} ${hours}+`),
      ),
    );
    for (const [i, moves] of easy.entries()) {
      const state = independent(apply(moves));
      const drawn = apply(scramble("clock", { rng: leadingTo(state, i) }));
      expect(independent(drawn)).not.toEqual(state);
    }
  });

  test("states two turns from solved are kept", () => {
    for (const moves of [
      "UR1+ DL1+",
      "UR DL 1+ UR1+",
      "U1+ y2 U1+",
      "ALL1+ y2 ALL1+",
      "ALL6+ UL6+",
    ]) {
      const state = independent(apply(moves));
      const drawn = apply(scramble("clock", { rng: leadingTo(state, 5) }));
      expect(independent(drawn)).toEqual(state);
    }
  });

  test("the same seed gives the same scramble", () => {
    expect(scramble("clock", { rng: seeded(7) })).toBe(
      scramble("clock", { rng: seeded(7) }),
    );
  });

  test("takes no option but rng", () => {
    // @ts-expect-error also rejected at compile time
    expect(() => scramble("clock", { length: 3 })).toThrow(/"length"/);
  });

  test("builds no tables, for itself or another puzzle", () => {
    const bytes = inFreshProcess(
      `cubeKit.scramble("clock", { rng: Math.random }); return bytes();`,
    );
    expect(bytes).toBe(0);
  });
});
