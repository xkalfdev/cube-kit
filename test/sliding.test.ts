import { beforeAll, describe, expect, test } from "bun:test";
import { scramble, scramblers } from "../src/index";
import {
  count,
  expectFrequency,
  expectUniform,
  inFreshProcess,
  isOdd,
  scripted,
  seeded,
  times,
} from "./helpers";

/** A simulator that shares nothing with the package: the tiles as text, row by row, with a dot for no tile. */
const solvedOf = (size: number) =>
  "ABCDEFGHIJKLMNO".slice(0, size ** 2 - 1) + ".";
/** Which neighbour of the empty space, across and down, slides when a move says so. */
const FROM: Record<string, [number, number]> = {
  U: [0, 1],
  D: [0, -1],
  L: [1, 0],
  R: [-1, 0],
};

/** The puzzle after sliding one tile, or nothing if there is none. */
function step(puzzle: string, size: number, way: string): string | undefined {
  const at = puzzle.indexOf(".");
  const [across, down] = FROM[way]!;
  const [x, y] = [(at % size) + across, Math.floor(at / size) + down];
  if (x < 0 || x >= size || y < 0 || y >= size) return undefined;
  const cells = [...puzzle];
  const from = y * size + x;
  [cells[at], cells[from]] = [cells[from]!, cells[at]!];
  return cells.join("");
}

function apply(moves: string, size: number, puzzle = solvedOf(size)): string {
  for (const move of moves.split(" ")) {
    const [, way = "", times = "1"] = /^([URDL])([23])?$/.exec(move)!;
    for (let i = 0; i < Number(times); i++) {
      const after = step(puzzle, size, way);
      if (!after) throw new Error(`"${move}" has no tile to slide`);
      puzzle = after;
    }
  }
  return puzzle;
}

/** What one move can lead to. */
const neighbours = (puzzle: string, size: number) =>
  [..."URDL"].flatMap((way) => {
    const reached: string[] = [];
    for (let next = step(puzzle, size, way); next; next = step(next, size, way))
      reached.push(next);
    return reached;
  });

/** Whether tiles and empty space can get where they are, from their order and the way the space has gone. */
function isSolvable(puzzle: string, size: number): boolean {
  const at = puzzle.indexOf(".");
  const steps = (at % size) + Math.floor(at / size);
  const order = [...puzzle].map((tile) => solvedOf(size).indexOf(tile));
  return isOdd(order) === (steps % 2 === 1);
}

test("the simulator slides tiles the way the letter says, into the empty space", () => {
  expect(apply("D", 3)).toBe("ABCDE.GHF");
  expect(apply("R2", 3)).toBe("ABCDEF.GH");
  expect(apply("D2 R U", 3)).toBe("AEBD.CGHF");
  expect(apply("D2 U2 R L", 4)).toBe(solvedOf(4));
  expect(() => apply("U", 3)).toThrow();
});

describe.each([
  ["8puzzle", 3, 24],
  ["15puzzle", 4, 71],
] as const)("scramble('%s')", (type, size, longest) => {
  const samples = 50_000;
  let scrambles: string[];
  let puzzles: string[];
  beforeAll(() => {
    const rng = seeded(29);
    scrambles = times(samples, () => scramble(type, { rng }));
    puzzles = scrambles.map((moves) => apply(moves, size));
  }, 60_000);

  test("no move is followed by its opposite or by the same letter", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(
        size === 3 ? /^[URDL]2?( [URDL]2?)*$/ : /^[URDL][23]?( [URDL][23]?)*$/,
      );
      expect(moves).not.toMatch(/[UD]\d? [UD]|[LR]\d? [LR]/);
    }
  });

  test(`is at most ${longest} moves`, () => {
    const lengths = scrambles.map((moves) => moves.split(" ").length);
    expect(Math.max(...count(lengths).keys())).toBeLessThanOrEqual(longest);
  });

  test("needs at least 2 moves", () => {
    const easy = new Set([solvedOf(size), ...neighbours(solvedOf(size), size)]);
    expect(puzzles.filter((puzzle) => easy.has(puzzle))).toEqual([]);
  });

  test("draws again when the state is solved or one move away", () => {
    // Numbers near 1 leave every tile in place.
    const inPlace = times(size ** 2 - 1, () => 0.999);
    const next = scramble(type, { rng: seeded(7) });
    expect(scramble(type, { rng: scripted(inPlace, seeded(7)) })).toBe(next);
  });

  test("every tile and the empty space are equally often in every place", () => {
    for (const tile of solvedOf(size))
      expectUniform(
        count(puzzles.map((puzzle) => puzzle.indexOf(tile))),
        size ** 2,
      );
    // Two neighbours, to show whether they depend on each other.
    const pairs = puzzles.map((puzzle) => puzzle.slice(0, 2));
    expectUniform(count(pairs), size ** 2 * (size ** 2 - 1));
    expect(puzzles.every((puzzle) => isSolvable(puzzle, size))).toBe(true);
  });

  test("the same seed gives the same scramble, and takes no option but rng", () => {
    const from = (seed: number) => scramble(type, { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
    expect(() => scramblers[type].scramble({ size: 3 } as never)).toThrow(
      /Unsupported option "size".*rng/,
    );
  });

  test("builds its own tables on the first call only", () => {
    const [onImport, first, again, cube3] = inFreshProcess(`
      const added = (type) => {
        const before = bytes();
        cubeKit.scramble(type, { rng: Math.random });
        return bytes() - before;
      };
      return [bytes(), added("${type}"), added("${type}"), added("333")];
    `) as number[];
    expect(onImport).toBe(0);
    expect(first).toBeGreaterThan(0);
    expect(again).toBe(0);
    expect(cube3).toBeGreaterThan(1_000_000);
  });
});

test("8puzzle: states are evenly spread, and scrambles as short as possible", () => {
  const distances = new Map([[solvedOf(3), 0]]);
  for (const [puzzle, distance] of distances)
    for (const next of neighbours(puzzle, 3))
      if (!distances.has(next)) distances.set(next, distance + 1);
  expect(distances.size).toBe(181_440);
  expect(Math.max(...count(distances.values()).keys())).toBe(24);

  const rng = seeded(8);
  const scrambles = times(50_000, () => scramble("8puzzle", { rng }));
  const lengths = scrambles.map((moves) => moves.split(" ").length);
  expect(lengths).toEqual(
    scrambles.map((moves) => distances.get(apply(moves, 3))!),
  );
  const seen = count(lengths);
  const allowed = 181_440 - 1 - 4;
  for (const [distance, n] of count(distances.values()))
    if (distance >= 2)
      expectFrequency(seen.get(distance) ?? 0, scrambles.length, n / allowed);
}, 30_000);
