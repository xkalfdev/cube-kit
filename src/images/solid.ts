/**
 * A puzzle with flat faces: its stickers as polygons in space, which moves rotate.
 *
 * Axes: x points to R, y to U, z to F. The middle of the puzzle is at 0.
 */
import type { Shape } from "./svg";

export type Vector = readonly [x: number, y: number, z: number];

/** One sticker, wherever it is now. */
export interface Sticker<Face extends string> {
  /** The face it is on when solved, which gives its colour. */
  readonly colour: Face;
  readonly corners: readonly Vector[];
}

/** A move: the stickers in some layers turn about an axis through the middle of the puzzle. */
export interface Turn {
  /** Of length 1. The turn is clockwise as seen by someone looking at the face this points out of. */
  readonly axis: Vector;
  /** In parts of a full turn, such as 1/4. */
  readonly by: number;
  /** Which stickers turn, by how far along the axis their middle is. */
  readonly includes: (height: number) => boolean;
}

/** Where a net shows a face, and how the face is turned there. */
export interface NetFace {
  /** Points out of the face. */
  readonly normal: Vector;
  /** The directions in space that point to the right and down in the net. Both have length 1. */
  readonly right: Vector;
  readonly down: Vector;
  /** Where the middle of the face is in the net. */
  readonly middle: readonly [x: number, y: number];
}

const dot = (a: Vector, b: Vector): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const middleOf = (corners: readonly Vector[]): Vector => {
  const mean = (axis: 0 | 1 | 2) =>
    corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
  return [mean(0), mean(1), mean(2)];
};

/** Rotates `v` about `axis`, clockwise by `angle` in radians. */
function rotate(v: Vector, axis: Vector, angle: number): Vector {
  // Rodrigues' formula, for which clockwise is negative.
  const [cos, sin] = [Math.cos(angle), Math.sin(-angle)];
  const along = dot(v, axis) * (1 - cos);
  return [
    v[0] * cos + (axis[1] * v[2] - axis[2] * v[1]) * sin + axis[0] * along,
    v[1] * cos + (axis[2] * v[0] - axis[0] * v[2]) * sin + axis[1] * along,
    v[2] * cos + (axis[0] * v[1] - axis[1] * v[0]) * sin + axis[2] * along,
  ];
}

export const turn = <Face extends string>(
  stickers: readonly Sticker<Face>[],
  { axis, by, includes }: Turn,
): readonly Sticker<Face>[] =>
  stickers.map((sticker) =>
    includes(dot(middleOf(sticker.corners), axis))
      ? {
          colour: sticker.colour,
          corners: sticker.corners.map((corner) =>
            rotate(corner, axis, by * 2 * Math.PI),
          ),
        }
      : sticker,
  );

/** Lays the faces out flat. A sticker is on the face whose direction it is furthest in. */
export const unfold = <Face extends string>(
  stickers: readonly Sticker<Face>[],
  faces: readonly NetFace[],
): Shape<Face>[] =>
  stickers.map(({ colour, corners }) => {
    const at = middleOf(corners);
    const { right, down, middle } = faces.reduce((best, face) =>
      dot(at, face.normal) > dot(at, best.normal) ? face : best,
    );
    return {
      colour,
      points: corners.map((corner) => [
        middle[0] + dot(corner, right),
        middle[1] + dot(corner, down),
      ]),
    };
  });
