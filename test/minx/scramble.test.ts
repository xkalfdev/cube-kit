import { expect, test } from "bun:test";
import { scramble } from "../../src/index";
import {
  expectFrequency,
  expectUniform,
  inFreshProcess,
  seeded,
  tally,
  times,
} from "../helpers";
import { apply, FACES, isSolved } from "./simulator";

const samples = (seed: number, n: number) => {
  const rng = seeded(seed);
  return times(n, () => scramble("minx", { rng }));
};

test("a scramble is one line of 7 rows, each closed by a turn of U that goes the way of the last D", () => {
  const row = String.raw`(R(\+\+|--) D(\+\+|--) ){4}R(\+\+|--) (D\+\+ U|D-- U')`;
  const line = new RegExp(`^${row}( ${row}){6}$`);
  expect(scramble("minx")).toMatch(line);
  for (const moves of samples(1, 500)) expect(moves).toMatch(line);
});

test("every direction is equally likely and independent of the others", () => {
  const n = 5000;
  const clockwise = Array.from({ length: 70 }, () => 0);
  const rows = new Map<string, number>();
  const starts = new Map<string, number>();
  for (const moves of samples(2, n)) {
    const signs = moves.replace(/[^+-]/g, "").replace(/(.)\1/g, "$1");
    expect(signs).toHaveLength(70);
    [...signs].forEach((sign, i) => {
      if (sign === "+") clockwise[i]!++;
    });
    const parts = signs.match(/.{10}/g)!;
    for (const part of parts) tally(rows, part);
    // One move of each row, which would show rows that depend on each other.
    tally(starts, parts.map((part) => part[0]).join(""));
  }
  for (const seen of clockwise) expectFrequency(seen, n, 1 / 2);
  expectUniform(rows, 2 ** 10);
  expectUniform(starts, 2 ** 7);
});

test("a scramble leaves the puzzle at least 2 moves from solved", () => {
  const turns = FACES.flatMap((f) => [f, `${f}'`, `${f}2`, `${f}2'`]);
  for (const moves of samples(3, 200)) {
    const minx = apply(moves);
    expect(isSolved(minx)).toBe(false);
    for (const move of turns) expect(isSolved(apply(move, minx))).toBe(false);
  }
});

test("the same seed gives the same scrambles", () => {
  expect(samples(4, 5)).toEqual(samples(4, 5));
  expect(new Set(samples(4, 5)).size).toBe(5);
});

test("rng is the only option", () => {
  // @ts-expect-error other options are also rejected at compile time
  expect(() => scramble("minx", { neutrality: "full" })).toThrow(
    'Unsupported option "neutrality"',
  );
});

test("no tables are built, neither for this puzzle nor for others", () => {
  expect(
    inFreshProcess(
      `cubeKit.scramble("minx", { rng: Math.random }); return bytes();`,
    ),
  ).toBe(0);
});
