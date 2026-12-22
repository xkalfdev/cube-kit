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

/** The corners in the order of `Orbit`. */
export const CORNER_NAMES = [
  ...(["URF", "UFL", "ULB", "UBR"] as const),
  ...(["DFR", "DLF", "DBL", "DRB"] as const),
];
/** The edges in the order of `Orbit`. */
export const EDGE_NAMES = [
  ...(["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB"] as const),
  ...(["FR", "FL", "BL", "BR"] as const),
];

/** A corner or edge, named by the faces it belongs to. */
export type PieceName =
  (typeof CORNER_NAMES)[number] | (typeof EDGE_NAMES)[number];

/** Number of orientations of each kind of piece. */
export const ORIENTATIONS = { corners: 3, edges: 2 } as const;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const zeros = (n: number) => new Array<number>(n).fill(0);

export const SOLVED: Cube = {
  corners: { perm: range(8), ori: zeros(8) },
  edges: { perm: range(12), ori: zeros(12) },
};

// Groups of pieces by number, for choosing which ones are random. Their order decides what a seed gives.
export const ALL_CORNERS = SOLVED.corners.perm;
export const ALL_EDGES = SOLVED.edges.perm;
/** The four corners or the four edges of the U layer. */
export const U_LAYER: readonly number[] = [0, 1, 2, 3];
export const CROSS_EDGES: readonly number[] = [4, 5, 6, 7];
export const MIDDLE_EDGES: readonly number[] = [8, 9, 10, 11];
export const NON_CROSS_EDGES = [...U_LAYER, ...MIDDLE_EDGES];
/** The U edges, DF and DB: what is left when both Roux blocks are solved. */
export const LAST_SIX_EDGES = [...U_LAYER, 5, 7];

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

const equal = (a: Orbit, b: Orbit): boolean =>
  a.perm.every((piece, i) => piece === b.perm[i] && a.ori[i] === b.ori[i]);

export const equalCubes = (a: Cube, b: Cube): boolean =>
  equal(a.corners, b.corners) && equal(a.edges, b.edges);

/** Parity of a permutation: 0 for even, 1 for odd. */
export function parity(perm: readonly number[]): number {
  let odd = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) if (perm[i]! > perm[j]!) odd ^= 1;
  }
  return odd;
}
