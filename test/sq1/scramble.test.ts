import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../../src/index";
import {
  count,
  expectFrequency,
  expectUniform,
  inFreshProcess,
  isOdd,
  scripted,
  seeded,
  times,
} from "../helpers";
import {
  apply,
  canSlash,
  isCorner,
  keyOf,
  orderOf,
  PIECES,
  slash,
  SOLVED,
  turn,
  turnsFrom,
  within,
  type Puzzle,
} from "./simulator";

/** The draws that make the package pick this state: a Fisher-Yates shuffle from the end, then the middle layer. */
function drawsFor(puzzle: Puzzle): number[] {
  const pieces = PIECES.map((_, i) => i);
  const target = orderOf(puzzle);
  const draws: number[] = [];
  for (let i = 15; i > 0; i--) {
    const j = pieces.indexOf(target[i]!);
    draws.push((j + 0.5) / (i + 1));
    [pieces[i], pieces[j]] = [pieces[j]!, pieces[i]!];
  }
  return [...draws, puzzle.flipped ? 0.75 : 0.25];
}

describe("scramble('sq1')", () => {
  const samples = 1200;
  let scrambles: string[];
  let puzzles: Puzzle[];
  let nearSolved: Set<string>;
  beforeAll(() => {
    const rng = seeded(19);
    scrambles = times(samples, () => scramble("sq1", { rng }));
    // Throws if a `/` isn't possible.
    puzzles = scrambles.map((moves) => apply(moves));
    nearSolved = within(SOLVED, 6);
  }, 60_000);

  /** Whether 10 moves can solve it: then some state is at most 4 moves from here and 6 from solved. */
  const isTooEasy = (puzzle: Puzzle) =>
    !within(puzzle, 4).isDisjointFrom(nearSolved);

  test("is turns from -5 to 6, never (0,0), with a / between two of them", () => {
    const amount = "(-[1-5]|[0-6])";
    const move = `\\((?!0,0\\))${amount},${amount}\\)`;
    const valid = new RegExp(`^(${move} )?/( ${move} /)*( ${move})?$`);
    for (const moves of scrambles) expect(moves).toMatch(valid);
  });

  test("ends where / is possible, with a length that solvers usually find", () => {
    expect(puzzles.every(canSlash)).toBe(true);
    for (const moves of scrambles) {
      const length = moves.split(" ").length;
      expect(length).toBeGreaterThanOrEqual(11);
      expect(length).toBeLessThanOrEqual(31);
    }
  });

  test("needs at least 11 moves", () => {
    for (const puzzle of puzzles.slice(0, 100))
      expect(isTooEasy(puzzle)).toBe(false);
  });

  test("leaves out states that 10 moves can solve, and only those", () => {
    const rng = seeded(7);
    /** A state after this many random moves. */
    const walk = (moves: number, startWithSlash: boolean): Puzzle => {
      let puzzle = SOLVED;
      for (let i = 0; i < moves; i++) {
        if ((i % 2 === 0) === startWithSlash) puzzle = slash(puzzle);
        else {
          const turns = turnsFrom(puzzle);
          puzzle = turn(puzzle, ...turns[Math.floor(rng() * turns.length)]!);
        }
      }
      return puzzle;
    };
    let kept = 0;
    for (const moves of [
      0, 1, 2, 5, 9, 10, 10, 10, 11, 11, 11, 11, 11, 11, 11, 12, 12, 12,
    ])
      for (const startWithSlash of [true, false]) {
        const puzzle = walk(moves, startWithSlash);
        const given = apply(
          scramble("sq1", { rng: scripted(drawsFor(puzzle), rng) }),
        );
        const tooEasy = isTooEasy(puzzle);
        if (moves <= 10) expect(tooEasy).toBe(true);
        expect(keyOf(given) === keyOf(puzzle)).toBe(!tooEasy);
        if (!tooEasy) kept++;
      }
    expect(kept).toBeGreaterThanOrEqual(8);
  });

  test("gives each shape in proportion to its number of states", () => {
    // All ways to lay out 8 corners and 8 edges so that each half of a layer is filled exactly. Each has as many states.
    const halves = (width: number): string[] =>
      width === 0
        ? [""]
        : [
            ...halves(width - 1).map((rest) => `e${rest}`),
            ...(width > 1 ? halves(width - 2).map((rest) => `C${rest}`) : []),
          ];
    const corners = (shape: string) => shape.split("C").length - 1;
    const layers = halves(6).flatMap((a) => halves(6).map((b) => a + b));
    const shapes = layers.flatMap((top) =>
      layers
        .filter((bottom) => corners(top + bottom) === 8)
        .map((bottom) => top + bottom),
    );
    expect(shapes.length).toBe(3678);

    const seen = puzzles.map((puzzle) =>
      orderOf(puzzle)
        .map((piece) => (isCorner(piece) ? "C" : "e"))
        .join(""),
    );
    const known = new Set(shapes);
    expect(seen.every((shape) => known.has(shape))).toBe(true);
    // Too many shapes to count each, so compare what they look like in several ways.
    const features: ((shape: string) => unknown)[] = [
      (shape) => halvesOf(shape).map(corners).join(),
      (shape) => halvesOf(shape)[0],
      (shape) => halvesOf(shape)[1],
      (shape) => halvesOf(shape)[2],
      (shape) => halvesOf(shape)[3],
      // Both layers square.
      (shape) =>
        /^(Ce){8}$|^(eC){8}$|^(Ce){4}(eC){4}$|^(eC){4}(Ce){4}$/.test(shape),
    ];
    for (const feature of features) {
      const expected = count(shapes.map(feature));
      const found = count(seen.map(feature));
      for (const [value, n] of expected)
        expectFrequency(found.get(value) ?? 0, samples, n / shapes.length);
    }
  });

  test("gives every piece each place among its kind equally often, in odd and even permutations, with both middles", () => {
    const orders = puzzles.map(orderOf);
    for (const kind of [true, false]) {
      const rows = orders.map((pieces) =>
        pieces.filter((piece) => isCorner(piece) === kind),
      );
      for (let place = 0; place < 8; place++)
        expectUniform(count(rows.map((row) => row[place])), 8);
      expectUniform(count(rows.map(isOdd)), 2);
    }
    expectUniform(count(puzzles.map(({ flipped }) => flipped)), 2);
  });

  test("the same seed gives the same scramble", () => {
    const [a, b] = times(2, () => scramble("sq1", { rng: seeded(3) }));
    expect(a).toBe(b!);
  });

  test("builds its tables on the first call, and only its own", () => {
    const [onImport, other, first, later] = inFreshProcess(`
      const rng = Math.random;
      const onImport = bytes();
      cubeKit.scramble("clock", { rng });
      const other = bytes();
      cubeKit.scramble("sq1", { rng });
      const first = bytes();
      cubeKit.scramble("sq1", { rng });
      return [onImport, other, first, bytes()];
    `) as number[];
    expect(onImport).toBe(0);
    expect(other).toBe(0);
    expect(first).toBeGreaterThan(0);
    // The tables of the 3x3x3 solver would come on top of this.
    expect(first).toBeLessThan(8_000_000);
    expect(later).toBe(first!);
  });
});

/** The four halves of the layers, each filling 6 slots. */
function halvesOf(shape: string): string[] {
  const halves = [""];
  let width = 0;
  for (const piece of shape) {
    if (width === 6) {
      halves.push("");
      width = 0;
    }
    halves[halves.length - 1] += piece;
    width += piece === "C" ? 2 : 1;
  }
  return halves;
}
