/** Puzzles that turn around the faces of an octahedron. Everything exported here is public. */
import { fixedLengthScrambler } from "./fixed-length";
import { closure } from "./groups";
import { phasedScrambler, toSolve, type Phase } from "./phases";
import { add, dot, scale, turnOf, unit, type Vector } from "./vectors";

/**
 * The faces by the letters of their moves, as the directions they point in. Held as in the README, one corner points
 * at the viewer, with U, R, F and L around it in clockwise order. The others are opposite: D of U, B of F, BL of R
 * and BR of L.
 */
const FACES: Readonly<Record<string, Vector>> = {
  ...{ U: [1, 1, 1], R: [1, -1, 1], F: [-1, -1, 1], L: [-1, 1, 1] },
  ...{ D: [-1, -1, -1], BL: [-1, 1, -1], B: [1, 1, -1], BR: [1, -1, -1] },
};
const NORMALS = Object.values(FACES);

const CORNERS = ([-1, 1] as const).flatMap((side): Vector[] => [
  [side, 0, 0],
  [0, side, 0],
  [0, 0, side],
]);

/** The middles of the faces, and then the four stickers of each corner. */
const DIAMOND_STICKERS = [
  ...NORMALS,
  ...CORNERS.flatMap((corner) =>
    NORMALS.filter((face) => dot(face, corner) > 0).map((face) =>
      add(scale(corner, 3), face),
    ),
  ),
];

/**
 * `diamond`: a random state of the Skewb Diamond that needs at least 2 moves, always as 10 moves of U, R, F and L.
 * Turning the face opposite one of these does the same, up to a turn of the whole puzzle.
 */
export const scrambleDiamond = fixedLengthScrambler({
  turns: () => ({
    U: turnOf(DIAMOND_STICKERS, unit(FACES.U!), 1 / 3, 0),
    R: turnOf(DIAMOND_STICKERS, unit(FACES.R!), 1 / 3, 0),
    F: turnOf(DIAMOND_STICKERS, unit(FACES.F!), 1 / 3, 0),
    L: turnOf(DIAMOND_STICKERS, unit(FACES.L!), 1 / 3, 0),
  }),
  views: [
    NORMALS.map((_, i) => i),
    // One sticker of each corner.
    CORNERS.map((_, i) => NORMALS.length + 4 * i),
  ],
  // Every state can be solved in 10 moves, and also has a scramble of exactly 10.
  length: 10,
  minimum: 2,
});

/**
 * The stickers of an FTO, face by face. A face has three rows, so those of a corner, of an edge and of a centre differ
 * in how far they are along the three axes.
 */
const FTO_STICKERS = Object.entries(FACES).flatMap(([face, normal]) => {
  const sticker = (
    kind: "corner" | "edge" | "centre",
    [x, y, z]: Vector,
  ): { face: string; kind: string; point: Vector } => ({
    face,
    kind,
    point: [x * normal[0], y * normal[1], z * normal[2]],
  });
  const [low, middle, high] = [1 / 3, 4 / 3, 7 / 3];
  return [
    sticker("corner", [high, low, low]),
    sticker("corner", [low, high, low]),
    sticker("corner", [low, low, high]),
    sticker("edge", [low, middle, middle]),
    sticker("edge", [middle, low, middle]),
    sticker("edge", [middle, middle, low]),
    sticker("centre", [5 / 3, 2 / 3, 2 / 3]),
    sticker("centre", [2 / 3, 5 / 3, 2 / 3]),
    sticker("centre", [2 / 3, 2 / 3, 5 / 3]),
  ];
});
const FTO_POINTS = FTO_STICKERS.map(({ point }) => point);

const ftoTurns = () =>
  Object.fromEntries(
    Object.entries(FACES).map(([name, normal]) => [
      name,
      // The faces are at sqrt(3), and a layer is a third of the way from one to its opposite.
      turnOf(FTO_POINTS, unit(normal), 1 / 3, 1 / Math.sqrt(3)),
    ]),
  );

/** A centre as the first of its colour: the three on a face look the same. */
const ftoLook = (sticker: number) =>
  FTO_STICKERS[sticker]!.kind === "centre"
    ? Math.floor(sticker / 9) * 9 + 6
    : sticker;

/** Solves D, then what is left of the lower half, and then the pieces that U, R and L turn. */
function ftoPhases(): Phase[] {
  const turns = ftoTurns();
  const [all, upper, last] = [Object.keys(FACES), [..."URLB"], [..."URL"]];
  const solve = (moves: string[], later: string[]) => {
    const stickers = toSolve(turns, moves, later);
    const corners = CORNERS.flatMap((corner) =>
      // The sticker of a corner that is furthest along its axis. Any one also shows how it is turned.
      stickers.filter((s) => dot(FTO_POINTS[s]!, corner) > 2).slice(0, 1),
    );
    return {
      corners,
      // The two stickers of an edge are on faces of different kinds. No turn takes one to the other kind.
      edges: stickers.filter(
        (s) =>
          FTO_STICKERS[s]!.kind === "edge" &&
          ["U", "F", "BL", "BR"].includes(FTO_STICKERS[s]!.face),
      ),
      centres: (face: string) =>
        stickers.filter(
          (s) =>
            FTO_STICKERS[s]!.kind === "centre" &&
            FTO_STICKERS[s]!.face === face,
        ),
    };
  };
  const [first, second, third] = [
    solve(all, upper),
    solve(upper, last),
    solve(last, []),
  ];
  /** The one centre of a face that the last phase leaves alone, and then the others of that face. */
  const alike = ["BL", "BR", "B"].map((face) => [
    ...second.centres(face),
    ...third.centres(face),
  ]);
  const centres = [
    ["U", "BL", "F"].map(third.centres),
    ["L", "R"].map(third.centres),
  ];
  // The other corners and edges follow from these.
  const [corners, edges] = [third.corners.slice(0, 4), third.edges.slice(0, 5)];
  return [
    { moves: all, tables: [[first.edges, [first.centres("D")]]] },
    {
      moves: upper,
      tables: [
        [[...second.corners, ...second.edges], alike.map(([one]) => one!)],
      ],
      alike,
    },
    {
      moves: last,
      tables: [
        [[...edges, corners[0]!], centres[1]!],
        [centres[0]!, centres[1]!],
        [corners, edges],
      ],
    },
  ];
}

/** `fto`: a random state of the Face-Turning Octahedron that needs at least 2 moves. */
export const scrambleFto = phasedScrambler({
  turns: ftoTurns,
  phases: ftoPhases,
  look: ftoLook,
  rotations: () =>
    closure(
      [FACES.U!, FACES.F!].map((face) =>
        turnOf(FTO_POINTS, unit(face), 1 / 3, -Infinity),
      ),
    ),
  ways: 100,
});
