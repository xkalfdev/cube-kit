/**
 * Clock: nine dials on each side and four pins through the puzzle. Everything exported here is public.
 *
 * A pin that is up joins the four dials around it, and the centre dial joins all pins that are up, so one turn
 * moves the dials around every such pin together. A corner dial is one piece with the corner dial behind it, which
 * therefore turns the other way as seen from its own side. That leaves 14 independent dials: nine on one side, and
 * the four edges and the centre on the other.
 */
import { redraw, scrambler } from "../options";
import { randomInt } from "../random";
import {
  BACK,
  CENTRE,
  FRONT,
  PIN_NAMES,
  PINS,
  solved,
  turn,
  type Setting,
} from "./puzzle";

const SIDES = [FRONT, BACK];

interface Move extends Setting {
  name: string;
}

const movesOn = (side: number, names: (keyof typeof PIN_NAMES)[]): Move[] =>
  names.map((name) => ({ name, side, up: PIN_NAMES[name] }));

const PAIRS_AND_ALL = ["U", "R", "D", "L", "ALL"] as const;

/**
 * As many moves as there are independent dials, chosen so that each state comes from exactly one way of turning
 * them. Random turns therefore make all states equally likely, without having to solve anything. The nine pin
 * settings of Regulation 12g2 reach every state of the front, and the last five of them the rest of the back.
 */
const MOVES: Move[] = [
  ...movesOn(FRONT, ["UR", "DR", "DL", "UL", ...PAIRS_AND_ALL]),
  ...movesOn(BACK, [...PAIRS_AND_ALL]),
];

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
