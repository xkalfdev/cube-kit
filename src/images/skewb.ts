/** The Skewb: a cube whose faces are cut from the middle of each side to the next. */
import { FACE_NAMES, FACES, onFace, type CubeFace } from "./cube";
import type { Puzzle } from "./puzzle";
import { solid, type NetFace, type Sticker, type Turn } from "./solid";
import type { Point } from "./svg";
import { add, scale, unit } from "../vectors";

const SIZE = 3;

/** The corner that each move turns, by its faces. */
const CORNERS = { U: "ULB", R: "DRB", L: "DLF", B: "DBL" } as const;

/** How the net shows a square: its right and down side, both of length 1 and 30 degrees from level or upright. */
const [WIDE, HIGH] = [Math.sqrt(3) / 2, 1 / 2];
const ON_TOP = { right: [WIDE, HIGH], down: [-WIDE, HIGH] } as const;
const ON_LEFT = { right: [WIDE, HIGH], down: [0, 1] } as const;
const ON_RIGHT = { right: [WIDE, -HIGH], down: [0, 1] } as const;

/**
 * U, F and R as seen from the corner between them, which is at 0. L is folded out from F, B from R, and D from F. The
 * middles are for faces of size 1.
 */
const NET: Readonly<
  Record<CubeFace, { right: Point; down: Point; middle: Point }>
> = {
  U: { ...ON_TOP, middle: [0, -HIGH] },
  F: { ...ON_LEFT, middle: [-WIDE / 2, HIGH / 2] },
  R: { ...ON_RIGHT, middle: [WIDE / 2, HIGH / 2] },
  L: { ...ON_LEFT, middle: [-1.5 * WIDE, -HIGH / 2] },
  B: { ...ON_RIGHT, middle: [1.5 * WIDE, -HIGH / 2] },
  D: { ...ON_LEFT, middle: [-WIDE / 2, 1 + HIGH / 2] },
};

function faces(): NetFace[] {
  /** With some space between the faces. */
  const apart = SIZE * 1.074;
  return FACE_NAMES.map((name) => {
    const { normal, right, down } = FACES[name];
    const shown = NET[name];
    const along = (axis: 0 | 1) =>
      add(scale(right, shown.right[axis]), scale(down, shown.down[axis]));
    return {
      normal,
      right: along(0),
      down: along(1),
      middle: [shown.middle[0] * apart, shown.middle[1] * apart],
    };
  });
}

const stickers = (): Sticker<CubeFace>[] =>
  FACE_NAMES.flatMap((colour) => {
    const half = SIZE / 2;
    const at = (x: number, y: number) =>
      onFace(colour, SIZE, x * half, y * half);
    return [
      { colour, corners: [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)] },
      ...[-1, 1].flatMap((x) =>
        [-1, 1].map((y) => ({
          colour,
          corners: [at(x, y), at(x, 0), at(0, y)],
        })),
      ),
    ];
  });

function read(move: string): Turn | undefined {
  const [, name, back] = /^([URLB])(')?$/.exec(move) ?? [];
  if (!name) return undefined;
  const faces = [...CORNERS[name as keyof typeof CORNERS]] as CubeFace[];
  return {
    axis: unit(add(...faces.map((face) => FACES[face].normal))),
    by: back ? 2 / 3 : 1 / 3,
    // The cut goes through the middle of the puzzle.
    includes: (height) => height > 0,
  };
}

export const skewb = (): Puzzle<CubeFace, "net" | "3d"> =>
  solid({
    name: "Skewb",
    colours: {
      ...{ U: "#ffffff", R: "#ff0000", F: "#00ff00" },
      ...{ D: "#ffff00", L: "#ff8800", B: "#0000ff" },
    },
    line: 0.03,
    ...{ stickers, read },
    net: () => ({ faces: faces() }),
    allowed: "Use U, R, L and B, and ' as in U'",
  });
