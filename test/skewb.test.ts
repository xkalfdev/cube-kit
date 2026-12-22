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

/**
 * A Skewb simulator that shares nothing with the package: centres and corner stickers in space, turned by real
 * rotations. x points to R, y to U, z to F.
 */
type Vector = readonly [x: number, y: number, z: number];

/**
 * The corner each move turns. WCA Regulation 12h describes them as seen with three faces visible: U on top, F on
 * the front left and R on the front right. The outline then has a vertex at the top, bottom right and bottom left.
 */
const AXES: Record<string, Vector> = {
  U: [-1, 1, -1],
  R: [1, -1, -1],
  L: [-1, -1, 1],
  // The only corner that can't be seen.
  B: [-1, -1, -1],
};
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Rotates `v` 120 degrees clockwise as seen by someone looking at the corner `n` from outside. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const along = dot(v, n);
  return [
    (n[0] * along - v[0] - (n[1] * v[2] - n[2] * v[1])) / 2,
    (n[1] * along - v[1] - (n[2] * v[0] - n[0] * v[2])) / 2,
    (n[2] * along - v[2] - (n[0] * v[1] - n[1] * v[0])) / 2,
  ];
};

const DIRECTIONS = [-1, 1].flatMap((s): Vector[] => [
  [s, 0, 0],
  [0, s, 0],
  [0, 0, s],
]);
/** Each sticker's place: the middle of its piece, and the way it faces. First the 6 centres, then the corners. */
const PLACES = [
  ...DIRECTIONS.map((facing) => ({ piece: facing, facing })),
  ...[-1, 1].flatMap((x) =>
    [-1, 1].flatMap((y) =>
      [-1, 1].flatMap((z) => {
        const piece: Vector = [x, y, z];
        return DIRECTIONS.filter((d) => dot(d, piece) === 1).map((facing) => ({
          piece,
          facing,
        }));
      }),
    ),
  ),
];
const placeOf = (piece: Vector, facing: Vector) =>
  PLACES.findIndex(
    (place) =>
      dot(place.piece, piece) === dot(piece, piece) &&
      dot(place.piece, place.piece) === dot(piece, piece) &&
      dot(place.facing, facing) === 1,
  );

/** A Skewb is the sticker at each place. Stickers are numbered by their places when solved. */
type Skewb = readonly number[];
const SOLVED: Skewb = PLACES.map((_, i) => i);

/** Per move, the place each place gets its sticker from. */
const MOVES = new Map(
  Object.entries(AXES).flatMap(([name, axis]) => {
    const once = [...SOLVED];
    PLACES.forEach(({ piece, facing }, i) => {
      // The cut goes through the middle of the puzzle.
      if (dot(piece, axis) > 0)
        once[placeOf(turnClockwise(piece, axis), turnClockwise(facing, axis))] =
          i;
    });
    return [
      [name, once],
      [`${name}'`, once.map((from) => once[from]!)],
    ] as const;
  }),
);
const MOVE_NAMES = [...MOVES.keys()];

const apply = (moves: string, skewb = SOLVED): Skewb =>
  moves
    .split(" ")
    .filter(Boolean)
    .reduce((s, move) => MOVES.get(move)!.map((from) => s[from]!), skewb);

/** Numbers every arrangement of the stickers at `places`, which no move exchanges with others. */
function enumerate(places: readonly number[]) {
  const offset = places[0]!;
  const actions = [...MOVES.values()].map((from) =>
    places.map((place) => from[place]! - offset),
  );
  const arrangements = [[...places]];
  const numbers = new Map([[String(places), 0]]);
  const next: number[] = [];
  for (const arrangement of arrangements)
    for (const from of actions) {
      const after = from.map((i) => arrangement[i]!);
      const key = String(after);
      if (!numbers.has(key)) numbers.set(key, arrangements.push(after) - 1);
      next.push(numbers.get(key)!);
    }
  return {
    size: arrangements.length,
    next: Uint16Array.from(next),
    of: (skewb: Skewb) =>
      numbers.get(String(places.map((place) => skewb[place])))!,
  };
}

// Every arrangement of the centres goes with every one of the corners.
const centres = enumerate(SOLVED.slice(0, 6));
const corners = enumerate(SOLVED.slice(6));
const UNSEEN = 255;

const stateOf = (skewb: Skewb) =>
  centres.of(skewb) * corners.size + corners.of(skewb);

/** How many moves every reachable state needs, by breadth-first search. */
function measureDistances(): Uint8Array {
  const distances = new Uint8Array(centres.size * corners.size).fill(UNSEEN);
  const queue = new Uint32Array(distances.length);
  distances[0] = 0;
  let end = 1;
  for (let i = 0; i < end; i++) {
    const state = queue[i]!;
    const a = Math.floor(state / corners.size) * MOVE_NAMES.length;
    const b = (state % corners.size) * MOVE_NAMES.length;
    for (let m = 0; m < MOVE_NAMES.length; m++) {
      const after = centres.next[a + m]! * corners.size + corners.next[b + m]!;
      if (distances[after] !== UNSEEN) continue;
      distances[after] = distances[state]! + 1;
      queue[end++] = after;
    }
  }
  return distances;
}

let distances: Uint8Array;
beforeAll(() => {
  distances = measureDistances();
}, 20_000);

describe("simulator", () => {
  /** What is where the sticker `facing` on `piece` was, as the place it came from. */
  const at = (skewb: Skewb, piece: Vector, facing: Vector) =>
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
        expect(at(after, to, to).facing).toEqual(face);
        expect(at(after, axis, to).facing).toEqual(face);
      });
      // 3 centres and the 3 stickers of 4 corners.
      expect(after.filter((sticker, i) => sticker !== i).length).toBe(15);
    }
  });

  test("the corner nearest to the viewer never moves", () => {
    for (const facing of [U, R, F])
      for (const move of MOVE_NAMES)
        expect(at(apply(move), [1, 1, 1], facing).piece).toEqual([1, 1, 1]);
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
      centres: (state) => Math.floor(state / corners.size),
      // All 8,748 arrangements would leave too few samples for each, so 12 share a count.
      corners: (state) => (state % corners.size) % 729,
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
