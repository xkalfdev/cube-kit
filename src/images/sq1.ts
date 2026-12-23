/** The Square-1: the top and bottom layer, each as seen when facing it and with the front of the middle layer. */
import {
  canSlash,
  isStart,
  slash,
  SOLVED,
  turn,
  type Slots,
} from "../sq1/puzzle";
import { FACES, type CubeFace } from "./cube";
import type { Puzzle } from "./puzzle";
import type { Point, Shape } from "./svg";

/** Half the width of the solved puzzle. */
const HALF = 2;
/** How much of a piece its sticker on top fills. The rest shows its sides. */
const INNER = 2 / 3;
/** From the middle of the front to the cut, as a part of `HALF`. */
const CUT = Math.tan(Math.PI / 12);

/** The colours on the sides of each piece, clockwise as seen when facing the layer it is in when solved. */
const SIDES = [
  ...["FL", "LB", "BR", "RF", "FR", "RB", "BL", "LF"],
  ...["L", "B", "R", "F", "R", "B", "L", "F"],
];

/** Where the middles of the layers are. The bottom one is right of the top one, with the front at the top. */
const TOP: Point = [0, 0];
const BOTTOM: Point = [HALF * 2.86, 0];
/** How high the middle layer is. */
const MIDDLE = HALF * 0.375;

/** A layer whose first slot starts at `start` degrees, counter-clockwise from the right. */
const layer = (
  slots: Slots,
  first: number,
  [x, y]: Point,
  start: number,
): Shape<CubeFace>[] =>
  Array.from({ length: 12 }, (_, i) => i).flatMap((i) => {
    // A corner is drawn where it starts, which can be in the last slot.
    if (!isStart(slots, first + i)) return [];
    const piece = slots[first + i]!;
    const sides = [...SIDES[piece]!] as CubeFace[];
    /** Goes around the outline, by degrees clockwise from the start of the piece. */
    const at = (degrees: number, distance: number, part: number): Point => {
      const angle = ((start - 30 * i - degrees) * Math.PI) / 180;
      const length = HALF * distance * part;
      return [x + Math.cos(angle) * length, y - Math.sin(angle) * length];
    };
    const side = 1 / Math.cos(Math.PI / 12);
    const outline = (part: number): Point[] =>
      sides.length === 1
        ? [at(0, side, part), at(30, side, part)]
        : [at(0, side, part), at(30, Math.SQRT2, part), at(60, side, part)];
    const [inner, outer] = [outline(INNER), outline(1)];
    const isTop = piece < 4 || (piece >= 8 && piece < 12);
    return [
      { colour: isTop ? "U" : "D", points: [[x, y], ...inner] },
      ...sides.map((colour, n): Shape<CubeFace> => ({
        colour,
        points: [inner[n]!, outer[n]!, outer[n + 1]!, inner[n + 1]!],
      })),
    ];
  });

/**
 * The front of the middle layer, along the front side of `beside`: that is below the top (1) and above the bottom (-1).
 * The part right of the cut shows its back once it is turned over.
 */
function middle(
  isFlipped: boolean,
  beside: readonly Shape<CubeFace>[],
  [x]: Point,
  down: 1 | -1,
): Shape<CubeFace>[] {
  // A corner that sticks out at the front would cover it, so it moves out of the way.
  const from = Math.max(
    HALF,
    ...beside.flatMap((shape) =>
      "points" in shape ? shape.points.map(([, y]) => y * down) : [],
    ),
  );
  const [near, far] = [from * down, (from + MIDDLE) * down];
  const strips: [CubeFace, number][] = [
    ["F", 1 - CUT],
    isFlipped ? ["B", 1 - CUT] : ["F", 1 + CUT],
  ];
  let left = x - HALF;
  return strips.map(([colour, width]) => {
    const right = left + width * HALF;
    const points: Point[] = [
      [left, near],
      [right, near],
      [right, far],
      [left, far],
    ];
    left = right;
    return { colour, points };
  });
}

const ALLOWED =
  "Use / and turns such as (1,0) or (-2,3), with numbers from -5 to 6";

/** The state after `scramble`. Unlike elsewhere, moves needn't have white space between them. */
function apply(scramble: string): { slots: Slots; isFlipped: boolean } {
  let slots = SOLVED;
  let isFlipped = false;
  const moves = scramble.matchAll(
    /\s*(?:(\/)|\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|(\S+))/g,
  );
  let count = 0;
  for (const [text, isSlash, x, y] of moves) {
    count++;
    if (isSlash) {
      if (!canSlash(slots))
        throw new Error(
          `Move ${count} of the Square-1 scramble, "/", is blocked: a corner is in the way`,
        );
      slots = slash(slots);
      isFlipped = !isFlipped;
      continue;
    }
    const by = [Number(x), Number(y)] as const;
    // Text that isn't a turn has no numbers.
    if (!by.every((n) => n >= -5 && n <= 6))
      throw new Error(
        `Unknown move "${text.trim()}" for the Square-1. ${ALLOWED}`,
      );
    slots = turn(slots, by);
  }
  return { slots, isFlipped };
}

export const sq1 = (): Puzzle<keyof typeof FACES, "net"> => ({
  name: "Square-1",
  colours: {
    U: "#ffff00",
    R: "#00ff00",
    F: "#ff0000",
    D: "#ffffff",
    L: "#0000ff",
    B: "#ff8800",
  },
  views: {
    net(scramble) {
      const { slots, isFlipped } = apply(scramble);
      // A corner can stick out this far in any direction.
      const reach = HALF * Math.SQRT2;
      // The cut starts just left of the middle of the front, in both.
      const top = layer(slots, 0, TOP, 255);
      const bottom = layer(slots, 12, BOTTOM, 105);
      return {
        line: 0.03,
        shapes: [
          ...top,
          ...bottom,
          ...middle(isFlipped, top, TOP, 1),
          ...middle(isFlipped, bottom, BOTTOM, -1),
        ],
        box: [
          [TOP[0] - reach, -reach - MIDDLE],
          [BOTTOM[0] + reach, reach + MIDDLE],
        ],
      };
    },
  },
});
