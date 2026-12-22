/** The practice states of the Roux and Mehta steps. Corners and edges are numbered as in `Orbit`. */
import { free, randomCube } from "./constraints";
import { LAST_SIX_EDGES, MIDDLE_EDGES, U_LAYER, type Cube } from "./cube";
import { withOffset } from "./offsets";
import { randomInt, type Rng } from "../random";

/** All but DLF and DBL. */
const SIX_CORNERS = [...U_LAYER, 4, 7];
/** The U edges and DR. */
const FIVE_EDGES = [...U_LAYER, 4];
/** All but DL, FL and BL. */
const NINE_EDGES = [...U_LAYER, 4, 5, 7, 8, 11];

/** `sbrx`: DL, FL, BL, DLF and DBL solved. */
export const drawSbrx = withOffset(
  (rng) =>
    randomCube(rng, {
      corners: free(SIX_CORNERS),
      edges: free(NINE_EDGES),
    }),
  "M",
);

/** `lse`: only UR, UL and the M-slice edges random, up to AUF. */
export const drawLse = withOffset(
  (rng) => randomCube(rng, { edges: free(LAST_SIX_EDGES), auf: true }),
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
    corners: free(U_LAYER),
    edges: { permute: FIVE_EDGES },
  });
