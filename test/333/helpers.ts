import {
  apply,
  fingerprint,
  PIECE_NAMES,
  pieces,
  SOLVED,
  type Cube,
  type PlacedPiece,
} from "./simulator";

/**
 * Random draws that make `333` sample a cube with the given permutations and nothing twisted or flipped.
 *
 * This follows the package's draw order: two Fisher-Yates shuffles from the last position down (corners, then
 * edges), then orientations. If that order changes, the tests using it fail and this needs updating.
 */
export function drawsFor(corners: number[], edges: number[]): number[] {
  const shuffle = (target: number[]) => {
    const current = target.map((_, i) => i);
    const draws: number[] = [];
    for (let i = target.length - 1; i > 0; i--) {
      const j = current.indexOf(target[i]!);
      [current[i], current[j]] = [current[j]!, current[i]!];
      draws.push((j + 0.5) / (i + 1));
    }
    return draws;
  };
  const orientations = new Array<number>(7 + 11).fill(0);
  return [...shuffle(corners), ...shuffle(edges), ...orientations];
}

export const FACE_TURNS = /^[URFDLB][2']?( [URFDLB][2']?)*$/;

/** Whether some face turns twice with at most the opposite face turning in between, as in `R L R`. */
export function hasRedundantTurn(moves: string): boolean {
  const opposite: Record<string, string> = {
    U: "D",
    D: "U",
    R: "L",
    L: "R",
    F: "B",
    B: "F",
  };
  const faces = moves.split(" ").map((move) => move.charAt(0));
  return faces.some(
    (face, i) =>
      face === faces[i - 1] ||
      (face === faces[i - 2] && opposite[face] === faces[i - 1]),
  );
}

export function isOddPermutation(placed: PlacedPiece[]): boolean {
  let inversions = 0;
  placed.forEach((a, i) =>
    placed
      .slice(i + 1)
      .forEach((b) => (inversions += Number(a.piece > b.piece))),
  );
  return inversions % 2 === 1;
}

/** Every turn of the U layer, none included. */
export const AUF = ["", "U", "U2", "U'"];

/** The solved cube after each of those, as fingerprints. */
export const SOLVED_UP_TO_AUF: readonly string[] = AUF.map((turn) =>
  fingerprint(apply(turn)),
);

/** Whether `algorithm` solves the cube from some angle, up to AUF. */
export const isSolvedBy = (algorithm: string, cube: Cube): boolean =>
  AUF.some((turn) =>
    SOLVED_UP_TO_AUF.includes(fingerprint(apply(`${turn} ${algorithm}`, cube))),
  );

/** The cubes a single face turn away from solved, as fingerprints. */
export const SINGLE_TURNS: ReadonlySet<string> = new Set(
  [..."URFDLB"].flatMap((face) =>
    ["", "2", "'"].map((suffix) => fingerprint(apply(face + suffix))),
  ),
);

/** The piece at a position, by name. */
export type Placed = Record<string, { piece: string; orientation: number }>;

/** What is in every position, by name. This looks only at where the pieces are, not at the centres. */
export const placed = (cube: Cube): Placed =>
  Object.fromEntries(
    (["corner", "edge"] as const).flatMap((kind) =>
      pieces(cube, kind).map(({ piece, orientation }, i) => [
        PIECE_NAMES[kind][i]!,
        { piece: PIECE_NAMES[kind][piece]!, orientation },
      ]),
    ),
  );

/** Pieces that take each other's places, each with this many orientations. */
export interface RandomPieces {
  names: readonly string[];
  orientations: number;
}

/** Whether the U corners are only turned as a whole, by AUF. */
export function cornersAreCyclic(at: Placed): boolean {
  const names: readonly string[] = PIECE_NAMES.corner.slice(0, 4);
  const order = names.map((name) => names.indexOf(at[name]!.piece));
  return order.every((piece, i) => piece === (order[0]! + i) % 4);
}

const stickerKey = ({ position, normal }: Cube[number]) =>
  `${position}/${normal}`;
const HOME_COLOURS = new Map(SOLVED.map((s) => [stickerKey(s), s.colour]));

/** Whether everything below the last layer is solved, leaving out the FR slot if `slot` is false. */
export const isF2lSolved = (cube: Cube, slot = true): boolean =>
  cube
    .filter(({ position: [x, y, z] }) => y < 1 && (slot || x !== 1 || z !== 1))
    .every(
      (sticker) => sticker.colour === HOME_COLOURS.get(stickerKey(sticker)),
    );

export const twistSum = (placed: PlacedPiece[]) =>
  placed.reduce((sum, { orientation }) => sum + orientation, 0);
