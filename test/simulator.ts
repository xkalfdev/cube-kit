/**
 * Sticker-level 3x3x3 simulator, used as the test oracle.
 *
 * It deliberately imports nothing from the package. Every sticker is a point in space with an outward
 * normal, and every move is a real rotation of the stickers in the turning layers.
 *
 * Axes: x points to R, y to U, z to F.
 */
type Vector = readonly [x: number, y: number, z: number];

interface Sticker {
  /** Face this sticker belongs to on a solved cube. */
  colour: string;
  /** Identifies the piece the sticker is glued to, by that piece's solved position. */
  piece: string;
  position: Vector;
  normal: Vector;
}

export type Cube = readonly Sticker[];

const FACES: Record<string, Vector> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const same = (a: Vector, b: Vector) => a.every((value, i) => value === b[i]);

/** Rotates `v` 90 degrees clockwise as seen by someone looking at the face with outward normal `n`. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const along = dot(v, n);
  // Rodrigues' formula at -90 degrees: v x n + n (n . v). Adding 0 turns -0 into 0.
  return [
    v[1] * n[2] - v[2] * n[1] + n[0] * along + 0,
    v[2] * n[0] - v[0] * n[2] + n[1] * along + 0,
    v[0] * n[1] - v[1] * n[0] + n[2] * along + 0,
  ];
};

/** Which face each move turns like, and which layers (measured along that face's normal) it turns. */
const MOVES: Record<string, { face: string; layers: readonly number[] }> = {
  U: { face: "U", layers: [1] },
  R: { face: "R", layers: [1] },
  F: { face: "F", layers: [1] },
  D: { face: "D", layers: [1] },
  L: { face: "L", layers: [1] },
  B: { face: "B", layers: [1] },
  Rw: { face: "R", layers: [0, 1] },
  Lw: { face: "L", layers: [0, 1] },
  Fw: { face: "F", layers: [0, 1] },
  Uw: { face: "U", layers: [0, 1] },
  M: { face: "L", layers: [0] },
  E: { face: "D", layers: [0] },
  x: { face: "R", layers: [-1, 0, 1] },
  y: { face: "U", layers: [-1, 0, 1] },
  z: { face: "F", layers: [-1, 0, 1] },
};

export const SOLVED: Cube = Object.entries(FACES).flatMap(
  ([colour, normal]) => {
    const stickers: Sticker[] = [];
    for (const x of [-1, 0, 1]) {
      for (const y of [-1, 0, 1]) {
        for (const z of [-1, 0, 1]) {
          const position: Vector = [x, y, z];
          if (dot(position, normal) === 1)
            stickers.push({
              colour,
              piece: String(position),
              position,
              normal,
            });
        }
      }
    }
    return stickers;
  },
);

/** Applies a space-separated move sequence. Throws on anything that isn't a known move. */
export function apply(moves: string, cube: Cube = SOLVED): Cube {
  for (const token of moves.split(" ").filter(Boolean)) {
    const [, name = "", suffix = ""] = /^(\w+?)(2|')?$/.exec(token) ?? [];
    const move = MOVES[name];
    const axis = move && FACES[move.face];
    if (!move || !axis)
      throw new Error(`Simulator does not know the move "${token}"`);
    const quarterTurns = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;
    for (let i = 0; i < quarterTurns; i++) {
      cube = cube.map((sticker) =>
        move.layers.includes(dot(sticker.position, axis))
          ? {
              ...sticker,
              position: turnClockwise(sticker.position, axis),
              normal: turnClockwise(sticker.normal, axis),
            }
          : sticker,
      );
    }
  }
  return cube;
}

/** The colour showing on `face` of the piece at `position`. */
export function colourAt(cube: Cube, position: Vector, face: string): string {
  const normal = FACES[face];
  const sticker = cube.find(
    (s) => normal && same(s.position, position) && same(s.normal, normal),
  );
  if (!sticker) throw new Error(`No ${face} sticker at ${position}`);
  return sticker.colour;
}

/** Order-independent text form, for comparing two cubes. */
export const fingerprint = (cube: Cube): string =>
  cube
    .map((s) => `${s.position}/${s.normal}=${s.colour}`)
    .sort()
    .join(" ");

/** Every corner and edge, in the order `pieces` numbers them. */
export const PIECE_NAMES = {
  corner: ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"],
  edge: [
    ...["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB"],
    ...["FR", "FL", "BL", "BR"],
  ],
} as const;

/** The solved position of a piece named by its faces, which is the sum of their directions. */
const homeOf = (name: string): string =>
  String(
    [0, 1, 2].map((axis) =>
      [...name].reduce((sum, face) => sum + FACES[face]![axis]!, 0),
    ),
  );

export interface PlacedPiece {
  /** Index of the piece that is here; positions and pieces share one numbering. */
  piece: number;
  /** Corners: clockwise twist, 0-2. Edges: 0 when solvable without F or B quarter turns, else 1. */
  orientation: number;
}

/** The piece in every corner or edge position, in `PIECE_NAMES` order. The cube must be held with its centres solved. */
export function pieces(cube: Cube, kind: "corner" | "edge"): PlacedPiece[] {
  const size = kind === "corner" ? 3 : 2;
  const homes = PIECE_NAMES[kind].map(homeOf);
  const byPosition = Map.groupBy(cube, (s) => String(s.position));
  return homes.map((home) => {
    const here = byPosition.get(home) ?? [];
    // The reference sticker is the U/D one, or F/B for an edge without one.
    const wanted = here.some((s) => "UD".includes(s.colour)) ? "UD" : "FB";
    const reference = here.find((s) => wanted.includes(s.colour));
    const [first] = here;
    if (!reference || !first || here.length !== size)
      throw new Error(`Broken piece at ${home}`);

    const { position, normal } = reference;
    let orientation: number;
    if (kind === "edge") {
      // Same reference rule, applied to the position's own faces.
      const onReferenceFace =
        position[1] !== 0 ? normal[1] !== 0 : normal[2] !== 0;
      orientation = onReferenceFace ? 0 : 1;
    } else if (normal[1] !== 0) {
      orientation = 0;
    } else {
      // Going clockwise from U/D, the next face is on the x axis at half of the corners, z at the others.
      const nextIsX = position[0] * position[1] * position[2] > 0;
      orientation = (normal[0] !== 0) === nextIsX ? 1 : 2;
    }
    return { piece: homes.indexOf(first.piece), orientation };
  });
}
