/** Reads the images of `drawScramble()` for the tests. Shares no code with the package. */

export interface Shape {
  readonly fill: string;
  /** The middle of the shape. */
  readonly x: number;
  readonly y: number;
}

/** Every polygon of an image. */
export const shapesOf = (svg: string): Shape[] =>
  [...svg.matchAll(/<polygon points="([^"]*)" fill="([^"]*)" ?\/>/g)].map(
    ([, points = "", fill = ""]) => {
      const corners = points.split(" ").map((point) => point.split(","));
      const mean = (axis: number) =>
        corners.reduce((sum, corner) => sum + Number(corner[axis]), 0) /
        corners.length;
      return { fill, x: mean(0), y: mean(1) };
    },
  );

/** The different values among `values` in order, taking those that only rounding sets apart as one. */
const steps = (values: number[]): number[] =>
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
