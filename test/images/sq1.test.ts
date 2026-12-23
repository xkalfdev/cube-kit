import { describe, expect, test } from "bun:test";
import { drawScramble, scramble } from "../../src/index";
import { seeded, times } from "../helpers";
import { apply, isCorner, PIECES, SOLVED } from "../sq1/simulator";
import { overlaps, shapesOf, steps, type Shape } from "./svg";

/** With yellow on top and red in front. */
const FILLS: Record<string, string> = {
  ...{ U: "#ffff00", R: "#00ff00", F: "#ff0000" },
  ...{ D: "#ffffff", L: "#0000ff", B: "#ff8800" },
};
const SIDES: Record<string, number> = { R: 0, B: 90, L: 180, F: 270 };
const mod360 = (angle: number) => ((angle % 360) + 360) % 360;
/** How far apart two angles are. */
const between = (a: number, b: number) => Math.abs(mod360(a - b + 180) - 180);

/** Finds the two layers by their middles, where a corner of every piece's sticker is. */
function read(svg: string) {
  const shapes = shapesOf(svg);
  const counts = new Map<string, number>();
  for (const point of shapes.flatMap(({ corners }) => corners))
    counts.set(String(point), (counts.get(String(point)) ?? 0) + 1);
  const middles = [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([point]) => point.split(",").map(Number) as [number, number])
    .toSorted((a, b) => a[0] - b[0]);
  // Upright rectangles. The stickers of the layers have other shapes.
  const isMiddle = ({ corners }: Shape) =>
    [0, 1].every((axis) => steps(corners.map((c) => c[axis]!)).length === 2);
  const isRight = ({ x }: Shape) => x > (middles[0]![0] + middles[1]![0]) / 2;
  const layers = middles.map(([x, y], i) =>
    shapes
      .filter((shape) => !isMiddle(shape))
      .filter((shape) => isRight(shape) === (i === 1))
      .map((shape) => ({
        fill: shape.fill,
        inner: shape.corners.some(([cx, cy]) => cx === x && cy === y),
        // Counter-clockwise as seen in the image, with the right at 0.
        angle: mod360((Math.atan2(y - shape.y, shape.x - x) * 180) / Math.PI),
      })),
  );
  return {
    layers,
    /** The middle layer as shown with the top, and with the bottom. */
    bars: [false, true].map((right) =>
      shapes
        .filter((shape) => isMiddle(shape) && isRight(shape) === right)
        .toSorted((a, b) => a.x - b.x),
    ),
    /** The height of the middles of the layers. */
    level: middles[0]![1],
  };
}

/** Every sticker of the top and bottom that the simulator expects. The bottom is seen with the front at the top. */
function expected(moves: string) {
  const { places } = moves ? apply(moves) : SOLVED;
  return PIECES.map((name, piece) => {
    const { top, start } = places[piece]!;
    const width = isCorner(piece) ? 60 : 30;
    const middle = mod360((top ? 1 : -1) * (start + width / 2));
    // Clockwise as seen when facing the layer, which no move changes.
    const home = SOLVED.places[piece]!;
    const from = mod360((home.top ? 1 : -1) * (home.start + width / 2));
    const seenAt = (side: string) => mod360((home.top ? 1 : -1) * SIDES[side]!);
    const sides = [...name.slice(1)].toSorted(
      (a, b) => mod360(from - seenAt(a) + 180) - mod360(from - seenAt(b) + 180),
    );
    return {
      top,
      middle,
      inner: FILLS[name[0]!]!,
      sides: sides.map((s) => FILLS[s]!),
    };
  });
}

const SCRAMBLES = [
  ...["", "/", "(1,0)", "(0,-1)", "(1,0) /", "(-5,6)", "/ (3,0) /"],
  ...times(1, () => seeded(42)).flatMap((rng) =>
    times(60, () => scramble("sq1", { rng })),
  ),
];

describe("sq1", () => {
  test("every piece has the right place, size and colours", () => {
    for (const moves of SCRAMBLES) {
      const { layers } = read(drawScramble("sq1", moves));
      const pieces = expected(moves);
      expect(layers.flat()).toHaveLength(16 + 8 + 16);
      for (const { top, middle, inner, sides } of pieces) {
        const layer = layers[top ? 0 : 1]!;
        const at = (angle: number, isInner: boolean) =>
          layer
            .filter((s) => s.inner === isInner && between(s.angle, angle) < 8)
            .map(({ fill }) => fill);
        expect(at(middle, true)).toEqual([inner]);
        const angles =
          sides.length === 1 ? [middle] : [middle + 14, middle - 14];
        expect(angles.flatMap((angle) => at(angle, false))).toEqual(sides);
      }
    }
  });

  test("the front of the middle layer is below the top and above the bottom, whether it is square or not", () => {
    for (const moves of SCRAMBLES) {
      const { bars, level } = read(drawScramble("sq1", moves));
      const { flipped } = moves ? apply(moves) : SOLVED;
      expect(bars[0]!.every(({ y }) => y > level)).toBe(true);
      expect(bars[1]!.every(({ y }) => y < level)).toBe(true);
      for (const bar of bars) {
        expect(bar.map(({ fill }) => fill)).toEqual(
          (flipped ? ["F", "B"] : ["F", "F"]).map((side) => FILLS[side]!),
        );
        const [left, right] = bar.map(({ corners }) => {
          const xs = corners.map(([x]) => x);
          return Math.max(...xs) - Math.min(...xs);
        });
        // The part left of the cut is the narrow one. The turned half shows its own narrow part.
        const cut = Math.tan(Math.PI / 12);
        expect(right! / left!).toBeCloseTo(
          flipped ? 1 : (1 + cut) / (1 - cut),
          1,
        );
      }
    }
  });

  test("nothing overlaps or leaves the image, also where a corner sticks out at the front", () => {
    for (const moves of [
      ...SCRAMBLES.slice(0, 15),
      "(-2,0)",
      "(2,2)",
      "/ (1,-1)",
    ]) {
      const svg = drawScramble("sq1", moves);
      expect(overlaps(svg)).toBe(0);
      const [left, top, width, height] = /viewBox="([^"]*)"/
        .exec(svg)![1]!
        .split(" ")
        .map(Number) as [number, number, number, number];
      for (const [x, y] of shapesOf(svg).flatMap(({ corners }) => corners)) {
        expect(x > left && x < left + width).toBe(true);
        expect(y > top && y < top + height).toBe(true);
      }
    }
  });

  test("white space around and inside of a turn is optional", () => {
    const svg = drawScramble("sq1", "(1,0) / (-1,0) /");
    const label = /aria-label="[^"]*"/;
    for (const moves of ["(1,0)/(-1,0)/", " ( 1 , 0 )/ (-1, 0)\n/ "])
      expect(drawScramble("sq1", moves).replace(label, "")).toBe(
        svg.replace(label, ""),
      );
  });

  test("a / that a corner blocks throws an error that says which one", () => {
    expect(() => drawScramble("sq1", "/ / (2,0) / (1,0)")).toThrow(
      /Move 4.*blocked/,
    );
    expect(() => drawScramble("sq1", "(2,0) /")).toThrow(/blocked/i);
  });

  test("anything else throws an error naming it", () => {
    for (const move of ["(7,0)", "(0,-6)", "(1)", "1,0", "R", "(1,0", "\\"])
      expect(() => drawScramble("sq1", `(1,0) / ${move}`)).toThrow(`"${move}"`);
    expect(() => drawScramble("sq1", "(7,0)")).toThrow(/-5 to 6/);
  });
});
