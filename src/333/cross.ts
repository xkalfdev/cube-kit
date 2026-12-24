/** Samples cubes whose cross, or cross and one F2L pair, is a limited number of face turns from solved. */
import { free, randomCube } from "./constraints";
import {
  ALL_CORNERS,
  CROSS_EDGES,
  NON_CROSS_EDGES,
  ORIENTATIONS,
  SOLVED,
  type Cube,
  type Orbit,
} from "./cube";
import { randomInt, type Rng } from "../random";
import { faceOf, isRedundant, MOVE_COUNT, MOVE_CUBES } from "./turns";

/** No cross needs more moves than this, and some need as many. */
export const MAX_CROSS_LENGTH = 8;
/** Likewise for the cross and the easiest pair: on some cubes every pair needs 10. */
export const MAX_XCROSS_LENGTH = 10;

type Kind = keyof Cube;

/**
 * A piece's position and orientation as one number: position * orientations + orientation. Corners and edges
 * both have 24. Several pieces are numbered together by reading their places as digits.
 */
const PLACES = 24;

/** `table[place * MOVE_COUNT + move]` is where the move takes the piece at `place`. */
function buildPlaceMoves(kind: Kind): Uint8Array {
  const orientations = ORIENTATIONS[kind];
  const table = new Uint8Array(PLACES * MOVE_COUNT);
  MOVE_CUBES.forEach((cube, move) => {
    const { perm, ori } = cube[kind];
    perm.forEach((from, to) => {
      for (let o = 0; o < orientations; o++)
        table[(from * orientations + o) * MOVE_COUNT + move] =
          to * orientations + ((o + ori[to]!) % orientations);
    });
  });
  return table;
}

const UNSEEN = 0xff;

/** Moves from solved to every arrangement of some pieces, given each one's move table and solved place. */
function explore(moves: readonly Uint8Array[], solved: readonly number[]) {
  const start = solved.reduce((index, place) => index * PLACES + place, 0);
  const distances = new Uint8Array(PLACES ** solved.length).fill(UNSEEN);
  distances[start] = 0;
  /** Every reachable arrangement, nearest first. */
  const order = [start];
  const last = moves.length - 1;
  /** Where each piece's row starts in its move table. */
  const rows = new Array<number>(moves.length).fill(0);
  // `order` grows while it is walked: it is also the breadth-first queue.
  for (const index of order) {
    const distance = distances[index]! + 1;
    for (let i = last, rest = index; i >= 0; i--) {
      const place = rest % PLACES;
      rows[i] = place * MOVE_COUNT;
      rest = (rest - place) / PLACES;
    }
    for (let move = 0; move < MOVE_COUNT; move++) {
      let next = 0;
      for (let i = 0; i <= last; i++)
        next = next * PLACES + moves[i]![rows[i]! + move]!;
      if (distances[next] !== UNSEEN) continue;
      distances[next] = distance;
      order.push(next);
    }
  }
  return { distances, order: Uint32Array.from(order) };
}

/** Each slot's corner and edge: front right, front left, back left, back right. */
const PAIRS = [
  { corner: 4, edge: 8 },
  { corner: 5, edge: 9 },
  { corner: 6, edge: 10 },
  { corner: 7, edge: 11 },
] as const;

function buildCrossTables() {
  const cornerMoves = buildPlaceMoves("corners");
  const edgeMoves = buildPlaceMoves("edges");
  const cross = explore(
    CROSS_EDGES.map(() => edgeMoves),
    CROSS_EDGES.map((edge) => edge * ORIENTATIONS.edges),
  );
  return {
    cornerMoves,
    edgeMoves,
    cross: cross.distances,
    crossOrder: cross.order,
    /** How many crosses are within each distance. */
    crossesWithin: Array.from(
      { length: MAX_CROSS_LENGTH + 1 },
      (_, limit) =>
        cross.order.findLastIndex((index) => cross.distances[index]! <= limit) +
        1,
    ),
    pairs: PAIRS.map(
      ({ corner, edge }) =>
        explore(
          [cornerMoves, edgeMoves],
          [corner * ORIENTATIONS.corners, edge * ORIENTATIONS.edges],
        ).distances,
    ),
  };
}

let tables: ReturnType<typeof buildCrossTables> | undefined;

/** Built on the first call, so that types which don't need them never pay for them. */
const getCrossTables = () => (tables ??= buildCrossTables());

/** A uniformly random cube among those whose cross can be solved in at most `length` moves. */
export function randomEasyCross(rng: Rng, length: number): Cube {
  const { crossOrder, crossesWithin } = getCrossTables();
  // Every cross belongs to equally many cubes, so a uniform cross completed at random is a uniform cube.
  let index =
    crossOrder[
      randomInt(rng, crossesWithin[Math.min(length, MAX_CROSS_LENGTH)]!)
    ]!;
  const perm: (number | undefined)[] = SOLVED.edges.perm.map(() => undefined);
  const ori = [...SOLVED.edges.ori];
  for (const edge of CROSS_EDGES.toReversed()) {
    const place = index % PLACES;
    index = Math.floor(index / PLACES);
    perm[place >> 1] = edge;
    ori[place >> 1] = place & 1;
  }
  // The other edges are shuffled anyway, but one of them has to make the flips add up.
  if (ori.reduce((a, b) => a + b, 0) % 2 === 1)
    ori[perm.indexOf(undefined)] = 1;
  const others = [...NON_CROSS_EDGES];
  const edges: Orbit = {
    perm: perm.map((edge) => edge ?? others.shift()!),
    ori,
  };
  return randomCube(rng, {
    start: { corners: SOLVED.corners, edges },
    corners: free(ALL_CORNERS),
    edges: free(NON_CROSS_EDGES),
  });
}

/** Whether the cross and at least one pair can be solved together in at most `length` moves. */
function hasEasyXcross(cube: Cube, length: number): boolean {
  const { cornerMoves, edgeMoves, cross, pairs } = getCrossTables();
  const placeOf = (kind: Kind, piece: number): number => {
    const position = cube[kind].perm.indexOf(piece);
    return position * ORIENTATIONS[kind] + cube[kind].ori[position]!;
  };

  /** Depth-first, cutting off where the cross alone or the pair alone is already too far. */
  function search(
    pair: Uint8Array,
    dr: number,
    df: number,
    dl: number,
    db: number,
    corner: number,
    edge: number,
    left: number,
    lastFace: number,
  ): boolean {
    const crossDistance =
      cross[((dr * PLACES + df) * PLACES + dl) * PLACES + db]!;
    const pairDistance = pair[corner * PLACES + edge]!;
    if (crossDistance > left || pairDistance > left) return false;
    if (crossDistance === 0 && pairDistance === 0) return true;
    for (let move = 0; move < MOVE_COUNT; move++) {
      const face = faceOf(move);
      if (isRedundant(face, lastFace)) continue;
      if (
        search(
          pair,
          edgeMoves[dr * MOVE_COUNT + move]!,
          edgeMoves[df * MOVE_COUNT + move]!,
          edgeMoves[dl * MOVE_COUNT + move]!,
          edgeMoves[db * MOVE_COUNT + move]!,
          cornerMoves[corner * MOVE_COUNT + move]!,
          edgeMoves[edge * MOVE_COUNT + move]!,
          left - 1,
          face,
        )
      )
        return true;
    }
    return false;
  }

  return PAIRS.some(({ corner, edge }, slot) =>
    search(
      pairs[slot]!,
      placeOf("edges", 4),
      placeOf("edges", 5),
      placeOf("edges", 6),
      placeOf("edges", 7),
      placeOf("corners", corner),
      placeOf("edges", edge),
      length,
      -1,
    ),
  );
}

/** With a working random source, about one try in 96 succeeds at the shortest lengths and more at longer ones. */
const MAX_TRIES = 10_000;

/** A uniformly random cube among those whose cross and one pair can be solved in at most `length` moves. */
export function randomEasyXcross(rng: Rng, length: number): Cube {
  // All of these cubes have an easy cross. Picking among those and keeping the ones that qualify needs few
  // tries, and doesn't favour cubes with several easy pairs as picking the pair first would.
  for (let i = 0; i < MAX_TRIES; i++) {
    const cube = randomEasyCross(rng, length);
    if (hasEasyXcross(cube, length)) return cube;
  }
  throw new Error(
    `No easy XCross in ${MAX_TRIES} tries; is rng returning random numbers?`,
  );
}
