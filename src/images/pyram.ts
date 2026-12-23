/** The Pyraminx. The edges of its stickers are 1 long. */
import type { Puzzle } from "./puzzle";
import {
  placeFace,
  solid,
  type NetFace,
  type Sticker,
  type Turn,
} from "./solid";
import { add, scale, type Vector } from "../vectors";
import type { Point } from "./svg";

/** How many stickers a side has. */
const SIDE = 3;

/** The directions of the corners, all of length 1: U on top, B at the back and the others in front. */
const CORNERS = {
  U: [0, 1, 0],
  L: [-Math.sqrt(2 / 3), -1 / 3, Math.sqrt(2) / 3],
  R: [Math.sqrt(2 / 3), -1 / 3, Math.sqrt(2) / 3],
  B: [0, -1 / 3, (-2 * Math.sqrt(2)) / 3],
} as const satisfies Record<string, Vector>;
type Corner = keyof typeof CORNERS;

/** From the middle to a corner. */
const RADIUS = (SIDE * Math.sqrt(6)) / 4;
/** How far apart the cuts are. The puzzle is as high as four thirds of the radius. */
const LAYER = (RADIUS * 4) / 3 / SIDE;

/** The corners of each face. */
const FACES = { F: "ULR", R: "URB", D: "LRB", L: "ULB" } as const;
type Face = keyof typeof FACES;
const FACE_NAMES = Object.keys(FACES) as Face[];

function stickers(): Sticker<Face>[] {
  return FACE_NAMES.flatMap((colour) => {
    const [p, q, r] = [...FACES[colour]].map((name) =>
      scale(CORNERS[name as Corner], RADIUS / SIDE),
    ) as [Vector, Vector, Vector];
    /** The point `i` steps from p to q and `j` from p to r. */
    const at = (i: number, j: number) =>
      add(scale(p, SIDE - i - j), scale(q, i), scale(r, j));
    const triangles: Sticker<Face>[] = [];
    for (let i = 0; i < SIDE; i++)
      for (let j = 0; i + j < SIDE; j++) {
        const [right, down] = [at(i + 1, j), at(i, j + 1)];
        triangles.push({ colour, corners: [at(i, j), right, down] });
        if (i + j < SIDE - 1)
          triangles.push({ colour, corners: [right, at(i + 1, j + 1), down] });
      }
    return triangles;
  });
}

/** F points up. The other three are folded out from its sides, so that they point down. */
function faces(): NetFace[] {
  /** From the middle of a face to the middles of those next to it, with some space between them. */
  const apart = (SIDE / Math.sqrt(3)) * 1.14;
  const [x, y] = [(apart * Math.sqrt(3)) / 2, -apart / 2];
  const face = (missing: Corner, tip: Corner, points: 1 | -1, middle: Point) =>
    placeFace(scale(CORNERS[missing], -1), CORNERS[tip], [0, points], middle);
  return [
    face("B", "U", -1, [0, 0]),
    face("L", "R", 1, [x, y]),
    face("R", "L", 1, [-x, y]),
    face("U", "B", 1, [0, apart]),
  ];
}

function read(move: string): Turn | undefined {
  const [, name = "", back] = /^([ULRBulrb])(')?$/.exec(move) ?? [];
  if (!name) return undefined;
  const corner = name.toUpperCase();
  const layers = name === corner ? 2 : 1;
  return {
    axis: CORNERS[corner as Corner],
    by: back ? 2 / 3 : 1 / 3,
    includes: (height) => height > RADIUS - layers * LAYER,
  };
}

export const pyram = (): Puzzle<Face, "net" | "3d"> =>
  solid({
    name: "Pyraminx",
    colours: { F: "#00ff00", R: "#0000ff", D: "#ffff00", L: "#ff0000" },
    line: 0.02,
    ...{ stickers, read },
    net: () => ({ faces: faces() }),
    allowed: "Use U, L, R and B, tips such as u, and ' as in U' or u'",
  });
