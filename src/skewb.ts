/** The Skewb. The corner nearest to the viewer, URF, never moves: a turn there equals one around DBL. */
import { compose, groupSampler, type Perm } from "./groups";
import { redraw, scrambler } from "./options";
import type { Rng } from "./random";
import { wordSearch, type Move } from "./words";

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

/** Every state can be solved in 11 moves, and those at least 7 away also have a scramble of exactly 11. */
const LENGTH = 11;
/** WCA Regulation 4b3c: a state must need at least this many moves. */
const MINIMUM = 7;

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

function build(): (rng: Rng) => string[] {
  const moves = Object.entries(TURNS).flatMap(
    ([name, turn], generator): Move[] => {
      const perm = clockwise(turn);
      return [
        { name, generator, perm },
        { name: `${name}'`, generator, perm: compose(perm, perm) },
      ];
    },
  );
  const sample = groupSampler(moves.map(({ perm }) => perm));
  const { ofLength, isCloserThan } = wordSearch(moves, [
    CENTRES.map((_, i) => i),
    // One sticker of each corner.
    CORNERS.map((corner) => STICKERS.indexOf(corner)),
  ]);
  return (rng) => {
    const state = redraw((r) => {
      const drawn = sample(r);
      return isCloserThan(drawn, MINIMUM) ? undefined : drawn;
    }, rng);
    return ofLength(state, LENGTH, rng)!;
  };
}

let draw: ReturnType<typeof build> | undefined;

/** `skewb`: a random state of the Skewb that needs at least 7 moves, always as 11 moves of R, U, L and B. */
export const scrambleSkewb = scrambler((rng) =>
  (draw ??= build())(rng).join(" "),
);
