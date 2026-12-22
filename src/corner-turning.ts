/** Small cubes that turn around their corners. Everything exported here is public. */
import { fixedLengthScrambler } from "./fixed-length";
import { phasedScrambler } from "./phases";
import { compose, type Perm } from "./groups";
import { add, dot, scale, turnOf, unit, type Vector } from "./vectors";

/** The corners by the letters of their moves, with U on top and F in front: small ones are at the bottom. */
const CORNERS: Readonly<Record<string, Vector>> = {
  ...{ F: [1, 1, 1], L: [-1, 1, 1], B: [-1, 1, -1], R: [1, 1, -1] },
  ...{ f: [1, -1, 1], l: [-1, -1, 1], b: [-1, -1, -1], r: [1, -1, -1] },
};

const FACES = ([-1, 1] as const).flatMap((side): Vector[] => [
  [side, 0, 0],
  [0, side, 0],
  [0, 0, side],
]);

/** The corners that an Ivy Cube turns around. The other four are parts of its faces. */
const IVY_CORNERS = {
  R: [1, 1, -1],
  L: [-1, 1, 1],
  D: [1, -1, 1],
  B: [-1, -1, -1],
} as const;

/** The six faces, and then the three stickers of each corner. */
const IVY_STICKERS = [
  ...FACES,
  ...Object.values(IVY_CORNERS).flatMap((corner) =>
    FACES.filter((face) => dot(face, corner) > 0).map((face) =>
      add(corner, face),
    ),
  ),
];

/** `ivy`: a random state of the Ivy Cube that needs at least 2 moves, always as 8 moves of R, L, D and B. */
export const scrambleIvy = fixedLengthScrambler({
  turns: () => ({
    R: turnOf(IVY_STICKERS, unit(IVY_CORNERS.R), 1 / 3, 0),
    L: turnOf(IVY_STICKERS, unit(IVY_CORNERS.L), 1 / 3, 0),
    D: turnOf(IVY_STICKERS, unit(IVY_CORNERS.D), 1 / 3, 0),
    B: turnOf(IVY_STICKERS, unit(IVY_CORNERS.B), 1 / 3, 0),
  }),
  views: [IVY_STICKERS.map((_, i) => i)],
  // Every state can be solved in 8 moves, and also has a scramble of exactly 8.
  length: 8,
  minimum: 2,
});

/** The two stickers of each edge. */
const DINO_STICKERS = FACES.flatMap((face) =>
  FACES.filter((other) => dot(face, other) === 0).map((other) =>
    add(scale(face, 2), other),
  ),
);

const dinoTurns = () =>
  Object.fromEntries(
    Object.entries(CORNERS).map(([name, corner]) => [
      name,
      // Along the axis, an edge next to the corner is at sqrt(3), and the others at most at 1 / sqrt(3).
      turnOf(DINO_STICKERS, unit(corner), 1 / 3, 1),
    ]),
  );

const faceOf = (sticker: number) => Math.floor(sticker / 4);
/** Whether each face has a single colour. That is also so for a mirror image of the solved puzzle. */
const isDinoSolved = (state: Perm): boolean =>
  state.every((from, i) => faceOf(from) === faceOf(state[i - (i % 4)]!));

/** One sticker of each edge, four edges at a time. */
const DINO_VIEWS = [0, 1, 2].map((axis) =>
  DINO_STICKERS.flatMap((sticker, i) =>
    sticker[axis] === 0 && Math.abs(sticker[(axis + 1) % 3]!) === 2 ? [i] : [],
  ),
);

/**
 * `dino`: a random state of the Dino Cube that needs at least 2 moves, however it is held. Always 11 moves around its
 * corners.
 */
export const scrambleDino = fixedLengthScrambler({
  turns: dinoTurns,
  views: DINO_VIEWS,
  // Every state can be solved in 11 moves, and also has a scramble of exactly 11 when held in one of 12 ways.
  length: 11,
  minimum: 0,
  isTooEasy: (state, moves) =>
    [state, ...moves.map((move) => compose(state, move))].some(isDinoSolved),
  rotations: () => [
    ...Object.values(CORNERS).map((corner) =>
      turnOf(DINO_STICKERS, unit(corner), 1 / 3, -Infinity),
    ),
    ...FACES.slice(3).map((face) =>
      turnOf(DINO_STICKERS, face, 1 / 2, -Infinity),
    ),
  ],
});

/** The edges by one point, and the three stickers of each corner. */
const REDI_EDGES = [-2, 2].flatMap((a) =>
  [-2, 2].flatMap((b): Vector[] => [
    [a, b, 0],
    [a, 0, b],
    [0, a, b],
  ]),
);
const REDI_STICKERS = [
  ...REDI_EDGES,
  ...Object.values(CORNERS).flatMap((corner) =>
    FACES.filter((face) => dot(face, corner) > 0).map((face) =>
      add(corner, face),
    ),
  ),
];
const isEdge = (sticker: number) => sticker < REDI_EDGES.length;
const isLow = (sticker: number) => REDI_STICKERS[sticker]![1] < 0;
const rediStickers = (wanted: (sticker: number) => boolean) =>
  REDI_STICKERS.map((_, i) => i).filter(wanted);

/**
 * `redi`: a random state of the Redi Cube that needs at least 2 moves. It has at most 24.
 */
export const scrambleRedi = phasedScrambler({
  turns: () =>
    Object.fromEntries(
      Object.entries(CORNERS).map(([name, corner]) => [
        name,
        // Along the axis, the corner and the edges next to it are at 4 / sqrt(3), and others at most at half of that.
        turnOf(REDI_STICKERS, unit(corner), 1 / 3, 2),
      ]),
    ),
  phases: () => [
    // The bottom layer, with moves around all corners.
    {
      moves: Object.keys(CORNERS),
      tables: [
        [
          rediStickers((s) => isEdge(s) && isLow(s)),
          rediStickers((s) => !isEdge(s) && isLow(s)),
        ],
      ],
    },
    // The upper corners turn everything else, and nothing in the bottom layer.
    {
      moves: ["F", "L", "B", "R"],
      tables: [
        [
          rediStickers((s) => isEdge(s) && !isLow(s)),
          rediStickers((s) => !isEdge(s) && !isLow(s)),
        ],
      ],
    },
  ],
});
