/** The practice states of the Roux and Mehta steps. Corners and edges are numbered as in `Orbit`. */
import { randomCube, type RandomPieces } from "./constraints";
import type { Cube } from "./cube";
import { withOffset } from "./offsets";
import { randomInt, type Rng } from "./random";

/** Random in both position and orientation. */
const free = (pieces: readonly number[]): RandomPieces => ({
  permute: pieces,
  orient: pieces,
});

/** All but DLF and DBL. */
const SIX_CORNERS = [0, 1, 2, 3, 4, 7];
const U_CORNERS = [0, 1, 2, 3];
/** The U edges and DR. */
const FIVE_EDGES = [0, 1, 2, 3, 4];
const MIDDLE_EDGES = [8, 9, 10, 11];

/** `sbrx`: DL, FL, BL, DLF and DBL solved. */
export const drawSbrx = withOffset(
  (rng) =>
    randomCube(rng, {
      corners: free(SIX_CORNERS),
      edges: free([0, 1, 2, 3, 4, 5, 7, 8, 11]),
    }),
  "M",
);

/** `lse`: only UR, UL and the M-slice edges random, up to AUF. */
export const drawLse = withOffset(
  (rng) => randomCube(rng, { edges: free([0, 1, 2, 3, 5, 7]), auf: true }),
  "M",
);

/** `mt3qb`: DF, DL, DB, DLF and DBL solved. */
export const drawMt3qb = withOffset(
  (rng) =>
    randomCube(rng, {
      corners: free(SIX_CORNERS),
      edges: free([...FIVE_EDGES, ...MIDDLE_EDGES]),
    }),
  "E",
);

/** `mteole`: as `mt3qb`, with all but one of the middle-layer edges solved. */
export const drawMteole = withOffset((rng) => {
  const unsolved = MIDDLE_EDGES[randomInt(rng, MIDDLE_EDGES.length)]!;
  const cube = randomCube(rng, {
    corners: free(SIX_CORNERS),
    edges: free([...FIVE_EDGES, unsolved]),
  });
  const { perm, ori } = cube.edges;
  // With that edge solved too, the same cube could come from all four positions and be too likely.
  return perm[unsolved] === unsolved && ori[unsolved] === 0 ? undefined : cube;
}, "E");

/** `mttdr`: as `mt3qb`, with the middle layer solved and all edges oriented. */
export const drawMttdr = (rng: Rng): Cube =>
  randomCube(rng, {
    corners: free(SIX_CORNERS),
    edges: { permute: FIVE_EDGES },
  });

/** `mt6cp`: as `mttdr`, with all corners oriented. */
export const drawMt6cp = (rng: Rng): Cube =>
  randomCube(rng, {
    corners: { permute: SIX_CORNERS },
    edges: { permute: FIVE_EDGES },
  });

/** `mtl5ep`: only DR and the U edges permuted. */
export const drawMtl5ep = (rng: Rng): Cube =>
  randomCube(rng, { edges: { permute: FIVE_EDGES } });

/** `mtcdrll`: U corners random, DR and the U edges permuted. */
export const drawMtcdrll = (rng: Rng): Cube =>
  randomCube(rng, {
    corners: free(U_CORNERS),
    edges: { permute: FIVE_EDGES },
  });
