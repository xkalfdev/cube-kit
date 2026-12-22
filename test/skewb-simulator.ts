/**
 * A Skewb simulator that shares nothing with the package: centres and corner stickers in space, turned by real
 * rotations. x points to R, y to U, z to F.
 */
export type Vector = readonly [x: number, y: number, z: number];

/**
 * The corner each move turns. WCA Regulation 12h describes them as seen with three faces visible: U on top, F on
 * the front left and R on the front right. The outline then has a vertex at the top, bottom right and bottom left.
 */
export const AXES: Record<string, Vector> = {
  U: [-1, 1, -1],
  R: [1, -1, -1],
  L: [-1, -1, 1],
  // The only corner that can't be seen.
  B: [-1, -1, -1],
};
export const dot = (a: Vector, b: Vector) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Rotates `v` 120 degrees clockwise as seen by someone looking at the corner `n` from outside. */
export const turnClockwise = (v: Vector, n: Vector): Vector => {
  const along = dot(v, n);
  return [
    (n[0] * along - v[0] - (n[1] * v[2] - n[2] * v[1])) / 2,
    (n[1] * along - v[1] - (n[2] * v[0] - n[0] * v[2])) / 2,
    (n[2] * along - v[2] - (n[0] * v[1] - n[1] * v[0])) / 2,
  ];
};

export const DIRECTIONS = [-1, 1].flatMap((s): Vector[] => [
  [s, 0, 0],
  [0, s, 0],
  [0, 0, s],
]);
/** Each sticker's place: the middle of its piece, and the way it faces. First the 6 centres, then the corners. */
export const PLACES = [
  ...DIRECTIONS.map((facing) => ({ piece: facing, facing })),
  ...[-1, 1].flatMap((x) =>
    [-1, 1].flatMap((y) =>
      [-1, 1].flatMap((z) => {
        const piece: Vector = [x, y, z];
        return DIRECTIONS.filter((d) => dot(d, piece) === 1).map((facing) => ({
          piece,
          facing,
        }));
      }),
    ),
  ),
];
export const placeOf = (piece: Vector, facing: Vector) =>
  PLACES.findIndex(
    (place) =>
      dot(place.piece, piece) === dot(piece, piece) &&
      dot(place.piece, place.piece) === dot(piece, piece) &&
      dot(place.facing, facing) === 1,
  );

/** A Skewb is the sticker at each place. Stickers are numbered by their places when solved. */
export type Skewb = readonly number[];
export const SOLVED: Skewb = PLACES.map((_, i) => i);

/** Per move, the place each place gets its sticker from. */
export const MOVES = new Map(
  Object.entries(AXES).flatMap(([name, axis]) => {
    const once = [...SOLVED];
    PLACES.forEach(({ piece, facing }, i) => {
      // The cut goes through the middle of the puzzle.
      if (dot(piece, axis) > 0)
        once[placeOf(turnClockwise(piece, axis), turnClockwise(facing, axis))] =
          i;
    });
    return [
      [name, once],
      [`${name}'`, once.map((from) => once[from]!)],
    ] as const;
  }),
);
export const MOVE_NAMES = [...MOVES.keys()];

export const apply = (moves: string, skewb = SOLVED): Skewb =>
  moves
    .split(" ")
    .filter(Boolean)
    .reduce((s, move) => MOVES.get(move)!.map((from) => s[from]!), skewb);
