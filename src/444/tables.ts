/** The tables of the 4x4x4 solver. See `solver.ts` for the phases. */
import { EDGE_NAMES } from "../333/cube";
import {
  CENTRES,
  EDGES,
  faceAt,
  getMoves,
  KIND,
  NAMES,
  oddOnEdges,
} from "./cube";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const bitCount = (mask: number): number => {
  let count = 0;
  for (; mask; mask &= mask - 1) count++;
  return count;
};

/** The moves of some blocks, with all their turns or only the half turns. */
const allTurns = (...blocks: number[]) =>
  blocks.flatMap((block) => [3 * block, 3 * block + 1, 3 * block + 2]);
const halfTurns = (...blocks: number[]) => blocks.map((b) => 3 * b + 1);

// Blocks are U R F D L B Uw Rw Fw.
export const PHASE2_MOVES = [
  ...allTurns(0, 1, 2, 3, 4, 5, 7),
  ...halfTurns(6, 8),
];
export const PHASE3_MOVES = [
  ...allTurns(0, 3, 1, 4),
  ...halfTurns(2, 5, 6, 7, 8),
];
export const PHASE4_MOVES = [
  ...allTurns(0, 3),
  ...halfTurns(1, 4, 2, 5, 6, 7, 8),
];

export const UNSEEN = 0xff;

/**
 * Moves needed from each of `size` positions to the nearest of `goals`, found breadth-first. Positions that need
 * more than `limit`, or can't get there, stay `UNSEEN`.
 *
 * `expand` puts where each move leads from a position into `moved`. It does all moves at once because a call for
 * each of them takes most of the time in engines without a JIT. The inverse of every move must be a move too.
 */
function distances(
  size: number,
  goals: readonly number[],
  moveCount: number,
  expand: (position: number, moved: Uint32Array) => void,
  limit = UNSEEN - 1,
): Uint8Array {
  const table = new Uint8Array(size).fill(UNSEEN);
  for (const goal of goals) table[goal] = 0;
  const moved = new Uint32Array(moveCount);
  let frontier = goals;
  let filled = goals.length;
  let distance = 1;
  // While few are filled, go on from those that the last pass has reached.
  for (; frontier.length > 0 && distance <= limit; distance++) {
    if (filled * 2 > size) break;
    const reached: number[] = [];
    for (const position of frontier) {
      expand(position, moved);
      for (let m = 0; m < moveCount; m++) {
        const next = moved[m]!;
        if (table[next] !== UNSEEN) continue;
        table[next] = distance;
        reached.push(next);
      }
    }
    frontier = reached;
    filled += reached.length;
  }
  // Then few are left, so look from each of those for one that the last pass has reached, and stop at the first.
  // Moves can be undone by moves, so whatever leads there can also be reached from there.
  for (
    let found = frontier.length > 0;
    found && distance <= limit;
    distance++
  ) {
    found = false;
    for (let position = 0; position < size; position++) {
      if (table[position] !== UNSEEN) continue;
      expand(position, moved);
      for (let m = 0; m < moveCount; m++) {
        if (table[moved[m]!] !== distance - 1) continue;
        table[position] = distance;
        found = true;
        break;
      }
    }
  }
  return table;
}

/** Everything that `moves` can turn `start` into. */
function orbit<T>(start: T, moves: readonly ((item: T) => T)[]): Set<T> {
  const seen = new Set([start]);
  // A set's iteration includes what is added on the way.
  for (const item of seen) for (const move of moves) seen.add(move(item));
  return seen;
}

/** For every mask, the bits of `to` that belong to its bits, put together. */
function translateMasks(to: readonly number[]): Uint32Array {
  const table = new Uint32Array(1 << to.length);
  to.forEach((bits, i) => {
    // The masks whose highest bit is `i` are the ones below it with that bit added.
    const start = 1 << i;
    for (let mask = 0; mask < start; mask++)
      table[start + mask] = table[mask]! | bits;
  });
  return table;
}

/** Numbers the ways to choose `chosen` of `places`, each given as a mask, and tables what moves do to them. */
function choices(places: number, chosen: number) {
  const masks = range(1 << places).filter((mask) => bitCount(mask) === chosen);
  const indexOf = new Uint16Array(1 << places);
  masks.forEach((mask, i) => (indexOf[mask] = i));
  return {
    masks,
    indexOf,
    /** `from` has, for each move, where the content of each place comes from. */
    moveTable: (from: readonly (readonly number[])[]) => {
      const table = new Uint16Array(masks.length * from.length);
      from.forEach((sources, m) => {
        const moved = translateMasks(
          sources.map((_, place) => 1 << sources.indexOf(place)),
        );
        for (let i = 0; i < masks.length; i++)
          table[i * from.length + m] = indexOf[moved[masks[i]!]!]!;
      });
      return table;
    },
  };
}

/** What `moves` do to `places` only, which they must keep among themselves. */
const restrict = (moves: readonly number[], places: readonly number[]) =>
  moves.map((move) => {
    const perm = getMoves().moves[move]!;
    return places.map((place) => places.indexOf(perm[place]!));
  });

/** The centre places on the two faces of an axis, first those of U, R or F. */
export const centresOn = (axis: number): number[] =>
  [axis, axis + 3].flatMap((face) =>
    range(KIND)
      .map((i) => CENTRES + i)
      .filter((place) => faceAt(place) === face),
  );
const SOLVED_FACE = 0b1111;

/** Bits in each half of a mask of the 24 centre places, which is too large to look up at once. */
const HALF = 12;

/** Numbers the ways to choose 8 of the 24 centre places, given as masks. */
function numberMasks() {
  // A mask is numbered by its high half, and then by its low one among those with the bits that are left.
  const ofCount = range(9).map((count) =>
    range(1 << HALF).filter((mask) => bitCount(mask) === count),
  );
  const lowIndex = new Uint16Array(1 << HALF);
  for (const lows of ofCount) lows.forEach((mask, i) => (lowIndex[mask] = i));
  const highStart = new Int32Array(1 << HALF);
  const masks: number[] = [];
  for (let high = 0; high < 1 << HALF; high++) {
    highStart[high] = masks.length;
    for (const low of ofCount[8 - bitCount(high)] ?? [])
      masks.push((high << HALF) | low);
  }
  return { highStart, lowIndex, masks };
}

type Halves = readonly (readonly [low: Uint32Array, high: Uint32Array])[];

/** On its own so that the solver's tables don't keep `masks`, which only building them needs. */
const expandNumbers =
  (
    { highStart, lowIndex, masks }: ReturnType<typeof numberMasks>,
    halves: Halves,
  ) =>
  (i: number, moved: Uint32Array): void => {
    const mask = masks[i]!;
    const low = mask & 0xfff;
    const high = mask >>> HALF;
    for (let m = 0; m < halves.length; m++) {
      const half = halves[m]!;
      const next = half[0][low]! | half[1][high]!;
      moved[m] = highStart[next >>> HALF]! + lowIndex[next & 0xfff]!;
    }
  };

/** Phase 1: which of the 24 centre places have the colours of one axis. */
function buildPhase1() {
  const { moves } = getMoves();
  /** Where each move takes the marked places among the first and the last 12. */
  const halves: Halves = moves.map((perm) => {
    const to = range(KIND).map(
      (place) => 1 << (perm.indexOf(CENTRES + place) - CENTRES),
    );
    return [translateMasks(to.slice(0, HALF)), translateMasks(to.slice(HALF))];
  });
  const move = (mask: number, m: number): number => {
    const [low, high] = halves[m]!;
    return low[mask & 0xfff]! | high[mask >>> HALF]!;
  };

  const numbers = numberMasks();
  const { highStart, lowIndex } = numbers;
  const index = (mask: number): number =>
    highStart[mask >>> HALF]! + lowIndex[mask & 0xfff]!;
  const goal = centresOn(1).reduce((mask, p) => mask | (1 << (p - CENTRES)), 0);
  const pruning = distances(
    numbers.masks.length,
    [index(goal)],
    moves.length,
    expandNumbers(numbers, halves),
  );
  return { move, pruning, distance: (mask: number) => pruning[index(mask)]! };
}

/**
 * Phase 2: which of the 16 centre places off the R/L axis have the colours of one axis, and the parity of the
 * edge pieces. Quarter turns of inner layers are odd and end here, so it must be even.
 */
function buildPhase2() {
  const places = [...centresOn(0), ...centresOn(2)];
  const { masks, indexOf, moveTable } = choices(16, 8);
  const count = PHASE2_MOVES.length;
  const separated = moveTable(restrict(PHASE2_MOVES, places));
  const table = new Uint16Array(masks.length * 2 * count);
  for (let i = 0; i < masks.length; i++)
    for (let m = 0; m < count; m++)
      for (const odd of [0, 1])
        table[(2 * i + odd) * count + m] =
          2 * separated[i * count + m]! + (odd ^ oddOnEdges(PHASE2_MOVES[m]!));
  const goals = [0x00ff, 0xff00].map((mask) => 2 * indexOf[mask]!);
  return {
    /** `mask` is of all 24 centre places. */
    indexOf: (mask: number) => {
      let choice = 0;
      for (let i = 0; i < places.length; i++)
        choice |= ((mask >> (places[i]! - CENTRES)) & 1) << i;
      return indexOf[choice]!;
    },
    moves: table,
    pruning: distances(masks.length * 2, goals, count, (i, moved) => {
      for (let m = 0; m < count; m++) moved[m] = table[i * count + m]!;
    }),
  };
}

/** The names of the edge places between two faces: `UR` has `URF` and `RUB`. */
const edgePlacesOf = (edge: string): number[] =>
  range(KIND)
    .filter((i) =>
      [edge, edge.charAt(1) + edge.charAt(0)].includes(NAMES[i]!.slice(0, 2)),
    )
    .map((i) => EDGES + i);

/**
 * The two edge places of each edge, in the order of `EDGE_NAMES`, split so that `moves` only take first places to
 * first ones and second to second. That needs one axis whose faces only make half turns, like the inner layers.
 */
function sidesOf(moves: readonly number[]): [number[], number[]] {
  const firsts = orbit(
    EDGES,
    moves.map((m) => (place: number) => getMoves().moves[m]![place]!),
  );
  const pairs = EDGE_NAMES.map(edgePlacesOf);
  return [
    pairs.map((pair) => pair.find((place) => firsts.has(place))!),
    pairs.map((pair) => pair.find((place) => !firsts.has(place))!),
  ];
}

/** Which of the 8 centre places of an axis have the colour of one of its faces. */
function buildAxisCentres() {
  const { masks, indexOf, moveTable } = choices(8, 4);
  const axes = [0, 1, 2].map((axis) => {
    const places = centresOn(axis);
    const phase3 = moveTable(restrict(PHASE3_MOVES, places));
    const phase4 = moveTable(restrict(PHASE4_MOVES, places));
    const halves = halfTurns(0, 1, 2, 3, 4, 5, 6, 7, 8);
    const byHalves = moveTable(restrict(halves, places));
    /** The arrangements that half turns can solve. */
    const easy = orbit(
      indexOf[SOLVED_FACE]!,
      halves.map((_, m) => (i: number) => byHalves[i * halves.length + m]!),
    );
    return { places, phase3, phase4, easy: [...easy] };
  });
  return { count: masks.length, indexOf, axes };
}

/** The table of phase 3 stops here. It hardly ever takes more moves, and filling the rest would take seconds. */
export const PHASE3_LIMIT = 6;

/** Phase 3 looks at four of the 12 edges at a time: where their first pieces are, and where their second. */
function buildPhase3(
  axisCentres: AxisCentres,
  [firsts, seconds]: readonly [number[], number[]],
) {
  const { masks, indexOf, moveTable } = choices(12, 4);
  const count = PHASE3_MOVES.length;
  const first = moveTable(restrict(PHASE3_MOVES, firsts));
  const second = moveTable(restrict(PHASE3_MOVES, seconds));
  const { phase3: centres, easy } = axisCentres.axes[1]!;
  const size = masks.length;
  const index = (a: number, b: number, centre: number) =>
    (a * size + b) * axisCentres.count + centre;
  const middle = indexOf[0xf00]!;
  const pruning = distances(
    size * size * axisCentres.count,
    easy.map((centre) => index(middle, middle, centre)),
    count,
    (i, moved) => {
      const centre = i % axisCentres.count;
      const edges = (i - centre) / axisCentres.count;
      const b = edges % size;
      const a = (edges - b) / size;
      for (let m = 0; m < count; m++)
        moved[m] =
          (first[a * count + m]! * size + second[b * count + m]!) *
            axisCentres.count +
          centres[centre * count + m]!;
    },
    PHASE3_LIMIT,
  );
  return { masks, indexOf, index, first, second, pruning };
}

/** The rank of a permutation of 0..n-1 among all of them, for n up to 8. */
export function rank(perm: readonly number[]): number {
  // The 4 bits at `4 * i` count the numbers below `i` that are still to come.
  let smaller = 0x76543210;
  let index = 0;
  for (let i = 0; i < perm.length; i++) {
    const shift = perm[i]! << 2;
    index = index * (perm.length - i) + ((smaller >> shift) & 7);
    // One less for every larger number.
    smaller -= 0x11111110 << shift;
  }
  return index;
}

function unrank(index: number, n: number): number[] {
  const digits: number[] = [];
  for (let base = 1; base <= n; base++) {
    digits.unshift(index % base);
    index = Math.floor(index / base);
  }
  const left = range(n);
  return digits.flatMap((digit) => left.splice(digit, 1));
}

/** What phase 4 moves do to the pairing of some edges: for the first place of each, where the partner is. */
function pairingMoves(
  firsts: readonly number[],
  seconds: readonly number[],
): Uint16Array {
  const n = firsts.length;
  const from = restrict(PHASE4_MOVES, firsts);
  const to = restrict(PHASE4_MOVES, seconds).map((perm) =>
    perm.map((_, place) => perm.indexOf(place)),
  );
  const size = range(n).reduce((product, i) => product * (i + 1), 1);
  const table = new Uint16Array(size * PHASE4_MOVES.length);
  const moved = new Array<number>(n).fill(0);
  for (let i = 0; i < size; i++) {
    const pairing = unrank(i, n);
    for (let m = 0; m < from.length; m++) {
      const sources = from[m]!;
      const targets = to[m]!;
      for (let e = 0; e < n; e++) moved[e] = targets[pairing[sources[e]!]!]!;
      table[i * from.length + m] = rank(moved);
    }
  }
  return table;
}

type AxisCentres = ReturnType<typeof buildAxisCentres>;
type Axis = AxisCentres["axes"][number];

/** Phase 4: how the edges are paired, separately for the middle layer and the other two, and all centres. */
function buildPhase4(
  axisCentres: AxisCentres,
  [firsts, seconds]: readonly [number[], number[]],
) {
  const count = PHASE4_MOVES.length;
  const outer = pairingMoves(firsts.slice(0, 8), seconds.slice(0, 8));
  const justMiddle = pairingMoves(firsts.slice(8), seconds.slice(8));
  const isSlice = PHASE4_MOVES.map((m) => (m >= 18 ? 1 : 0));
  // Also whether the cube is one that a 3x3x3 can't have, which every turn of inner layers changes.
  const middle = new Uint16Array(justMiddle.length * 2);
  for (let i = 0; i < 24; i++)
    for (let m = 0; m < count; m++)
      for (const odd of [0, 1])
        middle[(2 * i + odd) * count + m] =
          2 * justMiddle[i * count + m]! + (odd ^ isSlice[m]!);
  const [u, r, f] = axisCentres.axes as [Axis, Axis, Axis];
  /** Only the arrangements on the axes R/L and F/B that half turns can solve come up. */
  const centreIndex = (up: number, right: number, front: number) =>
    (up * r.easy.length + r.easy.indexOf(right)) * f.easy.length +
    f.easy.indexOf(front);
  const centres = new Uint16Array(
    axisCentres.count * r.easy.length * f.easy.length * count,
  );
  for (let up = 0; up < axisCentres.count; up++)
    for (const right of r.easy)
      for (const front of f.easy)
        for (let m = 0; m < count; m++)
          centres[centreIndex(up, right, front) * count + m] = centreIndex(
            u.phase4[up * count + m]!,
            r.phase4[right * count + m]!,
            f.phase4[front * count + m]!,
          );
  // A solved cube can be held upside down too, which swaps the faces of two axes.
  const same = axisCentres.indexOf[SOLVED_FACE]!;
  const swapped = axisCentres.indexOf[SOLVED_FACE << 4]!;
  const goals = [
    centreIndex(same, same, same),
    centreIndex(same, swapped, swapped),
    centreIndex(swapped, same, swapped),
    centreIndex(swapped, swapped, same),
  ];
  // Both tables also follow the middle edges.
  const middleSize = middle.length / count;
  const withMiddle = (table: Uint16Array, goalsOf: number[]) =>
    distances(
      (table.length / count) * middleSize,
      goalsOf.map((goal) => goal * middleSize),
      count,
      (i, moved) => {
        const mid = i % middleSize;
        const row = ((i - mid) / middleSize) * count;
        for (let m = 0; m < count; m++)
          moved[m] = table[row + m]! * middleSize + middle[mid * count + m]!;
      },
    );
  return {
    outer,
    middle,
    middleSize,
    centres,
    centreIndex,
    edgePruning: withMiddle(outer, [0]),
    centrePruning: withMiddle(centres, goals),
  };
}

function buildTables() {
  const axisCentres = buildAxisCentres();
  // As in phase 3, but with each axis as the one whose faces only make half turns.
  const sides = [0, 1, 2].map((axis) =>
    sidesOf([
      ...allTurns(...[0, 1, 2, 3, 4, 5].filter((face) => face % 3 !== axis)),
      ...halfTurns(axis, axis + 3, 6, 7, 8),
    ]),
  );
  /** For each place, on which side it is: a bit for each axis. */
  const sideOf = new Uint8Array(CENTRES);
  sides.forEach(([firsts], axis) => {
    for (const place of firsts) sideOf[place]! |= 1 << axis;
  });
  return {
    phase1: buildPhase1(),
    phase2: buildPhase2(),
    axisCentres,
    sides,
    sideOf,
    phase3: buildPhase3(axisCentres, sides[2]!),
    phase4: buildPhase4(axisCentres, sides[2]!),
  };
}

let tables: ReturnType<typeof buildTables> | undefined;

/** The solver's tables, built on the first call. */
export const getTables = () => (tables ??= buildTables());
