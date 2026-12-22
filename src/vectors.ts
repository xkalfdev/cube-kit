/** Vectors in space, and what turns of layers do to points. Axes: x points to R, y to U, z to F. */
import type { Perm } from "./groups";

export type Vector = readonly [x: number, y: number, z: number];

export const dot = (a: Vector, b: Vector): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const scale = (v: Vector, by: number): Vector => [
  v[0] * by,
  v[1] * by,
  v[2] * by,
];
export const add = (...vectors: Vector[]): Vector =>
  vectors.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
export const unit = (v: Vector): Vector => scale(v, 1 / Math.sqrt(dot(v, v)));

/** The direction of length 1 along a face that comes closest to `towards`. */
export const along = (normal: Vector, towards: Vector): Vector =>
  unit(add(towards, scale(normal, -dot(normal, towards))));

/** Rotates `v` about `axis`, clockwise by `angle` in radians. */
export function rotate(v: Vector, axis: Vector, angle: number): Vector {
  // Rodrigues' formula, for which clockwise is negative.
  const [cos, sin] = [Math.cos(angle), Math.sin(-angle)];
  const along = dot(v, axis) * (1 - cos);
  return add(scale(v, cos), scale(cross(axis, v), sin), scale(axis, along));
}

/**
 * What a turn does to pieces given as points: those further along `axis`, of length 1, than `above` turn clockwise by
 * `by`, in parts of a full turn. Every point that turns has to end up at another one.
 */
export function turnOf(
  points: readonly Vector[],
  axis: Vector,
  by: number,
  above: number,
): Perm {
  const perm = points.map((_, i) => i);
  points.forEach((point, from) => {
    if (dot(point, axis) <= above) return;
    const to = rotate(point, axis, by * 2 * Math.PI);
    const near = (other: Vector) =>
      Math.hypot(...add(other, scale(to, -1))) < 1e-6;
    perm[points.findIndex(near)] = from;
  });
  return perm;
}

/**
 * The directions of a dodecahedron's faces, named as on a Megaminx: `F`, `R`, `BR`, `BL` and `L` go around `U`, and the
 * lower six are opposite the upper ones.
 */
export function dodecahedron() {
  /** The face this many fifths of a turn to the right of F, around U. */
  const around = (fifths: number): Vector => {
    const angle = (fifths * 2 * Math.PI) / 5;
    return scale(
      [2 * Math.sin(angle), 1, 2 * Math.cos(angle)],
      1 / Math.sqrt(5),
    );
  };
  const U: Vector = [0, 1, 0];
  const [F, R, BR, BL, L] = [0, 1, 2, 3, 4].map(around) as [
    ...[Vector, Vector, Vector, Vector, Vector],
  ];
  const opposite = (v: Vector) => scale(v, -1);
  return {
    ...{ U, F, R, BR, BL, L },
    ...{ D: opposite(U), B: opposite(F), DBL: opposite(R) },
    ...{ DL: opposite(BR), DR: opposite(BL), DBR: opposite(L) },
  };
}
