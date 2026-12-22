/**
 * Move and pruning tables for the two-phase solver.
 *
 * Ported from min2phase by Chen Shuang (https://github.com/cs0x7f/min2phase), used under the MIT licence;
 * see LICENSE. As there, pruning tables are shrunk by the 16 symmetries that preserve the U/D axis. Unlike
 * there, the search itself moves plain coordinates and only looks up their symmetry class for pruning.
 */
import {
  invertCube,
  multiply,
  multiplyCubes,
  ORIENTATIONS,
  parity,
  SOLVED,
  type Cube,
  type Orbit,
} from "./cube";

/** Faces are numbered U R F D L B, so opposite faces differ by 3. Move = face * 3 + quarter turns - 1. */
export const FACE_TURNS: readonly Cube[] = [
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

/** The phase 2 moves, which keep the cube inside <U, D, R2, L2, F2, B2>. */
export const PHASE2_MOVES: readonly number[] = [
  0, 1, 2, 9, 10, 11, 4, 13, 7, 16,
];

/** Row length of the phase 1 move tables, which cover every move. */
export const PHASE1_MOVE_COUNT = FACE_TURNS.length * 3;
/** Row length of the phase 2 move tables, which cover `PHASE2_MOVES`. */
export const PHASE2_MOVE_COUNT = PHASE2_MOVES.length;

/**
 * Each phase's pruning tables are shrunk by 2 ** bits symmetries; see `buildSymmetries`. A symmetry index is
 * packed into the low bits of a `classOf` entry, and of an index into a conjugate table.
 */
export const PHASE1_SYMMETRY_BITS = 3;
export const PHASE2_SYMMETRY_BITS = 4;

type Kind = keyof Cube;

/** A symmetry of the cube with its inverse. Reflections also reverse the direction of corner twists. */
interface Symmetry {
  readonly by: Cube;
  readonly inverse: Cube;
  readonly mirrored: boolean;
}

/** by^-1 * orbit * by */
function conjugate(
  orbit: Orbit,
  { by, inverse, mirrored }: Symmetry,
  kind: Kind,
): Orbit {
  const s = by[kind];
  const t = inverse[kind];
  const n = ORIENTATIONS[kind];
  const perm: number[] = [];
  const ori: number[] = [];
  for (let i = 0; i < s.perm.length; i++) {
    const from = s.perm[i]!;
    const piece = orbit.perm[from]!;
    const twist = orbit.ori[from]!;
    perm.push(t.perm[piece]!);
    ori.push(((mirrored ? n - twist : twist) + s.ori[i]! + t.ori[piece]!) % n);
  }
  return { perm, ori };
}

/**
 * The 16 symmetries that preserve the U/D axis. The first 8 also preserve the F/B axis, and with it the
 * meaning of edge orientation, so only those apply to phase 1.
 */
function buildSymmetries(): Symmetry[] {
  const untwisted = SOLVED.corners.ori;
  const unflipped = SOLVED.edges.ori;
  const quarterY: Cube = {
    corners: { perm: [3, 0, 1, 2, 7, 4, 5, 6], ori: untwisted },
    edges: {
      perm: [3, 0, 1, 2, 7, 4, 5, 6, 11, 8, 9, 10],
      ori: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
    },
  };
  const halfZ: Cube = {
    corners: { perm: [5, 4, 7, 6, 1, 0, 3, 2], ori: untwisted },
    edges: { perm: [6, 5, 4, 7, 2, 1, 0, 3, 9, 8, 11, 10], ori: unflipped },
  };
  const mirrorLR: Cube = {
    corners: { perm: [1, 0, 3, 2, 5, 4, 7, 6], ori: untwisted },
    edges: { perm: [2, 1, 0, 3, 6, 5, 4, 7, 9, 8, 11, 10], ori: unflipped },
  };
  let cubes = [SOLVED];
  for (const generator of [
    mirrorLR,
    halfZ,
    multiplyCubes(quarterY, quarterY),
    quarterY,
  ]) {
    cubes = [...cubes, ...cubes.map((cube) => multiplyCubes(cube, generator))];
  }
  return cubes.map((by, i) => ({
    by,
    inverse: invertCube(by),
    // The mirror is the first generator, so exactly the odd entries contain it.
    mirrored: i % 2 === 1,
  }));
}

/** Numbers one aspect of a cube. The solved cube is always 0. */
interface Coordinate {
  readonly kind: Kind;
  readonly size: number;
  index(orbit: Orbit): number;
  /** Any orbit with the given index; aspects the coordinate ignores are unspecified. */
  example(index: number): Orbit;
}

/** Lexicographic rank of the permutation at `offset`, whose values also start at `offset`. */
function permutationCoordinate(
  kind: Kind,
  offset: number,
  length: number,
): Coordinate {
  let size = 1;
  for (let n = 2; n <= length; n++) size *= n;
  return {
    kind,
    size,
    index({ perm }) {
      let index = 0;
      for (let i = 0; i < length; i++) {
        let smaller = 0;
        for (let j = i + 1; j < length; j++)
          if (perm[offset + j]! < perm[offset + i]!) smaller++;
        index = index * (length - i) + smaller;
      }
      return index;
    },
    example(index) {
      const digits: number[] = [];
      for (let base = 1; base <= length; base++) {
        digits.unshift(index % base);
        index = Math.floor(index / base);
      }
      const { perm, ori } = SOLVED[kind];
      const left = perm.slice(offset, offset + length);
      const chosen = digits.flatMap((digit) => left.splice(digit, 1));
      return {
        perm: [
          ...perm.slice(0, offset),
          ...chosen,
          ...perm.slice(offset + length),
        ],
        ori,
      };
    },
  };
}

/** All orientations but the last, which the others determine, read as digits. */
function orientationCoordinate(kind: Kind): Coordinate {
  const base = ORIENTATIONS[kind];
  const { perm } = SOLVED[kind];
  return {
    kind,
    size: base ** (perm.length - 1),
    index: ({ ori }) =>
      ori.slice(0, -1).reduce((index, digit) => index * base + digit, 0),
    example(index) {
      const ori: number[] = [];
      let sum = 0;
      for (let i = 1; i < perm.length; i++) {
        ori.unshift(index % base);
        sum += index % base;
        index = Math.floor(index / base);
      }
      return { perm, ori: [...ori, (base - (sum % base)) % base] };
    },
  };
}

/** Which positions hold the four pieces `first`..`first + 3`, in any order. */
function locationCoordinate(kind: Kind, first: number): Coordinate {
  const { perm: solved, ori } = SOLVED[kind];
  const isTracked = (piece: number) => piece >= first && piece < first + 4;
  const maskOf = (perm: readonly number[]) =>
    perm.reduce(
      (mask, piece, i) => (isTracked(piece) ? mask | (1 << i) : mask),
      0,
    );
  const bits = (mask: number) => solved.filter((i) => (mask >> i) & 1).length;

  const others = Array.from(
    { length: 1 << solved.length },
    (_, mask) => mask,
  ).filter((mask) => bits(mask) === 4 && mask !== maskOf(solved));
  const masks = [maskOf(solved), ...others];
  const indexOf = new Uint16Array(1 << solved.length);
  masks.forEach((mask, i) => (indexOf[mask] = i));

  return {
    kind,
    size: masks.length,
    index: ({ perm }) => indexOf[maskOf(perm)]!,
    example(index) {
      const mask = masks[index]!;
      const tracked = solved.filter(isTracked);
      const rest = solved.filter((piece) => !isTracked(piece));
      return {
        perm: solved.map((i) => ((mask >> i) & 1 ? tracked : rest).shift()!),
        ori,
      };
    },
  };
}

/** `locationCoordinate` for the U corners, doubled by the parity of the whole corner permutation. */
function cornerLocationAndParityCoordinate(): Coordinate {
  const location = locationCoordinate("corners", 0);
  return {
    kind: "corners",
    size: location.size * 2,
    index: (orbit) =>
      location.index(orbit) + location.size * parity(orbit.perm),
    example(index) {
      const orbit = location.example(index % location.size);
      if (parity(orbit.perm) === Math.floor(index / location.size))
        return orbit;
      // Swapping two U corners changes the parity but not where the U corners are.
      const swap = [1, 0, 2, 3, 4, 5, 6, 7];
      return { ...orbit, perm: orbit.perm.map((piece) => swap[piece]!) };
    },
  };
}

/** All 18 face turns as cubes. */
function buildMoveCubes(): Cube[] {
  return FACE_TURNS.flatMap((turn) => {
    const half = multiplyCubes(turn, turn);
    return [turn, half, multiplyCubes(half, turn)];
  });
}

/** `table[index * moves.length + m]` is the coordinate after `moves[m]`. */
function buildMoveTable(
  coordinate: Coordinate,
  moves: readonly number[],
  moveCubes: readonly Cube[],
): Uint16Array {
  const { kind, size } = coordinate;
  const table = new Uint16Array(size * moves.length);
  const continuesTurn = (move: number, m: number) =>
    move % 3 > 0 && moves[m - 1] === move - 1;
  for (let i = 0; i < size; i++) {
    const orbit = coordinate.example(i);
    moves.forEach((move, m) => {
      if (continuesTurn(move, m)) return;
      const turned = multiply(
        orbit,
        moveCubes[move]![kind],
        ORIENTATIONS[kind],
      );
      table[i * moves.length + m] = coordinate.index(turned);
    });
  }
  // Repeating a quarter turn is a table lookup, which is much cheaper than turning a cube.
  moves.forEach((move, m) => {
    if (!continuesTurn(move, m)) return;
    const quarter = m - (move % 3);
    for (let row = 0; row < table.length; row += moves.length) {
      table[row + m] = table[table[row + m - 1]! * moves.length + quarter]!;
    }
  });
  return table;
}

/** `table[index * symmetries.length + s]` is the coordinate after conjugating by symmetry `s`. */
function buildConjugateTable(
  coordinate: Coordinate,
  symmetries: readonly Symmetry[],
): Uint16Array {
  const table = new Uint16Array(coordinate.size * symmetries.length);
  for (let i = 0; i < coordinate.size; i++) {
    const orbit = coordinate.example(i);
    symmetries.forEach((symmetry, s) => {
      table[i * symmetries.length + s] = coordinate.index(
        conjugate(orbit, symmetry, coordinate.kind),
      );
    });
  }
  return table;
}

/** A coordinate grouped into classes that are equal up to symmetry. */
interface SymmetryClasses {
  /** One coordinate from each class. */
  readonly representatives: readonly number[];
  /** Coordinate -> class * symmetries + s, where conjugating by `s` gives the class's representative. */
  readonly classOf: Uint16Array;
  /** Per class, the symmetries that map its representative to itself. */
  readonly stabilisers: readonly (readonly number[])[];
}

function buildClasses(
  coordinate: Coordinate,
  symmetries: readonly Symmetry[],
): SymmetryClasses {
  const unseen = 0xffff;
  const classOf = new Uint16Array(coordinate.size).fill(unseen);
  const representatives: number[] = [];
  const stabilisers: number[][] = [];
  for (let i = 0; i < coordinate.size; i++) {
    if (classOf[i] !== unseen) continue;
    const orbit = coordinate.example(i);
    const stabiliser: number[] = [];
    symmetries.forEach(({ by, inverse, mirrored }, s) => {
      const undo = { by: inverse, inverse: by, mirrored };
      const member = coordinate.index(conjugate(orbit, undo, coordinate.kind));
      classOf[member] = representatives.length * symmetries.length + s;
      if (member === i) stabiliser.push(s);
    });
    representatives.push(i);
    stabilisers.push(stabiliser);
  }
  return { representatives, classOf, stabilisers };
}

/**
 * Where a pruning table keeps a pair of coordinates: `packedClass` is the `classOf` entry of the first, `raw`
 * is the second. Both are conjugated by the symmetry that takes the first to its class's representative.
 *
 * A plain function over flat arrays because the search spends most of its time here; closures that hide the
 * layout were over 50% slower.
 */
export function pruningIndex(
  packedClass: number,
  raw: number,
  rawConjugates: Uint16Array,
  rawSize: number,
  symmetryBits: number,
): number {
  const symmetry = packedClass & ((1 << symmetryBits) - 1);
  const conjugated = rawConjugates[(raw << symmetryBits) | symmetry]!;
  return (packedClass >> symmetryBits) * rawSize + conjugated;
}

/** Lower bounds on the moves needed to bring two coordinates to 0 together, found breadth-first. */
function buildPruningTable(
  { representatives, classOf, stabilisers }: SymmetryClasses,
  classMoves: Uint16Array,
  rawMoves: Uint16Array,
  rawConjugates: Uint16Array,
  moveCount: number,
): Uint8Array {
  const rawSize = rawMoves.length / moveCount;
  const symmetryBits = Math.log2(rawConjugates.length / rawSize);
  const unseen = 0xff;
  const table = new Uint8Array(representatives.length * rawSize).fill(unseen);
  table[0] = 0;

  let frontier = [0];
  for (let distance = 1; frontier.length > 0; distance++) {
    const next: number[] = [];
    for (const entry of frontier) {
      const raw = entry % rawSize;
      const row = representatives[(entry - raw) / rawSize]! * moveCount;
      for (let m = 0; m < moveCount; m++) {
        const moved = pruningIndex(
          classOf[classMoves[row + m]!]!,
          rawMoves[raw * moveCount + m]!,
          rawConjugates,
          rawSize,
          symmetryBits,
        );
        if (table[moved] !== unseen) continue;
        const movedRaw = moved % rawSize;
        const classStart = moved - movedRaw;
        // A representative with symmetry of its own reaches several equivalent entries at once.
        for (const symmetry of stabilisers[classStart / rawSize]!) {
          const reached =
            classStart + rawConjugates[(movedRaw << symmetryBits) | symmetry]!;
          if (table[reached] !== unseen) continue;
          table[reached] = distance;
          next.push(reached);
        }
      }
    }
    frontier = next;
  }
  return table;
}

function buildTables() {
  const moveCubes = buildMoveCubes();
  const symmetries = buildSymmetries();
  const flipSafeSymmetries = symmetries.slice(0, 1 << PHASE1_SYMMETRY_BITS);

  const phase1 = (coordinate: Coordinate) => ({
    ...coordinate,
    moves: buildMoveTable(coordinate, [...moveCubes.keys()], moveCubes),
    conjugates: buildConjugateTable(coordinate, flipSafeSymmetries),
  });
  const twist = phase1(orientationCoordinate("corners"));
  const flip = phase1(orientationCoordinate("edges"));
  const slice = phase1(locationCoordinate("edges", 8));
  const twistClasses = buildClasses(twist, flipSafeSymmetries);
  const flipClasses = buildClasses(flip, flipSafeSymmetries);

  const phase2Moves = (coordinate: Coordinate) =>
    buildMoveTable(coordinate, PHASE2_MOVES, moveCubes);
  const cornerPerm = permutationCoordinate("corners", 0, 8);
  const edgePerm = permutationCoordinate("edges", 0, 8);
  const slicePerm = permutationCoordinate("edges", 8, 4);
  const cornerSet = cornerLocationAndParityCoordinate();
  const cornerPermMoves = phase2Moves(cornerPerm);
  const edgePermMoves = phase2Moves(edgePerm);
  const slicePermMoves = phase2Moves(slicePerm);
  const slicePermConjugates = buildConjugateTable(slicePerm, symmetries);
  const cornerSetConjugates = buildConjugateTable(cornerSet, symmetries);
  const cornerPermClasses = buildClasses(cornerPerm, symmetries);
  const edgePermClasses = buildClasses(edgePerm, symmetries);

  return {
    moveCubes,
    twist,
    flip,
    slice,
    twistClassOf: twistClasses.classOf,
    flipClassOf: flipClasses.classOf,
    twistSlicePruning: buildPruningTable(
      twistClasses,
      twist.moves,
      slice.moves,
      slice.conjugates,
      PHASE1_MOVE_COUNT,
    ),
    flipSlicePruning: buildPruningTable(
      flipClasses,
      flip.moves,
      slice.moves,
      slice.conjugates,
      PHASE1_MOVE_COUNT,
    ),
    twistFlipPruning: buildPruningTable(
      twistClasses,
      twist.moves,
      flip.moves,
      flip.conjugates,
      PHASE1_MOVE_COUNT,
    ),

    cornerPerm,
    edgePerm,
    slicePerm,
    cornerSet,
    cornerPermMoves,
    edgePermMoves,
    slicePermMoves,
    slicePermConjugates,
    cornerSetConjugates,
    /** The corner location and parity that go with each corner permutation. */
    cornerSetOf: Uint8Array.from({ length: cornerPerm.size }, (_, i) =>
      cornerSet.index(cornerPerm.example(i)),
    ),
    cornerPermClassOf: cornerPermClasses.classOf,
    edgePermClassOf: edgePermClasses.classOf,
    cornerSlicePruning: buildPruningTable(
      cornerPermClasses,
      cornerPermMoves,
      slicePermMoves,
      slicePermConjugates,
      PHASE2_MOVE_COUNT,
    ),
    edgeCornerSetPruning: buildPruningTable(
      edgePermClasses,
      edgePermMoves,
      phase2Moves(cornerSet),
      cornerSetConjugates,
      PHASE2_MOVE_COUNT,
    ),
  };
}

let tables: ReturnType<typeof buildTables> | undefined;

/** The solver's tables, built on the first call. */
export const getTables = () => (tables ??= buildTables());
