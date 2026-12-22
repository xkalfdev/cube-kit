/** Scrambles to a random element of the group that a few moves generate. */
import { ORIENTATIONS, SOLVED, type Cube, type Orbit } from "./cube";
import { compose, groupSampler, invert, type Perm } from "../groups";
import { rotationAfter } from "./offsets";
import { drawCube } from "./draw";
import { redraw, scrambler } from "../options";
import type { Rng } from "../random";
import { wordFinder, type Move } from "../words";
import { generate } from "./solver";
import { cubeAfter, FACES } from "./turns";

/** A range of points. */
type Block = readonly [start: number, end: number];

/**
 * A whole cube, centres included, as one permutation of points: the 3 orientations of each of the 8 corners,
 * the 2 of each of the 12 edges, then the centres U R F D L B.
 */
const CORNERS: Block = [0, 24];
const EDGES: Block = [24, 48];
const CENTRES: Block = [48, 54];
/** Tracked together by the search: apart, they say much less about how far <M, U> is from solved. */
const EDGES_AND_CENTRES: Block = [24, 54];

const pointsIn = ([start, end]: Block): number[] =>
  Array.from({ length: end - start }, (_, i) => start + i);

/** The points of one kind of piece: `start + piece * orientations + orientation`. */
const orbitPoints = (
  { perm, ori }: Orbit,
  start: number,
  orientations: number,
): Perm =>
  perm.flatMap((piece, i) =>
    Array.from(
      { length: orientations },
      (_, o) => start + piece * orientations + ((o + ori[i]!) % orientations),
    ),
  );

const pointsOf = (corners: Orbit, edges: Orbit, centres: Perm): Perm => [
  ...orbitPoints(corners, CORNERS[0], ORIENTATIONS.corners),
  ...orbitPoints(edges, EDGES[0], ORIENTATIONS.edges),
  ...centres.map((centre) => CENTRES[0] + centre),
];

/** The inverse of `orbitPoints`. */
const orbitAt = (points: Perm, [start, end]: Block, orientations: number) => {
  // Each position's first point says it all.
  const first = points
    .slice(start, end)
    .filter((_, i) => i % orientations === 0)
    .map((point) => point - start);
  return {
    perm: first.map((point) => Math.floor(point / orientations)),
    ori: first.map((point) => point % orientations),
  };
};

/** The corners and edges of a cube whose centres are solved. */
const cubeAt = (points: Perm): Cube => ({
  corners: orbitAt(points, CORNERS, ORIENTATIONS.corners),
  edges: orbitAt(points, EDGES, ORIENTATIONS.edges),
});

const SOLVED_CENTRES = [0, 1, 2, 3, 4, 5];

/** One clockwise quarter turn of everything a scramble or a group's generators may turn. */
function quarterTurns() {
  const [U, R, F, D, L, B] = [...FACES].map((face) => {
    const { corners, edges } = cubeAfter(face);
    return pointsOf(corners, edges, SOLVED_CENTRES);
  });
  // The slice between L and R, turning like L: up goes to front, front to down.
  const M = pointsOf(
    SOLVED.corners,
    {
      perm: [0, 3, 2, 7, 4, 1, 6, 5, 8, 9, 10, 11],
      ori: [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0],
    },
    [5, 1, 0, 2, 4, 3],
  );
  const Rw = compose(R!, invert(M));
  const x = compose(Rw, invert(L!));
  return { U: U!, R: R!, F: F!, D: D!, L: L!, B: B!, M, Rw, x };
}

type Turn = keyof ReturnType<typeof quarterTurns>;
type Generator = Turn | `${Turn}2`;

/** The moves of a group. A half turn generates only itself; a quarter turn, all three turns. */
function movesOf(generators: readonly Generator[]): Move[] {
  const turns = quarterTurns();
  return generators.flatMap((name, generator) => {
    const layer = name.replace("2", "") as Turn;
    const quarter = turns[layer];
    const half = compose(quarter, quarter);
    const double = { name: `${layer}2`, generator, perm: half };
    if (name !== layer) return [double];
    return [
      { name: layer, generator, perm: quarter },
      double,
      { name: `${layer}'`, generator, perm: compose(half, quarter) },
    ];
  });
}

/** A scrambler whose tables are built on its first call. */
function lazyScrambler(build: () => (rng: Rng) => string[]) {
  let draw: ReturnType<typeof build> | undefined;
  return scrambler((rng) => (draw ??= build())(rng).join(" "));
}

/** For groups small enough to solve using only their own moves. The scramble is as short as possible. */
const smallGroup = (generators: readonly Generator[]) =>
  lazyScrambler(() => {
    const moves = movesOf(generators);
    const sample = groupSampler(moves.map(({ perm }) => perm));
    const find = wordFinder(moves, [CORNERS, EDGES_AND_CENTRES].map(pointsIn));
    // The words are the shortest, so only solved cubes and those one turn away have fewer than two moves.
    return (rng) =>
      redraw((r) => {
        const word = find(sample(r));
        return word.length >= 2 ? word : undefined;
      }, rng);
  });

/** `2gen`: a random element of <U, R>, using only those moves. */
export const scramble2gen = smallGroup(["U", "R"]);

/** `2genl`: a random element of <U, L>, using only those moves. */
export const scramble2genl = smallGroup(["U", "L"]);

/** `half`: a random element of the half-turn group, using only half turns. */
export const scrambleHalf = smallGroup(["U2", "R2", "F2", "D2", "L2", "B2"]);

/** `roux`: a random element of <M, U>, using only those moves. The centres may end up offset by M. */
export const scrambleRoux = smallGroup(["M", "U"]);

/**
 * For groups too large for `smallGroup`: the main solver finds the scramble, so it may turn any face. If the
 * group moved the centres, a rotation at the end puts them where they belong.
 */
const largeGroup = (generators: readonly Generator[]) =>
  lazyScrambler(() => {
    const sample = groupSampler(movesOf(generators).map(({ perm }) => perm));
    const rotations = movesOf(["x"]);
    return (rng) => {
      const cube = drawCube((r) => {
        const target = sample(r);
        const [topCentre] = CENTRES;
        const rotation = rotations.find(
          ({ perm }) => perm[topCentre] === target[topCentre],
        );
        return {
          ...cubeAt(rotation ? compose(target, invert(rotation.perm)) : target),
          // `x` turns like R.
          rotateLike: rotation?.name.replace("x", "R"),
        };
      }, rng);
      return [...generate(cube), ...rotationAfter(cube)];
    };
  });

/**
 * `3gen_F`: a random element of <U, R, F>. The state can be solved with those moves, but the scramble itself
 * may use any face.
 */
export const scramble3genF = largeGroup(["U", "R", "F"]);

/**
 * `3gen_L`: a random element of <U, R, L>. The state can be solved with those moves, but the scramble itself
 * may use any face.
 */
export const scramble3genL = largeGroup(["U", "R", "L"]);

/**
 * `RrU`: a random element of <R, Rw, U>. The state can be solved with those moves, but the scramble itself
 * may use any face. It ends with a whole-cube rotation (`x`, `x2` or `x'`) when the state moves the centres.
 */
export const scrambleRrU = largeGroup(["R", "Rw", "U"]);

/**
 * `333drud`: a random element of <U, D, R2, L2, F2, B2>. The state can be solved with those moves, but the
 * scramble itself may use any turn of any face.
 */
export const scramble333drud = largeGroup(["U", "D", "R2", "L2", "F2", "B2"]);
