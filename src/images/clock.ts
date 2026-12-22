/** The Clock: both sides next to each other, with the one in front after the scramble on the left. */
import { FRONT, PIN_NAMES, solved, turn } from "../clock/puzzle";
import { readMoves, type Puzzle } from "./puzzle";
import type { Point, Shape } from "./svg";

const COLOURS = {
  front: "#113366",
  frontDial: "#ccddee",
  frontHand: "#113366",
  back: "#ccddee",
  backDial: "#113366",
  backHand: "#ccddee",
  pinUp: "#ffcc44",
  pinDown: "#446699",
};
type Part = keyof typeof COLOURS;

/** A dial has a radius of 1. */
const DIALS_APART = 2.5;
const HALF_WIDTH = 4;
/** Room for the name of the side. */
const FOOT = 1.2;
const SIDES_APART = 2 * HALF_WIDTH + 0.5;

const square = (from: Point, to: Point): Point[] => [
  from,
  [to[0], from[1]],
  to,
  [from[0], to[1]],
];

/** One side as seen from there, with its middle dial at `x`. `hours` are those of its dials in reading order. */
function drawSide(
  name: "front" | "back",
  hours: readonly number[],
  x: number,
  pins: "pinUp" | "pinDown",
): Shape<Part>[] {
  const dials = hours.flatMap((hour, i): Shape<Part>[] => {
    const middle: Point = [
      x + ((i % 3) - 1) * DIALS_APART,
      (Math.floor(i / 3) - 1) * DIALS_APART,
    ];
    /** A point by its hour and its distance from the middle. */
    const at = (at: number, distance: number): Point => {
      const angle = (at * Math.PI) / 6;
      return [
        middle[0] + Math.sin(angle) * distance,
        middle[1] - Math.cos(angle) * distance,
      ];
    };
    return [
      { colour: `${name}Dial`, middle, radius: 1 },
      // 12 o'clock, just outside of the dial.
      { colour: `${name}Dial`, middle: at(0, 1.17), radius: 0.1 },
      {
        colour: `${name}Hand`,
        points: [
          at(hour, 0.85),
          at(hour + 3, 0.2),
          at(hour + 6, 0.25),
          at(hour + 9, 0.2),
        ],
      },
    ];
  });
  return [
    {
      colour: name,
      points: square(
        [x - HALF_WIDTH, -HALF_WIDTH],
        [x + HALF_WIDTH, HALF_WIDTH + FOOT],
      ),
    },
    ...dials,
    ...[-1, 1].flatMap((right) =>
      [-1, 1].map((down): Shape<Part> => ({
        colour: pins,
        middle: [x + (right * DIALS_APART) / 2, (down * DIALS_APART) / 2],
        radius: 0.3,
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
          which === FRONT ? "front" : "back",
          dials.slice(which * 9, which * 9 + 9),
          ...([x, pins] as const),
        );
      const foot = HALF_WIDTH + FOOT / 3;
      return {
        // All pins are down on the side in front, so they stick out at the back.
        shapes: [
          ...show(side, 0, "pinDown"),
          ...show(1 - side, SIDES_APART, "pinUp"),
        ],
        texts: [
          { text: "front", at: [0, foot] },
          { text: "back", at: [SIDES_APART, foot] },
        ],
      };
    },
  },
});
