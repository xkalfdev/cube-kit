import type { PlacedPiece } from "./simulator";

/** mulberry32: a tiny seeded generator, so failures can be reproduced. */
export function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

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

/** Returns `draws` in turn, then carries on with `rest`. */
export function scripted(draws: number[], rest: () => number): () => number {
  const queue = [...draws];
  return () => queue.shift() ?? rest();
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

export const twistSum = (placed: PlacedPiece[]) =>
  placed.reduce((sum, { orientation }) => sum + orientation, 0);
