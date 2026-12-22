import { beforeAll, describe, expect, test } from "bun:test";
import { scramble, scramblers, scrambleSkewb } from "../src/index";
import {
  count,
  expectFrequency,
  expectUniform,
  inFreshProcess,
  inverse,
  scripted,
  seeded,
  tally,
  times,
} from "./helpers";
import { at, searchStates } from "./search";
import {
  apply,
  AXES,
  MOVE_NAMES,
  MOVES,
  placeOf,
  PLACES,
  SOLVED,
  type Skewb,
  type Vector,
} from "./skewb-simulator";

let distances: Uint8Array;
let stateOf: (skewb: Skewb) => number;
let looksOf: (state: number) => readonly [number, number];
beforeAll(() => {
  // Every arrangement of the centres goes with every one of the corners.
  ({ distances, stateOf, looksOf } = searchStates(
    [...MOVES.values()],
    at(SOLVED.slice(0, 6)),
    at(SOLVED.slice(6)),
  ));
}, 20_000);

describe("simulator", () => {
  /** What is where the sticker `facing` on `piece` was, as the place it came from. */
  const seen = (skewb: Skewb, piece: Vector, facing: Vector) =>
    PLACES[skewb[placeOf(piece, facing)]!]!;
  const U: Vector = [0, 1, 0];
  const R: Vector = [1, 0, 0];
  const F: Vector = [0, 0, 1];
  const D: Vector = [0, -1, 0];
  const L: Vector = [-1, 0, 0];
  const B: Vector = [0, 0, -1];

  test("every move turns its own corner, clockwise, with the three centres and three corners next to it", () => {
    // Clockwise around each corner.
    const around = {
      U: [U, L, B],
      R: [D, R, B],
      L: [D, L, F],
      B: [D, B, L],
    };
    for (const [move, faces] of Object.entries(around)) {
      const after = apply(move);
      const axis = AXES[move]!;
      faces.forEach((face, i) => {
        const to = faces[(i + 1) % 3]!;
        expect(seen(after, to, to).facing).toEqual(face);
        expect(seen(after, axis, to).facing).toEqual(face);
      });
      // 3 centres and the 3 stickers of 4 corners.
      expect(after.filter((sticker, i) => sticker !== i).length).toBe(15);
    }
  });

  test("the corner nearest to the viewer never moves", () => {
    for (const facing of [U, R, F])
      for (const move of MOVE_NAMES)
        expect(seen(apply(move), [1, 1, 1], facing).piece).toEqual([1, 1, 1]);
  });

  test("known sequences have their known order", () => {
    const order = (moves: string) => {
      let skewb = apply(moves);
      let n = 1;
      for (; String(skewb) !== String(SOLVED); n++) skewb = apply(moves, skewb);
      return n;
    };
    expect(order("R")).toBe(3);
    expect(order("R' L R L'")).toBe(6);
  });

  test("there are 3,149,280 states, none more than 11 moves from solved", () => {
    const perDistance = count(distances);
    expect(distances.length).toBe(3_149_280);
    // As published for the Skewb.
    expect(
      [...perDistance].sort(([a], [b]) => a - b).map(([, n]) => n),
    ).toEqual([
      ...[1, 8, 48, 288, 1728, 10248, 59304, 315198, 1225483],
      ...[1455856, 81028, 90],
    ]);
  });
});

describe("scramble('skewb')", () => {
  const samples = 50_000;
  let scrambles: string[];
  let states: number[];
  beforeAll(() => {
    const rng = seeded(18);
    scrambles = times(samples, () => scramble("skewb", { rng }));
    states = scrambles.map((moves) => stateOf(apply(moves)));
  }, 60_000);

  test("is 11 moves of R, U, L and B, never the same corner twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(/^[RULB]'?( [RULB]'?){10}$/);
      expect(moves).not.toMatch(/(.)'? \1/);
    }
  });

  test("gives a state that needs at least 7 moves", () => {
    // About 1,100 in 50,000 random states need fewer.
    const nearest = Math.min(...states.map((state) => distances[state]!));
    expect(nearest).toBe(7);
  });

  test("draws again when the state is solved", () => {
    // Zeros pick what leaves every piece in place, so the scramble is that of the next draw.
    // With nothing but zeros, it gives up after 1,000 draws, which tells how many numbers one takes.
    let numbers = 0;
    const zero = () => (numbers++, 0);
    expect(() => scramble("skewb", { rng: zero })).toThrow(/unusable/);
    const next = scramble("skewb", { rng: seeded(7) });
    const zeros = times(numbers / 1000, () => 0);
    expect(scramble("skewb", { rng: scripted(zeros, seeded(7)) })).toBe(next);
  });

  test("states are evenly spread", () => {
    // Leaving out the nearest states makes some arrangements a little rarer, so count those that are left.
    const views: Record<string, (state: number) => number> = {
      distance: (state) => distances[state]!,
      centres: (state) => looksOf(state)[0],
      // All 8,748 arrangements would leave too few samples for each, so 12 share a count.
      corners: (state) => looksOf(state)[1] % 729,
      // Mixes both, to show whether they depend on each other.
      both: (state) => state % 997,
    };
    for (const view of Object.values(views)) {
      const expected = new Map<string, number>();
      let allowed = 0;
      distances.forEach((distance, state) => {
        if (distance < 7) return;
        allowed++;
        tally(expected, view(state));
      });
      const seen = count(states.map((state) => String(view(state))));
      for (const [key, n] of expected)
        expectFrequency(seen.get(key) ?? 0, samples, n / allowed);
    }
  }, 20_000);

  test("no move is preferred at either end", () => {
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[0])), 8);
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[10])), 8);
  });

  test("undoing the scramble solves the puzzle", () => {
    const [moves = ""] = scrambles;
    expect(apply(inverse(moves), apply(moves))).toEqual(SOLVED);
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const from = (seed: number) => scramble("skewb", { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
    expect(scrambleSkewb({ rng: seeded(3) })).toBe(from(3));
    expect(scramblers.skewb.scramble({ rng: seeded(3) })).toBe(from(3));
  });

  test("accepts only rng", () => {
    // @ts-expect-error the colours can't be chosen
    const call = () => scramble("skewb", { neutrality: "y" });
    expect(call).toThrow(/Unsupported option "neutrality"/);
  });

  test("builds its own tables on the first call only, and never those of the 3x3x3", () => {
    const [onImport, first, again, cube3] = inFreshProcess(`
      const added = (type) => {
        const before = bytes();
        cubeKit.scramble(type, { rng: Math.random });
        return bytes() - before;
      };
      return [bytes(), added("skewb"), added("skewb"), added("333")];
    `) as number[];
    expect(onImport).toBe(0);
    expect(first).toBeGreaterThan(0);
    expect(again).toBe(0);
    // Still to be built after those.
    expect(cube3).toBeGreaterThan(1_000_000);
  });
});
