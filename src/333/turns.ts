/**
 * Face turns: how they are numbered, written and applied.
 *
 * Faces are numbered U R F D L B, so opposite faces differ by 3. A move is a number too: each face has three in a
 * row, for 1 to 3 clockwise quarter turns. Only this module knows how to get from one to the other.
 */
import { invertCube, multiplyCubes, SOLVED, type Cube } from "./cube";

export const FACES = "URFDLB";
/** What follows the face for 1 to 3 quarter turns. */
const SUFFIXES = ["", "2", "'"];

/** Each face turned clockwise once. */
const QUARTER_TURNS: readonly Cube[] = [
  {
    corners: { perm: [3, 0, 1, 2, 4, 5, 6, 7], ori: [0, 0, 0, 0, 0, 0, 0, 0] },
    edges: {
      perm: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
      ori: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    corners: { perm: [4, 1, 2, 0, 7, 5, 6, 3], ori: [2, 0, 0, 1, 1, 0, 0, 2] },
    edges: {
      perm: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0],
      ori: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    corners: { perm: [1, 5, 2, 3, 0, 4, 6, 7], ori: [1, 2, 0, 0, 2, 1, 0, 0] },
    edges: {
      perm: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],
      ori: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
    },
  },
  {
    corners: { perm: [0, 1, 2, 3, 5, 6, 7, 4], ori: [0, 0, 0, 0, 0, 0, 0, 0] },
    edges: {
      perm: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
      ori: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    corners: { perm: [0, 2, 6, 3, 4, 1, 5, 7], ori: [0, 1, 2, 0, 0, 2, 1, 0] },
    edges: {
      perm: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],
      ori: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
  },
  {
    corners: { perm: [0, 1, 3, 7, 4, 5, 2, 6], ori: [0, 0, 1, 2, 0, 0, 2, 1] },
    edges: {
      perm: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
      ori: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
    },
  },
];

export const moveOf = (face: number, quarterTurns: number): number =>
  face * 3 + quarterTurns - 1;
export const faceOf = (move: number): number => Math.floor(move / 3);
export const quarterTurnsOf = (move: number): number => (move % 3) + 1;
export const inverseMove = (move: number): number =>
  moveOf(faceOf(move), 4 - quarterTurnsOf(move));

/** Turning `face` straight after `last` repeats it, or is the redundant order of two opposite faces. */
export const isRedundant = (face: number, last: number): boolean =>
  face === last || face === last - 3;

/** What each move is called, such as `U2`. */
export const MOVE_NAMES: readonly string[] = [...FACES].flatMap((face) =>
  SUFFIXES.map((suffix) => face + suffix),
);

/** What each move does to a solved cube. */
export const MOVE_CUBES: readonly Cube[] = QUARTER_TURNS.flatMap((once) => {
  const twice = multiplyCubes(once, once);
  return [once, twice, multiplyCubes(twice, once)];
});

export const MOVE_COUNT = MOVE_CUBES.length;

/** A solved cube with U turned by 0 to 3 quarter turns. */
export const U_TURNS: readonly Cube[] = [SOLVED, ...MOVE_CUBES.slice(0, 3)];

/** A solved cube after `algorithm`, made of face turns. */
export const cubeAfter = (algorithm: string): Cube =>
  algorithm
    .split(" ")
    .map((name) => MOVE_CUBES[MOVE_NAMES.indexOf(name)]!)
    .reduce(multiplyCubes);

/** The cube that `algorithm`, made of face turns, solves. */
export const solvedBy = (algorithm: string): Cube =>
  invertCube(cubeAfter(algorithm));
