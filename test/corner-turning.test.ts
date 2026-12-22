import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { count, expectUniform, permutations, seeded, times } from "./helpers";
import { at } from "./search";
import { DIRECTIONS, dot, turnClockwise, type Vector } from "./skewb-simulator";
import { testOptionsAndTables, testSmallPuzzle } from "./small-puzzles";

/**
 * Simulators that share nothing with the package. A sticker is where its piece is and the way it faces, and turns are
 * real rotations. Each move has the place that each place gets its sticker from.
 */
type Place = { readonly piece: Vector; readonly facing: Vector };
type Puzzle = readonly number[];

function movesOf(
  places: readonly Place[],
  axes: Readonly<Record<string, Vector>>,
  turns: (piece: Vector, axis: Vector) => boolean,
) {
  const keyOf = (piece: Vector, facing: Vector) =>
    [...piece, ...facing].map((n) => n + 0).join();
  const indexOf = new Map(
    places.map(({ piece, facing }, i) => [keyOf(piece, facing), i]),
  );
  return new Map(
    Object.entries(axes).flatMap(([name, axis]) => {
      const once = places.map((_, i) => i);
      places.forEach(({ piece, facing }, from) => {
        if (!turns(piece, axis)) return;
        const to = [turnClockwise(piece, axis), turnClockwise(facing, axis)];
        once[indexOf.get(keyOf(to[0]!, to[1]!))!] = from;
      });
      return [
        [name, once],
        [`${name}'`, once.map((from) => once[from]!)],
      ] as const;
    }),
  );
}
const applyWith =
  (moves: ReadonlyMap<string, Puzzle>) =>
  (sequence: string): Puzzle =>
    sequence.split(" ").reduce<Puzzle>(
      (puzzle, move) => moves.get(move)!.map((from) => puzzle[from]!),
      [...moves.values()][0]!.map((_, i) => i),
    );

/** The stickers of a piece: one in each direction that it is in. */
const stickersOf = (piece: Vector): Place[] =>
  DIRECTIONS.filter((facing) => dot(facing, piece) > 0).map((facing) => ({
    piece,
    facing,
  }));

const CORNERS: Record<string, Vector> = {
  ...{ F: [1, 1, 1], L: [-1, 1, 1], B: [-1, 1, -1], R: [1, 1, -1] },
  ...{ f: [1, -1, 1], l: [-1, -1, 1], b: [-1, -1, -1], r: [1, -1, -1] },
};
const EDGES = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].flatMap((y) =>
    [-1, 0, 1]
      .map((z): Vector => [x, y, z])
      .filter((piece) => dot(piece, piece) === 2),
  ),
);

const IVY_AXES: Record<string, Vector> = {
  ...{ R: CORNERS.R!, L: CORNERS.L!, D: CORNERS.f!, B: CORNERS.b! },
};
const IVY_PLACES = [
  ...DIRECTIONS.map((facing) => ({ piece: facing, facing })),
  ...Object.values(IVY_AXES).flatMap(stickersOf),
];
testSmallPuzzle({
  type: "ivy",
  moves: movesOf(IVY_PLACES, IVY_AXES, (piece, axis) =>
    // The faces next to the corner, and the corner itself.
    dot(piece, axis) === 1 && dot(piece, piece) === 1
      ? true
      : dot(piece, axis) === 3,
  ),
  looks: [
    at(DIRECTIONS.map((_, i) => i)),
    at(IVY_PLACES.map((_, i) => i).slice(6)),
  ],
  lengths: [8],
  perDistance: [1, 8, 48, 288, 1640, 7582, 15262, 4221, 110],
});

describe("scramble('dino')", () => {
  const PLACES = EDGES.flatMap(stickersOf);
  const MOVES = movesOf(
    PLACES,
    CORNERS,
    (piece, axis) => dot(piece, axis) === 2,
  );
  const apply = applyWith(MOVES);
  const isSolved = (puzzle: Puzzle) => {
    const seen = new Set(
      puzzle.map((from, i) =>
        [PLACES[i]!.facing, PLACES[from]!.facing].join("/"),
      ),
    );
    return seen.size === 6;
  };

  /** Where each edge is. The two stickers of an edge follow each other. */
  const edgesOf = (puzzle: Puzzle) => {
    const places = new Array<number>(12);
    puzzle.forEach((from, to) => (places[from >> 1] = to >> 1));
    return places;
  };
  /** Where each of the 12 ways to turn the whole puzzle takes the edges. */
  const ROTATIONS = (() => {
    const found = new Map([
      [String(EDGES.map((_, i) => i)), EDGES.map((_, i) => i)],
    ]);
    for (const rotation of found.values())
      for (const axis of Object.values(CORNERS)) {
        const next = rotation.map((place) => {
          const to = turnClockwise(EDGES[place]!, axis);
          return EDGES.findIndex((edge) => dot(edge, to) === 2);
        });
        found.set(String(next), next);
      }
    return [...found.values()];
  })();

  /**
   * Numbers the states up to a rotation, which can always bring the last edge home: first the arrangements of the
   * edges 0 to 5, and for each of those the 120 of the edges 6 to 10 in the places that are left.
   */
  const REST = permutations([0, 1, 2, 3, 4]);
  const restIndex = new Map(REST.map((order, i) => [String(order), i]));
  const freePlaces = (first: readonly number[]) =>
    EDGES.map((_, i) => i).filter((i) => i !== 11 && !first.includes(i));
  const numbers = new Map([["0,1,2,3,4,5", 0]]);
  const stateOf = (puzzle: Puzzle) => {
    const edges = edgesOf(puzzle);
    const rotation = ROTATIONS.find((r) => r[edges[11]!] === 11)!;
    const held = edges.map((place) => rotation[place]!);
    const first = held.slice(0, 6);
    const free = freePlaces(first);
    const rest = held.slice(6, 11).map((place) => free.indexOf(place));
    return numbers.get(String(first))! * 120 + restIndex.get(String(rest))!;
  };

  /** Whether moves lead to each state. */
  let reached: Uint8Array;
  let puzzles: Puzzle[];
  let scrambles: string[];
  beforeAll(() => {
    // The moves that leave the last edge in place.
    const turns = [...MOVES.values()]
      .map((move) => edgesOf(move))
      .filter((edges) => edges[11] === 11);
    const together = REST.flatMap((order) =>
      REST.map((then) => restIndex.get(String(order.map((i) => then[i]!)))!),
    );
    const arrangements = [[0, 1, 2, 3, 4, 5]];
    const next: number[] = [];
    const change: number[] = [];
    for (const first of arrangements) {
      const free = freePlaces(first);
      for (const turn of turns) {
        const after = first.map((place) => turn[place]!);
        const key = String(after);
        if (!numbers.has(key)) numbers.set(key, arrangements.push(after) - 1);
        next.push(numbers.get(key)!);
        const freeAfter = freePlaces(after);
        change.push(
          restIndex.get(
            String(free.map((place) => freeAfter.indexOf(turn[place]!))),
          )!,
        );
      }
    }
    reached = new Uint8Array(arrangements.length * 120);
    const queue = new Uint32Array(reached.length);
    queue[0] = restIndex.get("0,1,2,3,4")!;
    reached[queue[0]] = 1;
    let end = 1;
    for (let i = 0; i < end; i++) {
      const first = Math.floor(queue[i]! / 120) * turns.length;
      const rest = (queue[i]! % 120) * 120;
      for (let t = 0; t < turns.length; t++) {
        const state =
          next[first + t]! * 120 + together[rest + change[first + t]!]!;
        if (reached[state]) continue;
        reached[state] = 1;
        queue[end++] = state;
      }
    }

    const rng = seeded(27);
    scrambles = times(8000, () => scramble("dino", { rng }));
    puzzles = scrambles.map(apply);
  }, 180_000);

  test("the simulator has 19,958,400 states and a mirrored solution", () => {
    expect(reached.reduce((sum, is) => sum + is, 0)).toBe(19_958_400);
    // The edges of a cube with left and right exchanged: each face still has one colour.
    const mirrored = PLACES.map(({ piece, facing }) =>
      PLACES.findIndex(
        (p) =>
          String(p.piece) === String([-piece[0], piece[1], piece[2]]) &&
          String(p.facing) ===
            String([facing[0] === 0 ? 0 : -facing[0], facing[1], facing[2]]),
      ),
    );
    expect(isSolved(mirrored)).toBe(true);
    expect(reached[stateOf(mirrored)]).toBe(1);
  });

  test("is always 11 moves, never around the same corner twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(/^[FLBRflbr]'?( [FLBRflbr]'?){10}$/);
      expect(moves).not.toMatch(/(.)'? \1/);
    }
  });

  test("is never less than 2 moves from either solution", () => {
    for (const puzzle of puzzles) {
      expect(isSolved(puzzle)).toBe(false);
      for (const move of MOVES.values())
        expect(isSolved(move.map((from) => puzzle[from]!))).toBe(false);
    }
  });

  test("states are evenly spread", () => {
    const states = puzzles.map(stateOf);
    expect(states.every((state) => reached[state] === 1)).toBe(true);
    // Half of all numbers are of states that can't be reached, evenly in both of these.
    expectUniform(count(states.map((s) => Math.floor(s / 120) % 110)), 110);
    expectUniform(count(states.map((s) => s % 120)), 120);
  });

  testOptionsAndTables("dino");
});

describe("scramble('redi')", () => {
  const PLACES = [
    ...EDGES.flatMap(stickersOf),
    ...Object.values(CORNERS).flatMap(stickersOf),
  ];
  const MOVES = movesOf(
    PLACES,
    CORNERS,
    (piece, axis) => dot(piece, axis) >= 2,
  );
  const apply = applyWith(MOVES);
  const samples = 50_000;
  let scrambles: string[];
  let puzzles: Puzzle[];
  beforeAll(() => {
    const rng = seeded(72);
    scrambles = times(samples, () => scramble("redi", { rng }));
    puzzles = scrambles.map(apply);
  }, 60_000);

  test("the simulator turns a corner and the three edges next to it", () => {
    for (const move of MOVES.values())
      expect(move.filter((from, to) => from !== to)).toHaveLength(9);
    // Seen from its corner, F takes the edge UF to UR, UR to FR and FR to UF.
    const edge = (piece: Vector) =>
      PLACES.findIndex((place) => String(place.piece) === String(piece)) >> 1;
    const after = apply("F");
    const at = (piece: Vector) => after[edge(piece) * 2]! >> 1;
    expect(at([1, 1, 0])).toBe(edge([0, 1, 1]));
    expect(at([1, 0, 1])).toBe(edge([1, 1, 0]));
    expect(at([0, 1, 1])).toBe(edge([1, 0, 1]));
  });

  test("is at most 24 moves, never around the same corner twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(/^[FLBRflbr]'?( [FLBRflbr]'?){1,23}$/);
      expect(moves).not.toMatch(/(.)'? \1/);
    }
  });

  test("needs at least 2 moves", () => {
    const solved = PLACES.map((_, i) => i);
    const easy = new Set([solved, ...MOVES.values()].map(String));
    expect(puzzles.filter((puzzle) => easy.has(String(puzzle)))).toEqual([]);
  });

  test("states are evenly spread", () => {
    // Every edge in every place, and the first two together.
    for (let edge = 0; edge < 12; edge++)
      expectUniform(count(puzzles.map((p) => p[edge * 2]! >> 1)), 12);
    expectUniform(
      count(puzzles.map((p) => `${p[0]! >> 1},${p[2]! >> 1}`)),
      132,
    );
    // Each corner stays where it is, and all ways to turn four of them, on both layers, are equally common.
    const twists = (puzzle: Puzzle, corners: number[]) =>
      String(corners.map((corner) => puzzle[24 + corner * 3]!));
    expectUniform(count(puzzles.map((p) => twists(p, [0, 1, 4, 5]))), 81);
    expectUniform(count(puzzles.map((p) => twists(p, [2, 3, 6, 7]))), 81);
  });

  testOptionsAndTables("redi");
});
