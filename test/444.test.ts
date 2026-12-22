import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { box, type Place, type State } from "./box-simulator";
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

const SAMPLES = 400;
const { places, apply, isSolved } = box(4);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const BLOCKS = [..."URFDLB", "Uw", "Rw", "Fw"];
const MOVES = BLOCKS.flatMap((block) => [block, `${block}2`, `${block}'`]);
const axisOf = (move: string) =>
  ["UD", "RL", "FB"].findIndex((faces) => faces.includes(move.charAt(0)));

/** The pieces of one kind, each as the places of its stickers. */
const piecesOf = (stickers: number): number[][] => {
  // The outer layers are 3 from the middle.
  const isOuter = ({ position }: Place) =>
    position.filter((x) => Math.abs(x) === 3).length === stickers;
  const pieces = Map.groupBy(
    places.keys().filter((i) => isOuter(places[i]!)),
    (i) => String(places[i]!.position),
  );
  return [...pieces.values()];
};
const [CENTRES, EDGES, CORNERS] = [1, 2, 3].map(piecesOf) as [
  number[][],
  number[][],
  number[][],
];

/** For each place of a kind, which piece is there. */
const permutation = (pieces: number[][], state: State): number[] =>
  pieces.map(([place]) =>
    pieces.findIndex((piece) => piece.includes(state[place!]!)),
  );

const ROTATIONS = ["", "x", "x2", "x'", "z", "z'"].flatMap((tilt) =>
  ["", "y", "y2", "y'"].map((spin) => `${tilt} ${spin}`),
);
/** The same state held so that its first corner is in place, as a state is only defined up to a rotation. */
const upright = (state: State): State =>
  ROTATIONS.map((rotation) => apply(rotation, state)).find((held) =>
    CORNERS[0]!.every((place) => held[place] === place),
  )!;

test("the simulator tells corners, edge pieces and centres apart", () => {
  expect([CORNERS, EDGES, CENTRES].map((p) => p.length)).toEqual([8, 24, 24]);
});

describe("scramble('444')", () => {
  let scrambles: string[];
  let states: State[];
  beforeAll(() => {
    const rng = seeded(444);
    scrambles = times(SAMPLES, () => scramble("444", { rng }));
    states = scrambles.map((moves) => upright(apply(moves)));
  }, 120_000);

  test("uses face turns and Uw, Rw and Fw", () => {
    const used = new Set(scrambles.flatMap((moves) => moves.split(" ")));
    expect([...used].sort()).toEqual([...MOVES].sort());
  });

  test("has no redundant moves, and not many more than 50", () => {
    for (const moves of scrambles.map((s) => s.split(" "))) {
      expect(moves.length).toBeLessThanOrEqual(55);
      moves.forEach((move, i) => {
        // Moves about one axis commute, so none of them may turn the same layers as another.
        const next = moves.slice(i + 1);
        const end = next.findIndex((other) => axisOf(other) !== axisOf(move));
        const run = end < 0 ? next : next.slice(0, end);
        const blockOf = (m: string) => m.replace(/[2']$/, "");
        expect(run.map(blockOf)).not.toContain(blockOf(move));
      });
    }
  });

  test("takes at least two moves to solve", () => {
    for (const state of states) {
      expect(isSolved(state)).toBe(false);
      for (const move of MOVES)
        expect(isSolved(apply(move, state))).toBe(false);
    }
  });

  test("a solved cube is drawn again", () => {
    // Never swap: 7 draws for the corners, 7 for twists of 0, and 23 each for the edge pieces and the centres.
    const last = 1 - 2 ** -30;
    const solved = [
      ...times(7, () => last),
      ...times(7, () => 0),
      ...times(46, () => last),
    ];
    expect(scramble("444", { rng: scripted(solved, seeded(1)) })).toBe(
      scramble("444", { rng: seeded(1) }),
    );
  });

  test("every corner is equally often in each place, twisted each way", () => {
    for (const corner of CORNERS.slice(1)) {
      const at = states.map((state) => state.indexOf(corner[0]!));
      expectUniform(count(at), 7 * 3);
    }
  });

  test("every edge piece is equally often in each place", () => {
    const perms = states.map((state) => permutation(EDGES, state));
    for (const piece of EDGES.keys())
      expectUniform(count(perms.map((perm) => perm.indexOf(piece))), 24);
  });

  test("two edge pieces that belong together are no more often next to each other than others", () => {
    /** The faces of an edge piece, which only its neighbour shares. */
    const facesOf = (piece: number) =>
      EDGES[piece]!.map((place) => places[place]!.face).join("");
    const neighbours = range(24).flatMap((a) =>
      range(a)
        .filter((b) => facesOf(a) === facesOf(b))
        .map((b) => [a, b] as const),
    );
    expect(neighbours).toHaveLength(12);
    const paired = states.flatMap((state) => {
      const perm = permutation(EDGES, state);
      return neighbours.filter(
        ([a, b]) => facesOf(perm[a]!) === facesOf(perm[b]!),
      );
    });
    expectFrequency(paired.length, 12 * SAMPLES, 1 / 23);
  });

  test("every centre place has each colour equally often", () => {
    for (const [place] of CENTRES)
      expectUniform(
        count(states.map((state) => places[state[place!]!]!.face)),
        6,
      );
  });

  test("corners and edge pieces are odd or even independently", () => {
    const parities = states.map((state) =>
      [CORNERS, EDGES].map((kind) => isOdd(permutation(kind, state))).join(),
    );
    expectUniform(count(parities), 4);
  });

  test("the same seed gives the same scramble, and different seeds differ", () => {
    const from = (seed: number) => scramble("444", { rng: seeded(seed) });
    expect(from(3)).toBe(from(3));
    expect(from(3)).not.toBe(from(4));
  });

  test("takes no option but rng", () => {
    // @ts-expect-error also rejected at compile time
    expect(() => scramble("444", { cases: ["T"] })).toThrow(/"cases".*rng/);
  });
});

test("only 444 builds the tables of the 4x4x4", () => {
  const [others, all] = inFreshProcess(`
    const rng = Math.random;
    for (const type of ["333", "222", "555", "clock", "minx"]) cubeKit.scramble(type, { rng });
    const others = bytes();
    cubeKit.scramble("444", { rng });
    return [others, bytes()];
  `) as [number, number];
  expect(others).toBeLessThan(10e6);
  expect(all).toBeGreaterThan(others + 20e6);
});
