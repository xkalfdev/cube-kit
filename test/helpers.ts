import { expect } from "bun:test";
import {
  apply,
  fingerprint,
  PIECE_NAMES,
  pieces,
  SOLVED,
  type Cube,
  type PlacedPiece,
} from "./simulator";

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

/** The moves that undo `moves`. */
export const inverse = (moves: string): string =>
  moves
    .split(" ")
    .filter(Boolean)
    .reverse()
    .map((move) =>
      move.endsWith("2")
        ? move
        : move.endsWith("'")
          ? move.slice(0, -1)
          : `${move}'`,
    )
    .join(" ");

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

export const permutations = (items: number[]): number[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((first) =>
        permutations(items.filter((i) => i !== first)).map((rest) => [
          first,
          ...rest,
        ]),
      );
export const isOdd = (perm: number[]): boolean =>
  perm.flatMap((a, i) => perm.slice(i).filter((b) => b < a)).length % 2 === 1;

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

export const times = <T>(n: number, make: () => T): T[] =>
  Array.from({ length: n }, make);

export const tally = (seen: Map<string, number>, key: string | number) =>
  seen.set(String(key), (seen.get(String(key)) ?? 0) + 1);

export function count<T>(items: Iterable<T>): Map<T, number> {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

/** Checks that something with probability `p` happened about as often as that, within 4.5 standard deviations. */
export function expectFrequency(seen: number, samples: number, p: number) {
  const tolerance = 4.5 * Math.sqrt(samples * p * (1 - p));
  expect(Math.abs(seen - samples * p)).toBeLessThanOrEqual(tolerance);
}

/** Checks that every one of `outcomes` equally likely results turned up about equally often. */
export function expectUniform(
  seen: ReadonlyMap<unknown, number>,
  outcomes: number,
) {
  const samples = [...seen.values()].reduce((sum, n) => sum + n, 0);
  expect(seen.size).toBe(outcomes);
  for (const n of seen.values()) expectFrequency(n, samples, 1 / outcomes);
}

/**
 * Runs the body of an async function in a fresh process, where no tables exist yet, and returns its result. It
 * can use the package as `cubeKit`, and `bytes()` for the size of all typed arrays created so far.
 */
export function inFreshProcess(body: string): unknown {
  const script = `
    let total = 0;
    for (const name of ["Uint8Array", "Uint16Array", "Uint32Array", "Int8Array", "Int16Array", "Int32Array"]) {
      const count = (array) => ((total += array.byteLength), array);
      globalThis[name] = new Proxy(globalThis[name], {
        construct: (target, args) => count(new target(...args)),
        get: (target, key) => key === "from" ? (...args) => count(target.from(...args)) : target[key],
      });
    }
    const bytes = () => total;
    const cubeKit = await import(${JSON.stringify(import.meta.resolve("../src/index"))});
    console.log(JSON.stringify(await (async () => { ${body} })()));
  `;
  const { stdout, stderr } = Bun.spawnSync([process.execPath, "-e", script]);
  expect(stderr.toString()).toBe("");
  return JSON.parse(stdout.toString());
}

export const twistSum = (placed: PlacedPiece[]) =>
  placed.reduce((sum, { orientation }) => sum + orientation, 0);
