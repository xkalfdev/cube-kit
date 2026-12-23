/** The Clock: both sides next to each other, with the one in front after the scramble on the left. */
import { FRONT, PIN_NAMES, solved, turn } from "../clock/puzzle";
import { readMoves, type Puzzle } from "./puzzle";
import type { Point, Shape } from "./svg";

const COLOURS = {
  frontDial: "#55ccff",
  backDial: "#3377bb",
  hand: "#ffff00",
  handOutline: "#ff0000",
  pinUp: "#ffff00",
  pinDown: "#885500",
};
type Part = keyof typeof COLOURS;

/** A dial has a radius of 1. */
const DIALS_APART = 2.24;
const SIDES_APART = 7.25;

/** One side as seen from there, with its middle dial at `x`. `hours` are those of its dials in reading order. */
function drawSide(
  dial: "frontDial" | "backDial",
  hours: readonly number[],
  x: number,
  pins: "pinUp" | "pinDown",
): Shape<Part>[] {
  const dials = hours.flatMap((hour, i): Shape<Part>[] => {
    const middle: Point = [
      x + ((i % 3) - 1) * DIALS_APART,
      (Math.floor(i / 3) - 1) * DIALS_APART,
    ];
    /** A point by its distance from the middle, and by how many hours it is past the hand. */
    const at = (past: number, distance: number): Point => {
      const angle = ((hour + past) * Math.PI) / 6;
      return [
        middle[0] + Math.sin(angle) * distance,
        middle[1] - Math.cos(angle) * distance,
      ];
    };
    return [
      { colour: dial, outline: "none", middle, radius: 1 },
      {
        colour: "hand",
        outline: "handOutline",
        points: [at(0, 0.87), at(3, 0.12), at(5, 0.1), at(7, 0.1), at(9, 0.12)],
      },
    ];
  });
  return [
    ...dials,
    ...[-1, 1].flatMap((right) =>
      [-1, 1].map((down): Shape<Part> => ({
        colour: pins,
        middle: [x + (right * DIALS_APART) / 2, (down * DIALS_APART) / 2],
        radius: 0.33,
      })),
    ),
  ];
}

/** Reads one move: `y2`, or pins and the hours to turn them by. */
function read(move: string) {
  if (move === "y2") return "y2" as const;
  const [, pins, hours, sign] =
    /^(UR|DR|DL|UL|U|R|D|L|ALL)([0-6])([+-])$/.exec(move) ?? [];
  return pins
    ? {
        up: PIN_NAMES[pins as keyof typeof PIN_NAMES],
        hours: Number(hours) * (sign === "+" ? 1 : -1),
      }
    : undefined;
}

export const clock = (): Puzzle<Part, "net"> => ({
  name: "Clock",
  colours: COLOURS,
  views: {
    net(scramble) {
      const moves = readMoves(scramble, read, {
        name: "Clock",
        allowed:
          "Use y2, and pins with 0 to 6 hours such as UR3+ or ALL2-. The pins are UR, DR, DL, UL, U, R, D, L and ALL",
      });
      const dials = solved();
      let side = FRONT;
      for (const move of moves)
        if (move === "y2") side = 1 - side;
        else turn(dials, { side, up: move.up }, move.hours);
      const show = (which: number, x: number, pins: "pinUp" | "pinDown") =>
        drawSide(
          which === FRONT ? "frontDial" : "backDial",
          dials.slice(which * 9, which * 9 + 9),
          ...([x, pins] as const),
        );
      return {
        line: 0.04,
        // All pins are down on the side in front, so they stick out at the back.
        shapes: [
          ...show(side, 0, "pinDown"),
          ...show(1 - side, SIDES_APART, "pinUp"),
        ],
      };
    },
  },
});
