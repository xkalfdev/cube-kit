import { randomInt, type Rng } from "./random";

/**
 * One kind of piece. `perm[i]` is the piece at position `i`, `ori[i]` its orientation.
 *
 * Corners: URF UFL ULB UBR DFR DLF DBL DRB, oriented 0-2 by the clockwise twist of their U/D sticker.
 * Edges: UR UF UL UB DR DF DL DB FR FL BL BR, flipped (1) when F or B quarter turns are needed to solve them.
 */
export interface Orbit {
  readonly perm: readonly number[];
  readonly ori: readonly number[];
}

export interface Cube {
  readonly corners: Orbit;
  readonly edges: Orbit;
}

/** Number of orientations of each kind of piece. */
export const ORIENTATIONS = { corners: 3, edges: 2 } as const;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const zeros = (n: number) => new Array<number>(n).fill(0);

export const SOLVED: Cube = {
  corners: { perm: range(8), ori: zeros(8) },
  edges: { perm: range(12), ori: zeros(12) },
};

/** `a` followed by `b`. */
export function multiply(a: Orbit, b: Orbit, orientations: number): Orbit {
  return {
    perm: b.perm.map((from) => a.perm[from]!),
    ori: b.perm.map((from, i) => (a.ori[from]! + b.ori[i]!) % orientations),
  };
}

export function invert(orbit: Orbit, orientations: number): Orbit {
  const perm = zeros(orbit.perm.length);
  const ori = zeros(orbit.perm.length);
  orbit.perm.forEach((piece, i) => {
    perm[piece] = i;
    ori[piece] = (orientations - orbit.ori[i]!) % orientations;
  });
  return { perm, ori };
}

export const multiplyCubes = (a: Cube, b: Cube): Cube => ({
  corners: multiply(a.corners, b.corners, ORIENTATIONS.corners),
  edges: multiply(a.edges, b.edges, ORIENTATIONS.edges),
});

export const invertCube = (cube: Cube): Cube => ({
  corners: invert(cube.corners, ORIENTATIONS.corners),
  edges: invert(cube.edges, ORIENTATIONS.edges),
});

/** Parity of a permutation: 0 for even, 1 for odd. */
export function parity(perm: readonly number[]): number {
  let odd = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) if (perm[i]! > perm[j]!) odd ^= 1;
  }
  return odd;
}

export const isSolved = ({ corners, edges }: Cube): boolean =>
  [corners, edges].every(({ perm, ori }) =>
    perm.every((piece, i) => piece === i && ori[i] === 0),
  );

/** A uniformly random permutation of 0..n-1 (Fisher-Yates). */
function randomPermutation(rng: Rng, n: number): number[] {
  const perm = range(n);
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  return perm;
}

/** Uniformly random orientations whose sum is 0: all but the last are free. */
function randomOrientations(
  rng: Rng,
  n: number,
  orientations: number,
): number[] {
  const ori = Array.from({ length: n - 1 }, () => randomInt(rng, orientations));
  const sum = ori.reduce((total, value) => total + value, 0);
  return [...ori, (orientations - (sum % orientations)) % orientations];
}

/** A uniformly random legal cube, which may be the solved one. */
export function randomCube(rng: Rng): Cube {
  const corners = randomPermutation(rng, 8);
  const edges = randomPermutation(rng, 12);
  // Swapping two fixed positions pairs each illegal permutation with one legal one, so this stays uniform.
  if (parity(corners) !== parity(edges))
    [edges[0], edges[1]] = [edges[1]!, edges[0]!];
  return {
    corners: {
      perm: corners,
      ori: randomOrientations(rng, 8, ORIENTATIONS.corners),
    },
    edges: {
      perm: edges,
      ori: randomOrientations(rng, 12, ORIENTATIONS.edges),
    },
  };
}
