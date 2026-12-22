/**
 * Clock: nine dials on each side and four pins through the puzzle. Everything exported here is public.
 *
 * A pin that is up joins the four dials around it, and the centre dial joins all pins that are up, so one turn
 * moves the dials around every such pin together. A corner dial is one piece with the corner dial behind it, which
 * therefore turns the other way as seen from its own side. That leaves 14 independent dials: nine on one side, and
 * the four edges and the centre on the other.
 */
import { redraw, scrambler } from "./options";
import { randomInt } from "./random";

/** The dials around each pin. A side's dials are numbered 0 to 8 in reading order, as seen from that side. */
const UL = [0, 1, 3, 4];
const UR = [1, 2, 4, 5];
const DL = [3, 4, 6, 7];
const DR = [4, 5, 7, 8];
const PINS = [UL, UR, DL, DR];
const CENTRE = 4;

const FRONT = 0;
const BACK = 1;
const SIDES = [FRONT, BACK];

interface Move {
  name: string;
  side: number;
  /** The pins that are up. */
  up: number[][];
}

const pairsAndAll = (side: number): Move[] => [
  { name: "U", side, up: [UL, UR] },
  { name: "R", side, up: [UR, DR] },
  { name: "D", side, up: [DL, DR] },
  { name: "L", side, up: [UL, DL] },
  { name: "ALL", side, up: PINS },
];

/**
 * As many moves as there are independent dials, chosen so that each state comes from exactly one way of turning
 * them. Random turns therefore make all states equally likely, without having to solve anything. The nine pin
 * settings of Regulation 12g2 reach every state of the front, and the last five of them the rest of the back.
 */
const MOVES: Move[] = [
  { name: "UR", side: FRONT, up: [UR] },
  { name: "DR", side: FRONT, up: [DR] },
  { name: "DL", side: FRONT, up: [DL] },
  { name: "UL", side: FRONT, up: [UL] },
  ...pairsAndAll(FRONT),
  ...pairsAndAll(BACK),
];

/** Turns the dials around the pins in `up`. `dials` has the hours of both sides, each clockwise as seen from there. */
function turn(
  dials: number[],
  { side, up }: Omit<Move, "name">,
  hours: number,
) {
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

const solved = (): number[] => Array<number>(18).fill(0);

/**
 * Whether the puzzle is solved or one turn away from it. Setting pins doesn't count as a move (Regulation 12i1), so
 * that turn can be with any pins up, including the settings that 12g2 has no single name for.
 */
function isTooEasy(dials: number[]): boolean {
  return SIDES.some((side) => {
    // Every turn moves the centre of its side, so only one number of hours is possible.
    const hours = dials[side * 9 + CENTRE] ?? 0;
    for (let set = 1; set < 2 ** PINS.length; set++) {
      const turned = solved();
      turn(turned, { side, up: PINS.filter((_, i) => set & (1 << i)) }, hours);
      if (turned.every((hour, i) => hour === dials[i])) return true;
    }
    return false;
  });
}

/** Hours clockwise as at most six in either direction. */
const signed = (hours: number): string =>
  hours <= 6 ? `${hours}+` : `${12 - hours}-`;

/**
 * Clock: any state that needs at least two moves, all equally likely, in the notation of WCA Regulation 12g.
 *
 * Always 14 turns, nine before `y2` and five after it. Turns by zero are written too, as `UR0+`: the length then
 * says nothing about the state, and the scramble ends with a turn, as 12g3+ says it does.
 */
export const scrambleClock = scrambler((rng) =>
  redraw((draw) => {
    const dials = solved();
    const written = MOVES.map((move) => {
      const hours = randomInt(draw, 12);
      turn(dials, move, hours);
      return { side: move.side, text: move.name + signed(hours) };
    });
    if (isTooEasy(dials)) return undefined;
    const on = (side: number) =>
      written.filter((move) => move.side === side).map(({ text }) => text);
    return [...on(FRONT), "y2", ...on(BACK)].join(" ");
  }, rng),
);
