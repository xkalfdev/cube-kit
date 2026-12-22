/** The table for phase 1 of the solver: how many `/` it takes to make both layers square. */
import type { Perm } from "../groups";
import {
  isStart,
  piecesOf,
  slash,
  SOLVED,
  turn,
  turnsBeforeSlash,
  type Slots,
  type Turn,
} from "./puzzle";

/**
 * A node is a shape together with the parity of the 16 pieces in reading order, as `shape * 2 + parity`. The
 * parity matters because the moves of phase 2 can't change it.
 */
export interface Shapes {
  nodeOf(slots: Slots): number;
  /** For each shape, what a turn and then `/` do. The parity changes if `odd` is 1. */
  readonly moves: readonly (readonly {
    turn: Turn;
    next: number;
    odd: number;
  }[])[];
  /** For each node, how many `/` it takes to get to one from which phase 2 can solve the puzzle. */
  readonly distance: Uint8Array;
}

/** A bit for each slot where a piece starts. */
const shapeOf = (slots: Slots): number =>
  slots.reduce((bits, _, i) => bits * 2 + Number(isStart(slots, i)), 0);

function parityOf(perm: Perm): number {
  let odd = 0;
  for (let i = 0; i < perm.length; i++)
    for (let j = 0; j < i; j++) odd ^= Number(perm[j]! > perm[i]!);
  return odd;
}

function countPieces(slots: Slots, start: number, end: number): number {
  let n = 0;
  for (let i = start; i < end; i++) n += Number(isStart(slots, i));
  return n;
}

/** Whether a turn and then `/` are an odd permutation of the pieces in reading order. */
function isOdd(slots: Slots, turned: Slots, [x, y]: Turn): boolean {
  const top = countPieces(slots, 0, 12);
  const a = countPieces(slots, 12 - x, 12);
  const b = countPieces(slots, 24 - y, 24);
  const halves = countPieces(turned, 6, 12) * countPieces(turned, 12, 18);
  // Each of the three takes one row of pieces past another.
  return (a * (top - a) + b * (16 - top - b) + halves) % 2 === 1;
}

/** Whether a square layer starts with a corner (0) or an edge (1); nothing if the layer isn't square. */
export function squareType(slots: Slots, layer: 0 | 12): 0 | 1 | undefined {
  const gaps = Array.from({ length: 12 }, (_, i) =>
    Number(isStart(slots, layer + i)),
  ).join("");
  if (gaps === "101101101101") return 0;
  return gaps === "110110110110" ? 1 : undefined;
}

export function buildShapes(): Shapes {
  // One puzzle of each shape. The list grows while it is gone through, until no move gives a new shape.
  const examples = [SOLVED];
  const indexOf = new Map([[shapeOf(SOLVED), 0]]);
  const moves = [];
  for (const slots of examples) {
    moves.push(
      turnsBeforeSlash(slots).map((by) => {
        const turned = turn(slots, by);
        const result = slash(turned);
        const key = shapeOf(result);
        let next = indexOf.get(key);
        if (next === undefined) {
          next = examples.push(result) - 1;
          indexOf.set(key, next);
        }
        return { turn: by, next, odd: Number(isOdd(slots, turned, by)) };
      }),
    );
  }

  const distance = new Uint8Array(examples.length * 2).fill(255);
  const solvedParity = parityOf(piecesOf(SOLVED));
  examples.forEach((slots, shape) => {
    const top = squareType(slots, 0);
    const bottom = squareType(slots, 12);
    if (top === undefined || bottom === undefined) return;
    // The types are 0 and 1 when solved. Turning a layer to the other type takes one piece past seven.
    distance[shape * 2 + (solvedParity ^ top ^ bottom ^ 1)] = 0;
  });
  for (let d = 0, found = true; found; d++) {
    found = false;
    for (let node = 0; node < distance.length; node++) {
      if (distance[node] !== 255) continue;
      const parity = node & 1;
      const closer = moves[node >> 1]!.some(
        ({ next, odd }) => distance[next * 2 + (parity ^ odd)] === d,
      );
      if (!closer) continue;
      distance[node] = d + 1;
      found = true;
    }
  }
  return {
    nodeOf: (slots) =>
      indexOf.get(shapeOf(slots))! * 2 + parityOf(piecesOf(slots)),
    moves,
    distance,
  };
}
