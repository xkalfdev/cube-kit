/** The Gear Cube. Everything exported here is public. */
import { fixedLengthScrambler } from "./fixed-length";
import { compose, type Perm } from "./groups";
import { add, dot, scale, turnOf, type Vector } from "./vectors";

const SIDES = [-1, 0, 1];
const PIECES = SIDES.flatMap((x) =>
  SIDES.flatMap((y) => SIDES.map((z): Vector => [x, y, z])),
);
const EDGES = PIECES.filter((piece) => dot(piece, piece) === 2);
const CORNERS = PIECES.filter((piece) => dot(piece, piece) === 3);

/** Each edge once for each of the 3 ways that its gear can be turned, and then the corners, which never twist. */
const POINTS = [
  ...EDGES.flatMap((edge) =>
    [0, 0.1, 0.2].map((outwards) => add(edge, scale(edge, outwards))),
  ),
  ...CORNERS,
];
const isEdge = (point: number) => point < 3 * EDGES.length;

/** Half a turn of a face. The middle layer behind it goes along at half the speed, which turns the gears in it. */
function halfTurn(face: Vector): Perm {
  const quarter = (above: number) => turnOf(POINTS, face, 1 / 4, above);
  const gears = POINTS.map((point, i) =>
    isEdge(i) && dot(point, face) === 0 ? i - (i % 3) + ((i + 2) % 3) : i,
  );
  return [quarter(-0.5), quarter(0.5), gears].reduce(compose);
}

/**
 * `gear`: a random state of the Gear Cube that needs at least 2 moves, always as 7 moves of U, R and F. Any number of
 * half turns of one face is one move.
 */
export const scrambleGear = fixedLengthScrambler({
  turns: () => ({
    U: halfTurn([0, 1, 0]),
    R: halfTurn([1, 0, 0]),
    F: halfTurn([0, 0, 1]),
  }),
  // One point of each edge says both where it is and how its gear is turned.
  views: [POINTS.flatMap((_, i) => (isEdge(i) && i % 3 !== 0 ? [] : [i]))],
  // Every state can be solved in 6 moves, but 8 states have no scramble of exactly 6. All have one of 7.
  length: 7,
  minimum: 2,
});
