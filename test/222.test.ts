import { beforeAll, describe, expect, test } from "bun:test";
import { scramble, scramble222, scramblers } from "../src/index";
import {
  count,
  expectFrequency,
  expectUniform,
  inFreshProcess,
  inverse,
  scripted,
  seeded,
  times,
} from "./helpers";

/**
 * A 2x2x2 simulator that shares nothing with the package: 24 stickers in space, turned by real rotations.
 * x points to R, y to U, z to F.
 */
type Vector = readonly [x: number, y: number, z: number];

const FACES: Record<string, Vector> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
};
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Each sticker's place: its corner, and which axis it faces along. */
const PLACES = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) =>
    [-1, 1].flatMap((z) =>
      [0, 1, 2].map((axis) => ({ corner: [x, y, z] as Vector, axis })),
    ),
  ),
);
type Place = (typeof PLACES)[number];

/** Rotates `v` 90 degrees clockwise as seen by someone looking at the face with outward normal `n`. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const along = dot(v, n);
  return [
    v[1] * n[2] - v[2] * n[1] + n[0] * along,
    v[2] * n[0] - v[0] * n[2] + n[1] * along,
    v[0] * n[1] - v[1] * n[0] + n[2] * along,
  ];
};

/** The place a clockwise turn of a face takes a sticker of that layer to. */
function turned({ corner, axis }: Place, face: Vector): number {
  const facing: Vector = [+(axis === 0), +(axis === 1), +(axis === 2)];
  const to = turnClockwise(corner, face);
  const toFacing = turnClockwise(facing, face);
  return PLACES.findIndex(
    (place) => dot(place.corner, to) === 3 && toFacing[place.axis] !== 0,
  );
}

/** A cube is the sticker at each place. Stickers are numbered by their places when solved. */
type Cube = readonly number[];
const SOLVED: Cube = PLACES.map((_, i) => i);

/** Per move, the place each place gets its sticker from. */
const MOVES = new Map(
  Object.entries(FACES).flatMap(([name, face]) => {
    const quarter = [...SOLVED];
    PLACES.forEach((place, i) => {
      if (dot(place.corner, face) === 1) quarter[turned(place, face)] = i;
    });
    const half = quarter.map((from) => quarter[from]!);
    return [
      [name, quarter],
      [`${name}2`, half],
      [`${name}'`, half.map((from) => quarter[from]!)],
    ] as const;
  }),
);
const MOVE_NAMES = [...MOVES.keys()];

const apply = (moves: string, cube = SOLVED): Cube =>
  moves
    .split(" ")
    .filter(Boolean)
    .reduce((c, move) => MOVES.get(move)!.map((from) => c[from]!), cube);

/** Which corner a sticker is on. */
const cornerOf = (sticker: number) => Math.floor(sticker / 3);
/** Whether a sticker has the colour of U or D. */
const isUpOrDown = (sticker: number) => PLACES[sticker]!.axis === 1;

/** Numbers every pattern that recolouring the stickers of a reachable cube can give. */
function enumerate(colour: (sticker: number) => number) {
  const patterns = [SOLVED.map(colour)];
  const numbers = new Map([[String(patterns[0]), 0]]);
  const next: number[][] = [];
  for (const pattern of patterns)
    next.push(
      [...MOVES.values()].map((from) => {
        const after = from.map((place) => pattern[place]!);
        const key = String(after);
        if (!numbers.has(key)) numbers.set(key, patterns.push(after) - 1);
        return numbers.get(key)!;
      }),
    );
  return {
    size: patterns.length,
    next: Uint16Array.from(next.flat()),
    of: (cube: Cube) => numbers.get(String(cube.map(colour)))!,
  };
}

// Where the corners are and where the U and D stickers show are together the whole state.
const permutation = enumerate(cornerOf);
const twist = enumerate((sticker) => Number(isUpOrDown(sticker)));
const UNSEEN = 255;

const stateOf = (cube: Cube) =>
  permutation.of(cube) * twist.size + twist.of(cube);

/** How many moves every reachable state needs, by breadth-first search. */
function measureDistances(): Uint8Array {
  const distances = new Uint8Array(permutation.size * twist.size).fill(UNSEEN);
  const queue = new Uint32Array(distances.length);
  distances[0] = 0;
  let end = 1;
  for (let i = 0; i < end; i++) {
    const state = queue[i]!;
    const p = Math.floor(state / twist.size) * MOVE_NAMES.length;
    const t = (state % twist.size) * MOVE_NAMES.length;
    for (let m = 0; m < MOVE_NAMES.length; m++) {
      const after = permutation.next[p + m]! * twist.size + twist.next[t + m]!;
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
  test("known sequences have their known order", () => {
    const order = (moves: string) => {
      let cube = apply(moves);
      let n = 1;
      for (; String(cube) !== String(SOLVED); n++) cube = apply(moves, cube);
      return n;
    };
    expect(order("U")).toBe(4);
    expect(order("R U R' U'")).toBe(6);
    expect(order("R U")).toBe(15);
    // Sune twists three corners.
    expect(order("R U R' U R U2 R'")).toBe(3 * 2);
  });

  test("turns are clockwise: U takes the front corners to the left, R the front ones up, F the top ones right", () => {
    const at = (cube: Cube, corner: Vector) =>
      PLACES[
        cube[PLACES.findIndex((place) => dot(place.corner, corner) === 3)]!
      ]!.corner;
    expect(at(apply("U"), [-1, 1, 1])).toEqual([1, 1, 1]);
    expect(at(apply("R"), [1, 1, 1])).toEqual([1, -1, 1]);
    expect(at(apply("F"), [1, 1, 1])).toEqual([-1, 1, 1]);
  });

  test("there are 3,674,160 states, none more than 11 moves from solved", () => {
    const perDistance = count(distances);
    expect(perDistance.has(UNSEEN)).toBe(false);
    expect(distances.length).toBe(3_674_160);
    // As published for the 2x2x2 in half-turn metric.
    expect(
      [...perDistance].sort(([a], [b]) => a - b).map(([, n]) => n),
    ).toEqual([
      ...[1, 9, 54, 321, 1847, 9992, 50136, 227536, 870072],
      ...[1887748, 623800, 2644],
    ]);
  });
});

describe("scramble('222')", () => {
  const samples = 50_000;
  let scrambles: string[];
  let cubes: Cube[];
  beforeAll(() => {
    const rng = seeded(16);
    scrambles = times(samples, () => scramble("222", { rng }));
    cubes = scrambles.map((moves) => apply(moves));
  }, 20_000);

  test("is 11 moves of U, R and F, never the same face twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(/^[URF][2']?( [URF][2']?){10}$/);
      expect(moves).not.toMatch(/(.)[2']? \1/);
    }
  });

  test("gives a state that needs at least 4 moves", () => {
    // About five in 50,000 random states need fewer, so this many would show them.
    const nearest = Math.min(...cubes.map((c) => distances[stateOf(c)]!));
    expect(nearest).toBeGreaterThanOrEqual(4);
  });

  test("draws again when the state is solved", () => {
    // Zeros pick what leaves every corner in place, so the scramble is that of the next draw.
    const next = scramble("222", { rng: seeded(7) });
    expect(
      scramble("222", {
        rng: scripted(
          times(6, () => 0),
          seeded(7),
        ),
      }),
    ).toBe(next);
  });

  test("states are evenly spread", () => {
    // Nearly every state is far enough from solved, so leaving out the others doesn't show here.
    const total = distances.length;
    const states = cubes.map(stateOf);
    const perDistance = count(states.map((state) => distances[state]!));
    for (const [distance, n] of count(distances))
      if (distance >= 4)
        expectFrequency(perDistance.get(distance) ?? 0, samples, n / total);

    // All 5,040 permutations would leave too few samples for each, so seven share a count.
    expectUniform(
      count(states.map((state) => Math.floor(state / twist.size) % 720)),
      720,
    );
    expectUniform(count(states.map((state) => state % twist.size)), 729);
    // The sticker at each place, but for the corner that never moves.
    const moving = SOLVED.filter((place) => apply("U R F")[place] !== place);
    for (const place of SOLVED) {
      const stickers = count(cubes.map((cube) => cube[place]!));
      if (moving.includes(place)) expectUniform(stickers, 21);
      else expect([...stickers.keys()]).toEqual([place]);
    }
  });

  test("no move is preferred at either end", () => {
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[0])), 9);
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[10])), 9);
  });

  test("undoing the scramble solves the puzzle", () => {
    const [moves = ""] = scrambles;
    expect(apply(inverse(moves), apply(moves))).toEqual(SOLVED);
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const from = (seed: number) => scramble("222", { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
    expect(scramble222({ rng: seeded(3) })).toBe(from(3));
    expect(scramblers["222"].scramble({ rng: seeded(3) })).toBe(from(3));
  });

  test("accepts only rng", () => {
    // @ts-expect-error the colours can't be chosen
    const call = () => scramble("222", { neutrality: "y" });
    expect(call).toThrow(/Unsupported option "neutrality"/);
  });

  test("builds its own tables on the first call only, and never those of the 3x3x3", () => {
    const [onImport, first, again, cube3] = inFreshProcess(`
      const added = (type) => {
        const before = bytes();
        cubeKit.scramble(type, { rng: Math.random });
        return bytes() - before;
      };
      return [bytes(), added("222"), added("222"), added("333")];
    `) as number[];
    expect(onImport).toBe(0);
    expect(first).toBeGreaterThan(0);
    expect(again).toBe(0);
    // Still to be built after those.
    expect(cube3).toBeGreaterThan(1_000_000);
  });
});
