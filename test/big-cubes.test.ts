import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { box } from "./box-simulator";
import {
  count,
  expectUniform,
  inFreshProcess,
  seeded,
  tally,
  times,
} from "./helpers";

const FACES = [..."URFDLB"];
const single = FACES;
const double = FACES.map((face) => `${face}w`);
const triple = FACES.map((face) => `3${face}w`);
const four = FACES.map((face) => `4${face}w`);

/** About which axis a move turns. */
const axisOf = (move: string) =>
  ["RL", "UD", "FB"].find((faces) => [...faces].some((f) => move.includes(f)));

/** Splits moves into runs about one axis, which are the only ones that commute. */
function runsOf(moves: string[]): string[][] {
  const runs: string[][] = [];
  for (const move of moves) {
    const last = runs.at(-1);
    if (last && axisOf(last[0]!) === axisOf(move)) last.push(move);
    else runs.push([move]);
  }
  return runs;
}

/** The fewest moves that do the same as a run about one axis, up to a rotation of the whole cube. */
function shortest(run: string[], layers: number): number {
  /** Clockwise quarter turns of each layer, seen from the side of R, U or F. */
  const turned = new Array<number>(layers).fill(0);
  for (const move of run) {
    const [, n, face = "", wide, suffix] = /^(\d*)(.)(w?)(.?)$/.exec(move)!;
    const width = n ? Number(n) : wide ? 2 : 1;
    const quarters = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;
    for (let i = 0; i < width; i++)
      if ("RUF".includes(face)) turned[i]! += quarters;
      else turned[layers - 1 - i]! -= quarters;
  }
  // A move changes how two neighbouring layers are turned relative to each other in one place only.
  return turned.slice(1).filter((t, i) => (t - turned[i]!) % 4 !== 0).length;
}

describe.each([
  ["555", 5, 60, [...single, ...double]],
  // Turning three layers from the left is turning the other three from the right, so only one is used.
  ["666", 6, 80, [...single, ...double, "3Uw", "3Rw", "3Fw"]],
  ["777", 7, 100, [...single, ...double, ...triple]],
  ["888", 8, 120, [...single, ...double, ...triple, "4Uw", "4Rw", "4Fw"]],
  ["999", 9, 120, [...single, ...double, ...triple, ...four]],
  [
    ...(["101010", 10, 120] as const),
    [...single, ...double, ...triple, ...four, "5Uw", "5Rw", "5Fw"],
  ],
  [
    ...(["111111", 11, 120] as const),
    [...single, ...double, ...triple, ...four, ...FACES.map((f) => `5${f}w`)],
  ],
] as const)("scramble('%s')", (type, layers, length, blocks) => {
  const known = blocks.flatMap((block) => [block, `${block}2`, `${block}'`]);
  let scrambles: string[][];
  beforeAll(() => {
    const rng = seeded(layers);
    // Larger cubes have more pairs of moves to count.
    scrambles = times(layers > 7 ? 6000 : 1500, () =>
      scramble(type, { rng }).split(" "),
    );
  });

  test(`is ${length} moves in WCA notation`, () => {
    for (const moves of scrambles) expect(moves).toHaveLength(length);
    expect([...new Set(scrambles.flat())].sort()).toEqual([...known].sort());
  });

  test("only moves about one axis commute", () => {
    const { apply } = box(layers);
    for (const a of known)
      for (const b of known)
        expect(Bun.deepEquals(apply(`${a} ${b}`), apply(`${b} ${a}`))).toBe(
          axisOf(a) === axisOf(b),
        );
  });

  test("no commuting moves cancel or merge", () => {
    for (const run of scrambles.flatMap(runsOf))
      expect(shortest(run, layers)).toBe(run.length);
  });

  test("all moves are equally common", () => {
    expectUniform(count(scrambles.flat()), known.length);
  });

  test("after any move, all others that aren't redundant are equally likely", () => {
    // Pairs whose first move isn't limited by the one before. Both orders of commuting moves count.
    const pairs = new Map<string, number>();
    for (const moves of scrambles)
      moves.slice(1).forEach((move, i) => {
        const before = moves[i - 1];
        if (before === undefined || axisOf(before) !== axisOf(moves[i]!))
          tally(pairs, `${moves[i]} ${move}`);
      });
    // Not the three turns of the same layers.
    expectUniform(pairs, known.length * (known.length - 3));
  });

  test("takes at least two moves to solve", () => {
    const { apply, isSolved } = box(layers);
    for (const moves of scrambles.slice(0, 50)) {
      const state = apply(moves.join(" "));
      expect(isSolved(state)).toBe(false);
      for (const move of known)
        expect(isSolved(apply(move, state))).toBe(false);
    }
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const from = (seed: number) => scramble(type, { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
  });

  test("takes no option but rng", () => {
    // @ts-expect-error also rejected at compile time
    expect(() => scramble(type, { cases: ["T"] })).toThrow(/"cases".*rng/);
  });
});

describe.each([
  ["233", 2, 25, ["U"]],
  ["334", 4, 40, ["U", "Uw", "D"]],
  ["335", 5, 40, ["U", "Uw", "D", "Dw"]],
  ["336", 6, 40, ["U", "Uw", "3Uw", "D", "Dw"]],
  ["337", 7, 40, ["U", "Uw", "3Uw", "D", "Dw", "3Dw"]],
] as const)("scramble('%s')", (type, height, length, blocks) => {
  const known = [
    ...blocks.flatMap((block) => [block, `${block}2`, `${block}'`]),
    ...["R2", "L2", "F2", "B2"],
  ];
  const { apply, isSolved } = box(3, height, 3);
  let scrambles: string[][];
  beforeAll(() => {
    const rng = seeded(height);
    scrambles = times(10_000, () => scramble(type, { rng }).split(" "));
  });

  test(`is ${length} moves that keep the shape, and all of those appear`, () => {
    for (const moves of scrambles) expect(moves).toHaveLength(length);
    expect([...new Set(scrambles.flat())].sort()).toEqual([...known].sort());
    // The simulator throws on a move that would change the shape.
    for (const move of known) expect(isSolved(apply(move))).toBe(false);
  });

  test("only moves about one axis commute, and no such moves cancel or merge", () => {
    for (const a of known)
      for (const b of known)
        expect(Bun.deepEquals(apply(`${a} ${b}`), apply(`${b} ${a}`))).toBe(
          axisOf(a) === axisOf(b),
        );
    for (const run of scrambles.flatMap(runsOf))
      expect(shortest(run, /[UD]/.test(run[0]!) ? height : 3)).toBe(run.length);
  });

  test("the first move is any move, and each next one any that isn't redundant", () => {
    expectUniform(count(scrambles.map(([first]) => first)), known.length);
    const blockOf = (move: string) => move.replace(/[2']$/, "");
    const next = new Map<string, Map<string, number>>();
    for (const [first, second] of scrambles) {
      if (!next.has(first!)) next.set(first!, new Map());
      tally(next.get(first!)!, second!);
    }
    for (const [first, seconds] of next)
      expectUniform(
        seconds,
        known.filter((move) => blockOf(move) !== blockOf(first)).length,
      );
  });

  test("all moves are about equally common", () => {
    // Not exactly: what is redundant leaves fewer choices after some moves than after others.
    const seen = count(scrambles.flat());
    for (const n of seen.values()) {
      const ratio = (n * known.length) / (scrambles.length * length);
      expect(ratio).toBeGreaterThan(0.7);
      expect(ratio).toBeLessThan(1.5);
    }
  });

  test("takes at least two moves to solve", () => {
    for (const moves of scrambles.slice(0, 200)) {
      const state = apply(moves.join(" "));
      expect(isSolved(state)).toBe(false);
      for (const move of known)
        expect(isSolved(apply(move, state))).toBe(false);
    }
  });

  test("the same seed gives the same scramble, and takes no option but rng", () => {
    const from = (seed: number) => scramble(type, { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
    // @ts-expect-error also rejected at compile time
    expect(() => scramble(type, { cases: ["T"] })).toThrow(/"cases".*rng/);
  });
});

test("big cubes and cuboids build no tables, not even those of the 3x3x3", () => {
  const bytes = inFreshProcess(`
    for (const type of ["555", "666", "777", "888", "999", "101010", "111111", "233", "334", "335", "336", "337"]) cubeKit.scramble(type, { rng: Math.random });
    return bytes();
  `);
  expect(bytes).toBe(0);
});
