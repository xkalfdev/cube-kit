/**
 * The Square-1 as 24 slots of 30 degrees: 0 to 11 are the top layer and 12 to 23 the bottom one. Each layer is
 * read clockwise as seen when facing it, from the front end of the cut that `/` turns along. So the top starts
 * with its left half and the bottom with its right half.
 */
import type { Perm } from "../groups";

/**
 * The piece in each slot. Corners are 0 to 7 and fill two slots, edges are 8 to 15 and fill one. The middle
 * layer isn't here: every `/` flips its right half, so its shape is the parity of the number of `/`.
 */
export type Slots = readonly number[];

/** A state in which `/` is possible. `flipped` is 1 if the middle layer isn't square, and 0 if it is. */
export interface State {
  readonly slots: Slots;
  readonly flipped: 0 | 1;
}

/** How far to turn the top and bottom layer clockwise, in steps of 30 degrees. */
export type Turn = readonly [x: number, y: number];

export const SOLVED: Slots = [
  ...[0, 0, 8, 1, 1, 9, 2, 2, 10, 3, 3, 11],
  ...[15, 4, 4, 12, 5, 5, 13, 6, 6, 14, 7, 7],
];

export const turn = (slots: Slots, [x, y]: Turn): Slots =>
  slots.map((_, i) =>
    i < 12 ? slots[(i - x + 12) % 12]! : slots[12 + ((i - y) % 12)]!,
  );

/** The slots after `/`: the right halves trade places, each still clockwise in its new layer. */
export const slash = (slots: Slots): Slots => [
  ...slots.slice(0, 6),
  ...slots.slice(12, 18),
  ...slots.slice(6, 12),
  ...slots.slice(18),
];

/** Whether slot `i` holds the start of a piece, so that there is a gap before it. */
export const isStart = (slots: Slots, i: number): boolean =>
  slots[i] !== slots[i % 12 === 0 ? i + 11 : i - 1];

/** The pieces in reading order. */
export const piecesOf = (slots: Slots): Perm =>
  slots.filter((_, i) => isStart(slots, i));

/** Whether `/` is possible: both ends of the cut are at a gap, in both layers. */
export const canSlash = (slots: Slots): boolean =>
  [0, 6, 12, 18].every((i) => isStart(slots, i));

/** Every turn after which `/` is possible, with X and Y from 0 to 11. */
export function turnsBeforeSlash(slots: Slots): Turn[] {
  const ready = (layer: number) =>
    [...Array(12).keys()].filter(
      (n) =>
        isStart(slots, layer + ((12 - n) % 12)) &&
        isStart(slots, layer + ((18 - n) % 12)),
    );
  const ys = ready(12);
  return ready(0).flatMap((x) => ys.map((y): Turn => [x, y]));
}
