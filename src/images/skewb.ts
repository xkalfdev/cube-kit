/** The Skewb: a cube whose faces are cut from the middle of each side to the next. */
import {
  CUBE_COLOURS,
  cubeNet,
  FACE_NAMES,
  FACES,
  onFace,
  type CubeFace,
} from "./cube";
import type { Puzzle } from "./puzzle";
import { solid, type Sticker, type Turn } from "./solid";
import { add, unit } from "../vectors";

const SIZE = 3;

/** The corner that each move turns, by its faces. */
const CORNERS = { U: "ULB", R: "DRB", L: "DLF", B: "DBL" } as const;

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
    colours: CUBE_COLOURS,
    ...{ stickers, read },
    net: () => ({ faces: cubeNet(SIZE) }),
    allowed: "Use U, R, L and B, and ' as in U'",
  });
