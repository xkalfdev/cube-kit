/**
 * Sticker-level Megaminx simulator, used as the test oracle.
 *
 * It deliberately imports nothing from the package. The faces are the twelve directions of a dodecahedron, and
 * every move is a real rotation of the stickers in the turning layers.
 *
 * Axes: x points to the right, y to U, z to F.
 */
type Vector = readonly [x: number, y: number, z: number];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sum = (vectors: Vector[]): Vector =>
  vectors.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const opposite = (v: Vector): Vector => [-v[0], -v[1], -v[2]];

/** The normal of the face around U that is `steps` fifths of a turn to the right of F. */
const around = (steps: number): Vector => {
  const angle = (steps * 2 * Math.PI) / 5;
  const [high, out] = [1 / Math.sqrt(5), 2 / Math.sqrt(5)];
  return [out * Math.sin(angle), high, out * Math.cos(angle)];
};

const UPPER = {
  U: [0, 1, 0] as Vector,
  F: around(0),
  R: around(1),
  BR: around(2),
  BL: around(3),
  L: around(4),
};

/** The outward normal of each face. The lower six are opposite the upper ones. */
export const NORMALS = {
  ...UPPER,
  D: opposite(UPPER.U),
  B: opposite(UPPER.F),
  DBL: opposite(UPPER.R),
  DL: opposite(UPPER.BR),
  DR: opposite(UPPER.BL),
  DBR: opposite(UPPER.L),
};

export type Face = keyof typeof NORMALS;
export const FACES = Object.keys(NORMALS) as Face[];

export const adjacent = (a: Face, b: Face): boolean =>
  Math.abs(dot(NORMALS[a], NORMALS[b]) - 1 / Math.sqrt(5)) < 1e-9;

/** Every piece by the faces it touches: 12 centres, 30 edges and 20 corners. */
export const PIECES: readonly (readonly Face[])[] = FACES.flatMap((a, i) => {
  const next = FACES.slice(i + 1).filter((b) => adjacent(a, b));
  const corners = next.flatMap((b, j) =>
    next
      .slice(j + 1)
      .filter((c) => adjacent(b, c))
      .map((c) => [a, b, c]),
  );
  return [[a], ...next.map((b) => [a, b]), ...corners];
});

/** Every place a sticker can be: a face of a piece, with a point near that face to tell it apart from the others. */
const PLACES = PIECES.flatMap((piece) =>
  piece.map((face) => ({
    face,
    piece,
    point: sum([NORMALS[face], ...piece.map((f) => NORMALS[f])]),
  })),
);

/** The colour at each of `PLACES`, named after the face it is on when solved. */
export type Minx = readonly Face[];

export const SOLVED: Minx = PLACES.map(({ face }) => face);

/** Rotates `v` by `fifths` of a turn, clockwise as seen by someone looking at the face with outward normal `n`. */
function rotate(v: Vector, n: Vector, fifths: number): Vector {
  // Rodrigues' formula, for which clockwise is negative.
  const angle = (-fifths * 2 * Math.PI) / 5;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const along = dot(v, n) * (1 - cos);
  return [
    v[0] * cos + (n[1] * v[2] - n[2] * v[1]) * sin + n[0] * along,
    v[1] * cos + (n[2] * v[0] - n[0] * v[2]) * sin + n[1] * along,
    v[2] * cos + (n[0] * v[1] - n[1] * v[0]) * sin + n[2] * along,
  ];
}

/** Where the sticker that a move brings to each place comes from. */
type Turn = readonly number[];

/** Turns the pieces that `moves` accepts about the axis of `face`. */
const turn = (
  face: Face,
  fifths: number,
  moves: (piece: readonly Face[]) => boolean,
): Turn =>
  PLACES.map(({ piece, point }, i) => {
    if (!moves(piece)) return i;
    const from = rotate(point, NORMALS[face], -fifths);
    return PLACES.findIndex((other) =>
      other.point.every((value, axis) => Math.abs(value - from[axis]!) < 1e-6),
    );
  });

/** What the big moves turn like, and the face whose layer they hold still. */
const BIG = {
  R: { like: "DBR", still: "L" },
  D: { like: "D", still: "U" },
} as const;

/** Reads one move: `R++`, `R--`, `D++`, `D--`, or any face followed by nothing, `'`, `2` or `2'`. */
function parse(move: string): Turn {
  const [, big, sign] = /^([RD])(\+\+|--)$/.exec(move) ?? [];
  if (big) {
    const { like, still } = BIG[big as keyof typeof BIG];
    return turn(like, sign === "++" ? 2 : -2, (p) => !p.includes(still));
  }
  const [, name, double, back] = /^([A-Z]+)(2?)('?)$/.exec(move) ?? [];
  const face = FACES.find((f) => f === name);
  if (!face) throw new Error(`Not a Megaminx move: "${move}"`);
  const fifths = (double ? 2 : 1) * (back ? -1 : 1);
  return turn(face, fifths, (piece) => piece.includes(face));
}

const turns = new Map<string, Turn>();

/** Applies `moves`, separated by single spaces. */
export function apply(moves: string, minx: Minx = SOLVED): Minx {
  for (const move of moves.split(" ")) {
    const known = turns.get(move) ?? parse(move);
    turns.set(move, known);
    const before = minx;
    minx = known.map((from) => before[from]!);
  }
  return minx;
}

/** The colour on `face` of the piece that touches it and `others`. */
export const colourAt = (minx: Minx, face: Face, ...others: Face[]): Face =>
  minx[
    PLACES.findIndex(
      (place) =>
        place.face === face &&
        place.piece.length === others.length + 1 &&
        others.every((other) => place.piece.includes(other)),
    )
  ]!;

/** Whether each face has a single colour, however the whole puzzle is held. */
export function isSolved(minx: Minx): boolean {
  const colours = new Map<Face, Face>();
  return PLACES.every(({ face }, i) => {
    if (!colours.has(face)) colours.set(face, minx[i]!);
    return colours.get(face) === minx[i];
  });
}
