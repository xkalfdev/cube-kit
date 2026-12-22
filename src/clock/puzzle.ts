/**
 * The Clock as the hours of 18 dials. A side's dials are numbered 0 to 8 in reading order, as seen from that side.
 */

/** The dials around each pin. */
const UL = [0, 1, 3, 4];
const UR = [1, 2, 4, 5];
const DL = [3, 4, 6, 7];
const DR = [4, 5, 7, 8];
export const PINS = [UL, UR, DL, DR];
export const CENTRE = 4;

/** The pins that each name in WCA Regulation 12g2 pushes up. */
export const PIN_NAMES = {
  UR: [UR],
  DR: [DR],
  DL: [DL],
  UL: [UL],
  U: [UL, UR],
  R: [UR, DR],
  D: [DL, DR],
  L: [UL, DL],
  ALL: PINS,
};

export const FRONT = 0;
export const BACK = 1;

/** Pins to push up, and the side they are then turned from. */
export interface Setting {
  readonly side: number;
  /** The pins that are up. */
  readonly up: readonly (readonly number[])[];
}

/** Turns the dials around the pins in `up`. `dials` has the hours of both sides, each clockwise as seen from there. */
export function turn(dials: number[], { side, up }: Setting, hours: number) {
  const add = (onSide: number, dial: number, by: number) => {
    const index = onSide * 9 + dial;
    dials[index] = ((dials[index] ?? 0) + by + 12) % 12;
  };
  for (const dial of new Set(up.flat())) {
    add(side, dial, hours);
    const isCorner = dial % 2 === 0 && dial !== CENTRE;
    // Seen from behind, left and right trade places.
    if (isCorner) add(1 - side, dial + 2 - 2 * (dial % 3), -hours);
  }
}

export const solved = (): number[] => Array<number>(18).fill(0);
