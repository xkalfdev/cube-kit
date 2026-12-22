/** Samples random cubes in which some pieces are solved or fixed and the rest are random. */
import {
  multiplyCubes,
  ORIENTATIONS,
  parity,
  SOLVED,
  type Cube,
  type Orbit,
} from "./cube";
import { randomInt, type Rng } from "./random";
import { getTables } from "./tables";

/** The random pieces of one kind, numbered as in `Orbit`. */
export interface RandomPieces {
  /** Pieces that trade places with each other at random. */
  readonly permute?: readonly number[];
  /** Pieces that are twisted or flipped at random, wherever they end up. */
  readonly orient?: readonly number[];
}

/** Random in both position and orientation. */
export const free = (pieces: readonly number[]): RandomPieces => ({
  permute: pieces,
  orient: pieces,
});

export interface Constraints {
  readonly corners?: RandomPieces;
  readonly edges?: RandomPieces;
  /**
   * Where the pieces are before the random ones trade places, and how each position is twisted. Solved by
   * default. Its permutation parity may be illegal if there are two random pieces of one kind to correct it.
   */
  readonly start?: Cube;
  /** Finish with a random turn of the U layer. */
  readonly auf?: boolean;
}

/** The solved permutation with `pieces` shuffled among themselves (Fisher-Yates). */
function shuffle(
  rng: Rng,
  solved: readonly number[],
  pieces: readonly number[],
): number[] {
  const perm = [...solved];
  for (let i = pieces.length - 1; i > 0; i--)
    swap(perm, pieces[i]!, pieces[randomInt(rng, i + 1)]!);
  return perm;
}

function swap(perm: number[], a: number, b: number): void {
  [perm[a], perm[b]] = [perm[b]!, perm[a]!];
}

/** Gives `pieces` random orientations whose sum is 0: all but the last are free. */
function orient(
  rng: Rng,
  perm: readonly number[],
  pieces: readonly number[],
  orientations: number,
): Orbit {
  let left = pieces.length;
  let sum = 0;
  const ori = perm.map((piece) => {
    if (!pieces.includes(piece)) return 0;
    const value =
      --left > 0
        ? randomInt(rng, orientations)
        : (orientations - (sum % orientations)) % orientations;
    sum += value;
    return value;
  });
  return { perm, ori };
}

/** A uniformly random legal cube among those matching the constraints, which may be the solved one. */
export function randomCube(
  rng: Rng,
  { corners = {}, edges = {}, start = SOLVED, auf = false }: Constraints,
): Cube {
  const { permute: freeCorners = [], orient: twisted = [] } = corners;
  const { permute: freeEdges = [], orient: flipped = [] } = edges;
  const cornerPerm = shuffle(rng, SOLVED.corners.perm, freeCorners);
  const edgePerm = shuffle(rng, SOLVED.edges.perm, freeEdges);
  const parities = [cornerPerm, edgePerm, start.corners.perm, start.edges.perm];
  if (parities.reduce((sum, perm) => sum + parity(perm), 0) % 2 === 1) {
    // Swapping two fixed pieces pairs each illegal permutation with one legal one, so this stays uniform.
    if (freeEdges.length > 1) swap(edgePerm, freeEdges[0]!, freeEdges[1]!);
    else swap(cornerPerm, freeCorners[0]!, freeCorners[1]!);
  }
  const random: Cube = {
    corners: orient(rng, cornerPerm, twisted, ORIENTATIONS.corners),
    edges: orient(rng, edgePerm, flipped, ORIENTATIONS.edges),
  };
  const cube = multiplyCubes(random, start);
  const quarterTurns = auf ? randomInt(rng, 4) : 0;
  return quarterTurns === 0
    ? cube
    : multiplyCubes(cube, getTables().moveCubes[quarterTurns - 1]!);
}
