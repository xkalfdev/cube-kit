/** The Kilominx: a Megaminx with only corners. Everything exported here is public. */
import { closure } from "./groups";
import { phasedScrambler, toSolve } from "./phases";
import { add, dodecahedron, dot, scale, turnOf, type Vector } from "./vectors";

const FACES: Readonly<Record<string, Vector>> = dodecahedron();

/** The three stickers of each corner. Faces next to each other are at an angle with a cosine of 1 / sqrt(5). */
const STICKERS = (() => {
  const normals = Object.values(FACES);
  const isNextTo = (a: Vector, b: Vector) => Math.abs(dot(a, b) - 0.447) < 0.01;
  return normals.flatMap((a, i) =>
    normals.flatMap((b, j) =>
      normals.flatMap((c, k) =>
        i < j && j < k && isNextTo(a, b) && isNextTo(b, c) && isNextTo(a, c)
          ? [a, b, c].map((face) => add(a, b, c, scale(face, 0.1)))
          : [],
      ),
    ),
  );
})();

const turns = () =>
  Object.fromEntries(
    Object.entries(FACES).map(([name, normal]) => [
      name,
      // Along the axis, the corners of the face are at 1.89 or more, and all others below 0.5.
      turnOf(STICKERS, normal, 1 / 5, 1.5),
    ]),
  );

/** `kilominx`: a random state of the Kilominx that needs at least 2 moves. */
export const scrambleKilominx = phasedScrambler({
  turns,
  phases: () => {
    const turned = turns();
    const [all, upper, last] = [
      Object.keys(FACES),
      ["U", "F", "R", "BR", "BL", "L"],
      ["U", "F", "R"],
    ];
    /** One sticker of each corner. */
    const corners = (moves: string[], later?: string[]) =>
      toSolve(turned, moves, later).filter((sticker) => sticker % 3 === 0);
    // Five corners around D, then the five at the back, and then the ten around U, F and R.
    const [a, b, c] = [
      corners(all, upper),
      corners(upper, last),
      corners(last),
    ];
    return [
      {
        moves: all,
        tables: [
          [a.slice(0, 2), a.slice(2, 3)],
          [a.slice(2, 4), a.slice(4)],
        ],
      },
      {
        moves: upper,
        tables: [
          [b.slice(0, 2), b.slice(2, 4)],
          [b.slice(2, 4), b.slice(4)],
        ],
      },
      {
        moves: last,
        tables: [
          [c.slice(0, 2), c.slice(2, 4)],
          [c.slice(4, 6), c.slice(6, 8)],
          [c.slice(8), c.slice(0, 2)],
          [c.slice(2, 4), c.slice(4, 6)],
        ],
      },
    ];
  },
  rotations: () =>
    closure(
      [FACES.U!, FACES.F!].map((face) =>
        turnOf(STICKERS, face, 1 / 5, -Infinity),
      ),
    ),
  ways: 10,
});
