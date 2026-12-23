/** Reads the images of `drawScramble()` for the tests. Shares no code with the package. */

type Point = readonly [x: number, y: number];

export interface Shape {
  readonly fill: string;
  readonly corners: readonly Point[];
  /** The middle of the shape. */
  readonly x: number;
  readonly y: number;
}

/** Every polygon of an image. */
export const shapesOf = (svg: string): Shape[] =>
  [...svg.matchAll(/<polygon points="([^"]*)" fill="([^"]*)"[^>]*>/g)].map(
    ([, points = "", fill = ""]) => {
      const corners = points
        .split(" ")
        .map((point) => point.split(",").map(Number) as [number, number]);
      const mean = (axis: 0 | 1) =>
        corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
      return { fill, corners, x: mean(0), y: mean(1) };
    },
  );

/** The different values among `values` in order, taking those that only rounding sets apart as one. */
export const steps = (values: number[]): number[] =>
  values
    .toSorted((a, b) => a - b)
    .filter((value, i, sorted) => i === 0 || value - sorted[i - 1]! > 0.01);

/** The shapes as rows of text, one letter for each and a dot where there is none. `letters` has that of each fill. */
export function gridOf(svg: string, letters: Record<string, string>): string[] {
  const shapes = shapesOf(svg);
  const [xs, ys] = [
    steps(shapes.map((s) => s.x)),
    steps(shapes.map((s) => s.y)),
  ];
  const near = (all: number[], value: number) =>
    all.findIndex((other) => Math.abs(other - value) <= 0.01);
  const grid = ys.map(() => xs.map(() => "."));
  for (const { x, y, fill } of shapes) {
    const row = grid[near(ys, y)]!;
    const column = near(xs, x);
    if (row[column] !== ".") throw new Error(`Two shapes at ${x},${y}`);
    row[column] = letters[fill] ?? "?";
  }
  return grid.map((row) => row.join(""));
}

/** Every circle of an image. */
export const circlesOf = (svg: string) =>
  [
    ...svg.matchAll(
      /<circle cx="([^"]*)" cy="([^"]*)" r="([^"]*)" fill="([^"]*)"[^>]*>/g,
    ),
  ].map(([, x, y, radius, fill = ""]) => ({
    ...{ x: Number(x), y: Number(y), radius: Number(radius) },
    fill,
  }));

/** Every text of an image, with where its middle is. */
export const textsOf = (svg: string) =>
  [...svg.matchAll(/<text x="([^"]*)" y="([^"]*)"[^>]*>([^<]*)<\/text>/g)].map(
    ([, x, y, text = ""]) => ({ x: Number(x), y: Number(y), text }),
  );

/** Where a sticker should be in a net without gaps between the faces, in any unit and from any origin. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly fill: string;
}

type Vector = readonly number[];
const dot = (a: Vector, b: Vector) =>
  a.reduce((sum, n, i) => sum + n * b[i]!, 0);

/** Where the 3D view looks from: halfway between F and R, and 30 degrees up. x points to R, y to U, z to F. */
const [LEVEL, UP] = [Math.cos(Math.PI / 6) / Math.SQRT2, 1 / 2];
const VIEWER = [LEVEL, UP, LEVEL];

/** What the 3D view should show of stickers in space: only those that face the viewer. */
export const seenFrom3d = (
  stickers: readonly { at: Vector; facing: Vector; fill: string }[],
): Spot[] =>
  stickers
    .filter(({ facing }) => dot(facing, VIEWER) > 0)
    .map(({ at, fill }) => ({
      x: dot(at, [Math.SQRT1_2, 0, -Math.SQRT1_2]),
      y: dot(at, [UP / Math.SQRT2, -Math.cos(Math.PI / 6), UP / Math.SQRT2]),
      fill,
    }));

/** Moves and scales points so that they fill the same box. */
function normalise<T extends { x: number; y: number }>(points: readonly T[]) {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return points.map((point) => ({
    ...point,
    x: (point.x - left) / (right - left),
    y: (point.y - top) / (right - left),
    height: (bottom - top) / (right - left),
  }));
}

/**
 * The colours that differ from what `spots` expects, one line for each. Every shape has to belong to a different spot:
 * the nearest one. The gaps between faces move shapes a little, but much less than the size of a sticker.
 */
export function mismatches(svg: string, spots: readonly Spot[]): string[] {
  const shapes = normalise(shapesOf(svg));
  const expected = normalise(spots);
  const taken = new Set<number>();
  if (shapes.length !== spots.length)
    return [`${shapes.length} shapes instead of ${spots.length}`];
  return expected.flatMap((spot, i) => {
    const distances = shapes.map(({ x, y }) =>
      Math.hypot(x - spot.x, y - spot.y),
    );
    const nearest = distances.indexOf(Math.min(...distances));
    if (taken.has(nearest)) return [`spot ${i} shares a shape with another`];
    taken.add(nearest);
    const { fill } = shapes[nearest]!;
    return fill === spot.fill
      ? []
      : [`spot ${i} is ${fill} instead of ${spot.fill}`];
  });
}

/** Checks that no two polygons overlap, by looking for a line between each pair of convex ones. */
export function overlaps(svg: string): number {
  const shapes = shapesOf(svg).map(({ corners }) => corners);
  const apart = (a: readonly Point[], b: readonly Point[]) =>
    a.some(([x, y], i) => {
      const [nextX, nextY] = a[(i + 1) % a.length]!;
      const beyond = (points: readonly Point[]) =>
        points.map(
          ([px, py]) => (nextY - y) * (px - x) - (nextX - x) * (py - y),
        );
      const [own, other] = [beyond(a), beyond(b)];
      const slack = 0.01;
      return Math.max(...own) <= slack
        ? Math.min(...other) >= -slack
        : Math.min(...own) >= -slack && Math.max(...other) <= slack;
    });
  let count = 0;
  shapes.forEach((a, i) =>
    shapes.slice(i + 1).forEach((b) => {
      if (!apart(a, b) && !apart(b, a)) count++;
    }),
  );
  return count;
}
