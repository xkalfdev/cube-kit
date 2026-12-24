/** The table for phase 1 of the solver: how many `/` it takes to make both layers square. */
import type { Perm } from "../groups";
import { isStart, piecesOf, SOLVED, type Slots, type Turn } from "./puzzle";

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

/** A bit for each slot where a piece starts. The first slot has the highest one. */
const shapeOf = (slots: Slots): number =>
  slots.reduce((bits, _, i) => bits * 2 + Number(isStart(slots, i)), 0);

// The 12 bits of one layer in a shape.
const topOf = (shape: number): number => shape >> 12;
const bottomOf = (shape: number): number => shape & 0xfff;
const turnLayer = (layer: number, by: number): number =>
  ((layer >> by) | (layer << (12 - by))) & 0xfff;

/** Every turn of a layer after which both ends of the cut are at a gap, with the layer after it. */
const layerTurns = (layer: number) =>
  Array.from({ length: 12 }, (_, by) => ({
    by,
    turned: turnLayer(layer, by),
  })).filter(({ turned }) => (turned & 0b100000100000) === 0b100000100000);

function countPieces(bits: number): number {
  let n = 0;
  for (; bits; bits &= bits - 1) n++;
  return n;
}

function parityOf(perm: Perm): number {
  let odd = 0;
  for (let i = 0; i < perm.length; i++)
    for (let j = 0; j < i; j++) odd ^= Number(perm[j]! > perm[i]!);
  return odd;
}

/** Whether a square layer starts with a corner (0) or an edge (1); nothing if the layer isn't square. */
function typeOf(layer: number): 0 | 1 | undefined {
  if (layer === 0b101101101101) return 0;
  return layer === 0b110110110110 ? 1 : undefined;
}

export const squareType = (slots: Slots, layer: 0 | 12): 0 | 1 | undefined =>
  typeOf(layer === 0 ? topOf(shapeOf(slots)) : bottomOf(shapeOf(slots)));

export function buildShapes(): Shapes {
  // The list grows while it is gone through, until no move gives a new shape.
  const shapes = [shapeOf(SOLVED)];
  const indexOf = new Map([[shapes[0]!, 0]]);
  const moves = [];
  for (const shape of shapes) {
    const [top, bottom] = [topOf(shape), bottomOf(shape)];
    const pieces = countPieces(top);
    const bottomTurns = layerTurns(bottom);
    const from: { turn: Turn; next: number; odd: number }[] = [];
    for (const { by: x, turned: newTop } of layerTurns(top)) {
      // Turning a layer takes the pieces at its end past the others, and `/` one half past the other. Each of the
      // three is an odd permutation of the pieces in reading order if both numbers are odd.
      const a = countPieces(top & ((1 << x) - 1));
      const right = newTop & 0b111111;
      for (const { by: y, turned: newBottom } of bottomTurns) {
        const b = countPieces(bottom & ((1 << y) - 1));
        const left = newBottom >> 6;
        const halves = countPieces(right) * countPieces(left);
        const result =
          (((newTop ^ right) | left) << 12) |
          (right << 6) |
          (newBottom & 0b111111);
        let next = indexOf.get(result);
        if (next === undefined) {
          next = shapes.push(result) - 1;
          indexOf.set(result, next);
        }
        const odd = (a * (pieces - a) + b * (16 - pieces - b) + halves) % 2;
        from.push({ turn: [x, y], next, odd });
      }
    }
    moves.push(from);
  }

  const distance = new Uint8Array(shapes.length * 2).fill(255);
  const solvedParity = parityOf(piecesOf(SOLVED));
  shapes.forEach((bits, shape) => {
    const top = typeOf(topOf(bits));
    const bottom = typeOf(bottomOf(bits));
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
