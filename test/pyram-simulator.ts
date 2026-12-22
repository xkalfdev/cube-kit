/**
 * A Pyraminx simulator that shares nothing with the package: 36 stickers in space, turned by real rotations.
 * The corners are four of a cube's, so that every turn of 120 degrees keeps whole coordinates.
 */
export type Vector = readonly [x: number, y: number, z: number];

/** With U on top and its face U-L-R in front, L is on the left and B behind. */
export const CORNERS: Record<string, Vector> = {
  U: [1, 1, 1],
  L: [1, -1, -1],
  R: [-1, 1, -1],
  B: [-1, -1, 1],
};
export const NAMES = Object.keys(CORNERS);
export const dot = (a: Vector, b: Vector) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/**
 * The middle of each sticker, by its weights on the corners of its face, in ninths. A face has a sticker on each
 * tip (7, 1, 1), on each centre piece below a tip (5, 2, 2) and on each edge (4, 4, 1).
 */
export const PLACES = [
  { kind: "tip", weights: [7, 1, 1] },
  { kind: "centre", weights: [5, 2, 2] },
  { kind: "edge", weights: [1, 4, 4] },
].flatMap(({ kind, weights }) =>
  NAMES.flatMap((away) => {
    const face = NAMES.filter((name) => name !== away);
    return face.map((_, turn) => ({
      kind,
      /** The corner opposite the sticker's face, which stands for its colour. */
      away,
      /** For a tip or a centre, its corner. */
      corner: face[turn]!,
      at: [0, 1, 2].map((axis) =>
        face.reduce(
          (sum, name, i) =>
            sum + weights[(i - turn + 3) % 3]! * CORNERS[name]![axis]!,
          0,
        ),
      ) as unknown as Vector,
    }));
  }),
);

/** Rotates `v` 120 degrees clockwise as seen by someone looking at the corner `n` from outside. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const sideways = cross(v, n);
  const along = dot(v, n);
  return [0, 1, 2].map(
    (i) => (sideways[i]! - v[i]! + n[i]! * along) / 2,
  ) as unknown as Vector;
};

/** A puzzle is the sticker at each place. Stickers are numbered by their places when solved. */
export type Puzzle = readonly number[];
export const SOLVED: Puzzle = PLACES.map((_, i) => i);

/** Per move, the place each place gets its sticker from. */
export const MOVES = new Map(
  Object.entries(CORNERS).flatMap(([name, corner]) =>
    [
      { move: name, weight: 4 },
      { move: name.toLowerCase(), weight: 7 },
    ].flatMap(({ move, weight }) => {
      const once = [...SOLVED];
      PLACES.forEach(({ at }, i) => {
        // How near a sticker is to the corner: this is 4 * weight - 9.
        if (dot(at, corner) < 4 * weight - 9) return;
        const to = String(turnClockwise(at, corner));
        once[PLACES.findIndex((place) => String(place.at) === to)] = i;
      });
      return [
        [move, once],
        [`${move}'`, once.map((from) => once[from]!)],
      ] as const;
    }),
  ),
);
export const BIG_MOVES = [...MOVES.keys()].filter((name) => /[A-Z]/.test(name));

export const turn = (puzzle: Puzzle, move: string): Puzzle =>
  MOVES.get(move)!.map((from) => puzzle[from]!);
export const apply = (moves: string, puzzle = SOLVED): Puzzle =>
  moves.split(" ").filter(Boolean).reduce(turn, puzzle);
