/** The Skewb. The corner nearest to the viewer, URF, never moves: a turn there equals one around DBL. */
import { fixedLengthScrambler } from "./fixed-length";
import type { Perm } from "./groups";

const CENTRES = ["U", "R", "F", "D", "L", "B"];

/** The corners that move. The letters go clockwise around each. */
const CORNERS = ["UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];

/**
 * Every sticker is a point. A corner's sticker is named after the corner, with its own face first. How a centre
 * is turned can't be seen, so it is one point.
 */
const STICKERS = [
  ...CENTRES,
  ...CORNERS.flatMap(([a, b, c]) => [a! + b + c, b! + c + a, c! + a + b]),
];

/**
 * WCA Regulation 12h names the corner each move turns, seen with U on top, F on the front left (4d5) and R on the
 * front right. A clockwise turn takes each face to the next: those of its corner, and the ones opposite.
 */
const TURNS = {
  U: ["ULB", "DRF"],
  R: ["DRB", "ULF"],
  L: ["DLF", "URB"],
  B: ["DBL", "UFR"],
} as const;

function clockwise([corner, opposite]: readonly [string, string]): Perm {
  const previous = (face: string) => {
    const cycle = corner.includes(face) ? corner : opposite;
    return cycle.at(cycle.indexOf(face) - 1)!;
  };
  return STICKERS.map((sticker, i) => {
    const faces = [...sticker];
    // The cut goes through the middle, so a piece moves if most of its faces are at the corner.
    const near = faces.filter((face) => corner.includes(face));
    return near.length * 2 > faces.length
      ? STICKERS.indexOf(faces.map(previous).join(""))
      : i;
  });
}

/** `skewb`: a random state of the Skewb that needs at least 7 moves, always as 11 moves of R, U, L and B. */
export const scrambleSkewb = fixedLengthScrambler({
  turns: () => ({
    U: clockwise(TURNS.U),
    R: clockwise(TURNS.R),
    L: clockwise(TURNS.L),
    B: clockwise(TURNS.B),
  }),
  views: [
    CENTRES.map((_, i) => i),
    // One sticker of each corner.
    CORNERS.map((corner) => STICKERS.indexOf(corner)),
  ],
  // Every state can be solved in 11 moves, and those at least 7 away also have a scramble of exactly 11.
  length: 11,
  // WCA Regulation 4b3c.
  minimum: 7,
});
