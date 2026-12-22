import { beforeAll, describe, expect, test } from "bun:test";
import { scramble, scramblePyram, scramblers } from "../src/index";
import {
  count,
  expectFrequency,
  expectUniform,
  inFreshProcess,
  inverse,
  seeded,
  times,
} from "./helpers";

/**
 * A Pyraminx simulator that shares nothing with the package: 36 stickers in space, turned by real rotations.
 * The corners are four of a cube's, so that every turn of 120 degrees keeps whole coordinates.
 */
type Vector = readonly [x: number, y: number, z: number];

/** With U on top and its face U-L-R in front, L is on the left and B behind. */
const CORNERS: Record<string, Vector> = {
  U: [1, 1, 1],
  L: [1, -1, -1],
  R: [-1, 1, -1],
  B: [-1, -1, 1],
};
const NAMES = Object.keys(CORNERS);
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/**
 * The middle of each sticker, by its weights on the corners of its face, in ninths. A face has a sticker on each
 * tip (7, 1, 1), on each centre piece below a tip (5, 2, 2) and on each edge (4, 4, 1).
 */
const PLACES = [
  { kind: "tip", weights: [7, 1, 1] },
  { kind: "centre", weights: [5, 2, 2] },
  { kind: "edge", weights: [1, 4, 4] },
].flatMap(({ kind, weights }) =>
  NAMES.flatMap((away) => {
    const face = NAMES.filter((name) => name !== away);
    return face.map((_, turn) => ({
      kind,
      /** The corner opposite the sticker's face, which stands for its colour. */
      away,
      /** For a tip or a centre, its corner. */
      corner: face[turn]!,
      at: [0, 1, 2].map((axis) =>
        face.reduce(
          (sum, name, i) =>
            sum + weights[(i - turn + 3) % 3]! * CORNERS[name]![axis]!,
          0,
        ),
      ) as unknown as Vector,
    }));
  }),
);

/** Rotates `v` 120 degrees clockwise as seen by someone looking at the corner `n` from outside. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const sideways = cross(v, n);
  const along = dot(v, n);
  return [0, 1, 2].map(
    (i) => (sideways[i]! - v[i]! + n[i]! * along) / 2,
  ) as unknown as Vector;
};

/** A puzzle is the sticker at each place. Stickers are numbered by their places when solved. */
type Puzzle = readonly number[];
const SOLVED: Puzzle = PLACES.map((_, i) => i);

/** Per move, the place each place gets its sticker from. */
const MOVES = new Map(
  Object.entries(CORNERS).flatMap(([name, corner]) =>
    [
      { move: name, weight: 4 },
      { move: name.toLowerCase(), weight: 7 },
    ].flatMap(({ move, weight }) => {
      const once = [...SOLVED];
      PLACES.forEach(({ at }, i) => {
        // How near a sticker is to the corner: this is 4 * weight - 9.
        if (dot(at, corner) < 4 * weight - 9) return;
        const to = String(turnClockwise(at, corner));
        once[PLACES.findIndex((place) => String(place.at) === to)] = i;
      });
      return [
        [move, once],
        [`${move}'`, once.map((from) => once[from]!)],
      ] as const;
    }),
  ),
);
const BIG_MOVES = [...MOVES.keys()].filter((name) => /[A-Z]/.test(name));

const turn = (puzzle: Puzzle, move: string): Puzzle =>
  MOVES.get(move)!.map((from) => puzzle[from]!);
const apply = (moves: string, puzzle = SOLVED): Puzzle =>
  moves.split(" ").filter(Boolean).reduce(turn, puzzle);

const placesOf = (wanted: string) =>
  SOLVED.filter((i) => PLACES[i]!.kind === wanted);

/** Numbers every arrangement of the stickers at `places` that moves of whole corners can give. */
function enumerate(places: readonly number[]) {
  const keyOf = (puzzle: Puzzle) =>
    String(places.map((place) => puzzle[place]!));
  const puzzles = [SOLVED];
  const numbers = new Map([[keyOf(SOLVED), 0]]);
  const next: number[][] = [];
  for (const puzzle of puzzles)
    next.push(
      BIG_MOVES.map((move) => {
        const after = turn(puzzle, move);
        const key = keyOf(after);
        if (!numbers.has(key)) numbers.set(key, puzzles.push(after) - 1);
        return numbers.get(key)!;
      }),
    );
  return {
    size: puzzles.length,
    next: Uint16Array.from(next.flat()),
    of: (puzzle: Puzzle) => numbers.get(keyOf(puzzle))!,
  };
}

// Together, these are the whole state but for the tips.
const edges = enumerate(placesOf("edge"));
const centres = enumerate(placesOf("centre"));
const UNSEEN = 255;

/** How many moves every state needs without its tips, by breadth-first search. */
function measureDistances(): Uint8Array {
  const distances = new Uint8Array(edges.size * centres.size).fill(UNSEEN);
  const queue = new Uint32Array(distances.length);
  distances[0] = 0;
  let end = 1;
  for (let i = 0; i < end; i++) {
    const state = queue[i]!;
    const e = Math.floor(state / centres.size) * BIG_MOVES.length;
    const c = (state % centres.size) * BIG_MOVES.length;
    for (let m = 0; m < BIG_MOVES.length; m++) {
      const after = edges.next[e + m]! * centres.size + centres.next[c + m]!;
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

const stateOf = (puzzle: Puzzle) =>
  edges.of(puzzle) * centres.size + centres.of(puzzle);

/** For each corner, the place of one sticker of its tip and those of all stickers of its centre. */
const TIPS = NAMES.map((name) => {
  const at = (kind: string) =>
    placesOf(kind).filter((i) => PLACES[i]!.corner === name);
  return { tip: at("tip")[0]!, centre: at("centre") };
});
/** How far each tip is turned from the centre below it: which of the centre's stickers has the tip's colour. */
const tipsOf = (puzzle: Puzzle) =>
  TIPS.map(({ tip, centre }) =>
    centre.findIndex(
      (place) => PLACES[puzzle[place]!]!.away === PLACES[puzzle[tip]!]!.away,
    ),
  );
const SOLVED_TIPS = tipsOf(SOLVED);
const turnedTips = (puzzle: Puzzle) =>
  tipsOf(puzzle).filter((turned, i) => turned !== SOLVED_TIPS[i]).length;

const distanceOf = (puzzle: Puzzle) =>
  distances[stateOf(puzzle)]! + turnedTips(puzzle);

describe("simulator", () => {
  test("known sequences have their known order", () => {
    const order = (moves: string) => {
      let puzzle = apply(moves);
      let n = 1;
      for (; String(puzzle) !== String(SOLVED); n++)
        puzzle = apply(moves, puzzle);
      return n;
    };
    for (const move of MOVES.keys()) expect(order(move)).toBe(3);
    // Two overlapping corners: a cycle of five edges, while both centres turn.
    expect(order("R U")).toBe(15);
    // Three edges change places.
    expect(order("R U' R' U")).toBe(3);
    // The usual way to flip two edges.
    expect(order("R' L R L' U L' U' L")).toBe(2);
  });

  test("turns are clockwise, as seen from outside each corner", () => {
    /** The places of the edge between two corners. */
    const edge = ([a, b]: string) =>
      placesOf("edge").filter((i) =>
        [a, b].every((corner) => dot(PLACES[i]!.at, CORNERS[corner!]!) === 7),
      );
    for (const [move, from, to] of [
      ["U", "UR", "UL"],
      ["L", "LU", "LR"],
      ["R", "RL", "RU"],
      ["B", "BU", "BL"],
    ] as const) {
      expect(edge(from)).toHaveLength(2);
      const moved = edge(to).map((place) => apply(move)[place]!);
      expect(moved.sort((a, b) => a - b)).toEqual(edge(from));
    }
  });

  test("there are 933,120 states without the tips, none more than 11 moves from solved", () => {
    const perDistance = count(distances);
    expect(perDistance.has(UNSEEN)).toBe(false);
    expect(distances.length).toBe(933_120);
    // As published for the Pyraminx without its tips.
    expect(
      [...perDistance].sort(([a], [b]) => a - b).map(([, n]) => n),
    ).toEqual([
      ...[1, 8, 48, 288, 1728, 9896, 51808],
      ...[220111, 480467, 166276, 2457, 32],
    ]);
  });

  test("each turned tip adds one move to the distance", () => {
    const seen = new Set([String(SOLVED)]);
    let furthest = [SOLVED];
    for (let distance = 1; distance <= 3; distance++) {
      furthest = furthest.flatMap((puzzle) =>
        [...MOVES.keys()]
          .map((move) => turn(puzzle, move))
          .filter((after) => {
            const isNew = !seen.has(String(after));
            seen.add(String(after));
            return isNew;
          }),
      );
      expect([...new Set(furthest.map(distanceOf))]).toEqual([distance]);
    }
  });
});

describe("scramble('pyram')", () => {
  const samples = 50_000;
  let scrambles: string[];
  let puzzles: Puzzle[];
  beforeAll(() => {
    const rng = seeded(17);
    scrambles = times(samples, () => scramble("pyram", { rng }));
    puzzles = scrambles.map((moves) => apply(moves));
  }, 20_000);

  test("is 11 moves of U, L, R and B, never the same corner twice in a row, and one for each turned tip", () => {
    for (const [i, moves] of scrambles.entries()) {
      expect(moves).toMatch(
        /^[ULRB]'?( [ULRB]'?){10}( u'?)?( l'?)?( r'?)?( b'?)?$/,
      );
      expect(moves).not.toMatch(/([ULRB])'? \1/);
      expect(moves.split(" ")).toHaveLength(11 + turnedTips(puzzles[i]!));
    }
  });

  test("gives a state that needs at least 6 moves, tips included", () => {
    // About 25 in 50,000 random states need fewer, so this many would show them.
    expect(Math.min(...puzzles.map(distanceOf))).toBe(6);
  });

  test("all 81 positions of the tips are equally likely", () => {
    expectUniform(count(puzzles.map((puzzle) => String(tipsOf(puzzle)))), 81);
  });

  test("states are evenly spread", () => {
    // How many states there are at each distance, tips included: 1, 2, 4 or 8 ways to turn a given set of tips.
    const perDistance = new Map<number, number>();
    for (const [distance, n] of count(distances))
      for (const [turned, ways] of [1, 8, 24, 32, 16].entries()) {
        const total = distance + turned;
        if (total >= 6)
          perDistance.set(total, (perDistance.get(total) ?? 0) + n * ways);
      }
    const allowed = [...perDistance.values()].reduce((sum, n) => sum + n, 0);
    const seen = count(puzzles.map(distanceOf));
    for (const [distance, n] of perDistance)
      expectFrequency(seen.get(distance) ?? 0, samples, n / allowed);

    // The few states left out don't show here. All 11,520 arrangements of the edges would leave too few samples
    // for each, so 16 share a count.
    const states = puzzles.map(stateOf);
    expectUniform(
      count(states.map((state) => Math.floor(state / centres.size) % 720)),
      720,
    );
    expectUniform(count(states.map((state) => state % centres.size)), 81);
    for (const place of placesOf("edge"))
      expectUniform(count(puzzles.map((puzzle) => puzzle[place]!)), 12);
  });

  test("no move is preferred at either end", () => {
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[0])), 8);
    expectUniform(count(scrambles.map((moves) => moves.split(" ")[10])), 8);
  });

  test("undoing the scramble solves the puzzle", () => {
    const [moves = ""] = scrambles;
    expect(apply(inverse(moves), apply(moves))).toEqual(SOLVED);
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const from = (seed: number) => scramble("pyram", { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
    expect(scramblePyram({ rng: seeded(3) })).toBe(from(3));
    expect(scramblers.pyram.scramble({ rng: seeded(3) })).toBe(from(3));
  });

  test("accepts only rng", () => {
    // @ts-expect-error the colours can't be chosen
    const call = () => scramble("pyram", { neutrality: "y" });
    expect(call).toThrow(/Unsupported option "neutrality"/);
  });

  test("builds its own tables on the first call only, and never those of other puzzles", () => {
    const [onImport, first, again, cube2, cube3] = inFreshProcess(`
      const added = (type) => {
        const before = bytes();
        cubeKit.scramble(type, { rng: Math.random });
        return bytes() - before;
      };
      return [bytes(), ...["pyram", "pyram", "222", "333"].map(added)];
    `) as number[];
    expect(onImport).toBe(0);
    expect(first).toBeGreaterThan(0);
    expect(again).toBe(0);
    // Still to be built after those.
    expect(cube2).toBeGreaterThan(0);
    expect(cube3).toBeGreaterThan(1_000_000);
  });
});
