/**
 * A model of the 4x4x4: its places, its moves and its random states.
 *
 * It has three kinds of sticker that never mix, 24 of each: those of the 8 corners, one of each of the 24 edge
 * pieces, and the 24 centres. A place of any kind is named by a corner of the cube and the order of its faces,
 * clockwise. With `URF`:
 * - the corner sticker on U at the corner URF;
 * - the edge piece between U and R, on the side of that corner. Its sticker on U is the one that is followed, and
 *   its neighbour, on the side of UBR, is `RUB`;
 * - the centre on U next to that corner.
 */
import { compose, type Perm } from "../groups";
import { randomInt, type Rng } from "../random";
import { CORNER_NAMES } from "../333/cube";
import { FACES } from "../333/turns";

/** The names of the places. Each corner has three in a row, the first of them on U or D. */
export const NAMES: readonly string[] = CORNER_NAMES.flatMap(
  ([a, b, c]: string) => [a! + b! + c!, b! + c! + a!, c! + a! + b!],
);
/** How many places there are of each kind. In a state, the corners come first, then the edges and the centres. */
export const KIND = NAMES.length;
export const EDGES = KIND;
export const CENTRES = 2 * KIND;

/** The faces around each face, clockwise. */
const AROUND: Readonly<Record<string, string>> = {
  ...{ U: "RFLB", R: "UBDF", F: "URDL" },
  ...{ D: "FRBL", L: "UFDB", B: "ULDR" },
};

/**
 * What turning some layers clockwise about `face` does. A place that has `face` as the first, second or third
 * letter of its name turns if that number is below `depths`, which has one entry for each kind of place.
 */
function quarterTurn(face: string, depths: readonly number[]): Perm {
  const around = AROUND[face]!;
  const turned = NAMES.map((name) =>
    NAMES.indexOf(
      name.replace(
        new RegExp(`[${around}]`, "g"),
        (letter) => around[(around.indexOf(letter) + 1) % 4]!,
      ),
    ),
  );
  const perm = Array.from({ length: 3 * KIND }, (_, i) => i);
  depths.forEach((depth, kind) => {
    NAMES.forEach((name, from) => {
      // Places on the opposite face don't have the letter, and get a 3.
      if (`${name}${face}`.indexOf(face) < depth)
        perm[kind * KIND + turned[from]!] = kind * KIND + from;
    });
  });
  return perm;
}

const powers = (once: Perm): Perm[] => {
  const twice = compose(once, once);
  return [once, twice, compose(twice, once)];
};

/**
 * The blocks of layers that turn: the six faces as numbered in the 3x3x3, then Uw, Rw and Fw. The blocks of an
 * axis are 3 apart. They reach every state up to a rotation, as turning the other half of the cube does the same.
 */
export const BLOCK_NAMES = [...FACES, "Uw", "Rw", "Fw"];
export const axisOf = (block: number): number => block % 3;

/** A move is `block * 3`, plus 0 to 2 for one to three quarter turns. For face turns that is as in the 3x3x3. */
export const blockOf = (move: number): number => Math.floor(move / 3);
export const inverseMove = (move: number): number => move + 2 - 2 * (move % 3);

/** 1 for the odd permutations of the edge pieces: quarter turns of an inner layer. */
export const oddOnEdges = (move: number): number =>
  move >= 18 && move % 3 !== 1 ? 1 : 0;

/** Turning `block` straight after `last` repeats it, or is a redundant order of moves about one axis. */
export const isRedundant = (block: number, last: number): boolean =>
  block <= last && axisOf(block) === axisOf(last);

/** A state says for each place what is there, by the place where that is on the solved cube. */
export type State = Perm;

function buildMoves() {
  const moves = BLOCK_NAMES.flatMap((name) =>
    powers(quarterTurn(name[0]!, name.length > 1 ? [3, 3, 3] : [3, 2, 1])),
  );
  /** For each face, the whole cube turned about it by one to three quarter turns. */
  const about = [...FACES].map((face) => powers(quarterTurn(face, [4, 4, 4])));
  const upright = moves[0]!.map((_, i) => i);
  const tilts = [upright, ...about[1]!, about[2]![0]!, about[2]![2]!];
  /** The whole cube in all 24 orientations. */
  const rotations = tilts.flatMap((tilt) =>
    [upright, ...about[0]!].map((spin) => compose(tilt, spin)),
  );
  return { moves, about, rotations };
}

let built: ReturnType<typeof buildMoves> | undefined;
/** What the moves and rotations do to a solved cube. */
export const getMoves = () => (built ??= buildMoves());

/** The face that a place on a face of the solved cube, or a sticker from there, belongs to. */
export const faceAt = (place: number): number =>
  FACES.indexOf(NAMES[place % KIND]!.charAt(0));

/** The first place of the kind that starts at `kind` whose name starts with `letters`. */
export const placeOn = (letters: string, kind: number): number =>
  kind + NAMES.findIndex((name) => name.startsWith(letters));

/** Solved, or one move away from it, in any orientation; centres count by colour. */
export function isTooEasy(state: State): boolean {
  const { moves, rotations } = getMoves();
  const isSolved = (s: State) =>
    rotations.some((rotation) =>
      s.every((from, place) =>
        place < CENTRES
          ? from === rotation[place]
          : faceAt(from) === faceAt(rotation[place]!),
      ),
    );
  return (
    isSolved(state) || moves.some((move) => isSolved(compose(state, move)))
  );
}

/** The numbers from `first` on, in a random order (Fisher-Yates). */
function shuffled(first: number, count: number, rng: Rng): number[] {
  const items = Array.from({ length: count }, (_, i) => first + i);
  for (let i = count - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/**
 * A random state, with every state equally likely, also when those that look the same count as one.
 *
 * Corners, edge pieces and centres are drawn independently, as the cube allows every combination: a quarter turn
 * of an inner layer is an odd permutation of the edge pieces and leaves the corners alone, a quarter turn of a face
 * is an odd one of the corners and an even one of the edge pieces, and whatever parity the centres then need can be
 * had by swapping two of the same colour. The twists of the corners are free but for their sum.
 *
 * - Each arrangement of the centres' colours is that of (4!)^6 arrangements of the 24 centres, so drawing the latter
 *   evenly draws the former evenly.
 * - Each state up to a rotation is drawn as any of 24, one for each way to hold it. They all differ, as no rotation
 *   leaves the corners as they are.
 */
export function randomState(rng: Rng): State {
  const corners = shuffled(0, 8, rng);
  const twists = corners.slice(1).map(() => randomInt(rng, 3));
  twists.push((3 * 7 - twists.reduce((sum, twist) => sum + twist, 0)) % 3);
  return [
    ...corners.flatMap((corner, i) =>
      [0, 1, 2].map((sticker) => corner * 3 + ((sticker + twists[i]!) % 3)),
    ),
    ...shuffled(EDGES, KIND, rng),
    ...shuffled(CENTRES, KIND, rng),
  ];
}
