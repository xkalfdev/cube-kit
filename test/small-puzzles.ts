/** What the tests of all small puzzles with scrambles of a fixed length have in common. */
import { beforeAll, describe, expect, test } from "bun:test";
import { scramble, scramblers, type ScrambleType } from "../src/index";
import {
  count,
  expectFrequency,
  inFreshProcess,
  seeded,
  tally,
  times,
} from "./helpers";
import { searchStates } from "./search";

type Puzzle = readonly number[];

const makerOf =
  (type: ScrambleType) =>
  (rng: () => number): string =>
    scramble(type, { rng } as never);

/** What holds for each puzzle that takes only `rng`. To be called where its tests are described. */
export function testOptionsAndTables(type: ScrambleType) {
  const make = makerOf(type);
  test("the same seed gives the same scramble, and different seeds differ", () => {
    expect(make(seeded(3))).toBe(make(seeded(3)));
    expect(make(seeded(3))).not.toBe(make(seeded(5)));
  });

  test("takes no option but rng", () => {
    expect(() =>
      scramblers[type].scramble({ neutrality: "y" } as never),
    ).toThrow(/Unsupported option "neutrality".*rng/);
  });

  test("builds its own tables on the first call only, and never those of the 3x3x3", () => {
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
}

/** Compares the scrambles of a puzzle with an enumeration of all its states. */
export function testSmallPuzzle({
  type,
  moves,
  looks,
  lengths,
  perDistance,
  isTooEasy = () => false,
  neverFirst = [],
}: {
  type: ScrambleType;
  /** Of a simulator: the place that each place gets its sticker from. */
  moves: ReadonlyMap<string, Puzzle>;
  /** Two parts of the puzzle that tell all states apart. See `searchStates`. */
  looks: Parameters<typeof searchStates> extends [unknown, ...infer Looks]
    ? Looks
    : never;
  /** The length of the scrambles, or both. */
  lengths: readonly number[];
  /** How many states are 0, 1, 2 and so on moves from solved, as published. */
  perDistance: readonly number[];
  /** States to leave out besides those less than 2 moves from solved. */
  isTooEasy?: (puzzle: Puzzle) => boolean;
  /** Moves that no scramble starts with. */
  neverFirst?: readonly string[];
}) {
  const samples = 50_000;
  const make = makerOf(type);
  const solved = [...moves.values()][0]!.map((_, i) => i);
  const apply = (sequence: string) =>
    sequence
      .split(" ")
      .reduce<Puzzle>((p, move) => moves.get(move)!.map((i) => p[i]!), solved);

  describe(`scramble('${type}')`, () => {
    testOptionsAndTables(type);
    let distances: Uint8Array;
    let scrambles: string[];
    let states: number[];
    beforeAll(() => {
      const search = searchStates([...moves.values()], ...looks);
      ({ distances } = search);
      const rng = seeded(34);
      scrambles = times(samples, () => make(rng));
      const puzzles = scrambles.map(apply);
      expect(puzzles.filter(isTooEasy)).toEqual([]);
      states = puzzles.map(search.stateOf);
    }, 120_000);

    test("the simulator has as many states at each distance as published", () => {
      const seen = count(distances);
      seen.delete(255);
      expect([...seen].sort(([a], [b]) => a - b).map(([, n]) => n)).toEqual([
        ...perDistance,
      ]);
    });

    test(`is ${lengths.join(" or ")} moves, none of which cancel`, () => {
      expect(
        [...count(scrambles.map((s) => s.split(" ").length)).keys()].sort(),
      ).toEqual([...lengths].sort());
      for (const moves of new Set(scrambles.slice(0, 2000)))
        moves.split(" ").reduce((last, move) => {
          expect(move.replace(/[2-6']+$/, "")).not.toBe(
            last.replace(/[2-6']+$/, ""),
          );
          return move;
        });
    });

    test("is never less than 2 moves from solved", () => {
      expect(
        states.reduce((least, s) => Math.min(least, distances[s]!), 255),
      ).toBeGreaterThanOrEqual(2);
    });

    test("states are evenly spread", () => {
      const allowed = perDistance.slice(2).reduce((sum, n) => sum + n, 0);
      const views: ((state: number) => number)[] = [
        (state) => distances[state]!,
        // Mixes both parts, to show whether they depend on each other.
        (state) => state % 499,
        (state) => Math.floor(state / 499) % 97,
      ];
      for (const view of views) {
        const expected = new Map<number, number>();
        distances.forEach((distance, state) => {
          if (distance >= 2 && distance !== 255)
            expected.set(view(state), (expected.get(view(state)) ?? 0) + 1);
        });
        const seen = count(states.map(view));
        for (const [key, n] of expected)
          expectFrequency(seen.get(key) ?? 0, samples, n / allowed);
      }
    }, 60_000);

    test("any move can come first", () => {
      const first = new Map<string, number>();
      for (const moves of scrambles) tally(first, moves.split(" ")[0]!);
      expect([...first.keys(), ...neverFirst].sort()).toEqual(
        [...moves.keys()].sort(),
      );
    });
  });
}
