import { describe, expect, test } from "bun:test";
import { drawScramble, scramble } from "../../src/index";
import { seeded, times } from "../helpers";
import * as minx from "../minx/simulator";
import * as pyram from "../pyram-simulator";
import * as skewb from "../skewb-simulator";
import { mismatches, overlaps, seenFrom3d, textsOf, type Spot } from "./svg";

/** Every legal move alone and after a few others, and some scrambles. */
const samples = (
  type: "pyram" | "skewb" | "minx",
  moves: readonly string[],
  before: string,
) => [
  "",
  ...moves,
  ...moves.map((move) => `${before} ${move}`),
  ...times(10, () => scramble(type, { rng: seeded(moves.length) })),
];

describe("pyram", () => {
  /** The colours by the corner opposite the face: F, D, R and L are green, yellow, blue and red. */
  const FILLS = { B: "#00ff00", U: "#ffff00", L: "#0000ff", R: "#ff0000" };
  /** Where the corners of each face are: F points up, and the others are folded out from its three sides. */
  const h = Math.sqrt(3);
  const front = { U: [0, 0], L: [-1, h], R: [1, h] };
  const NET: Record<string, Record<string, number[]>> = {
    B: front,
    R: { ...front, B: [-2, 0] },
    L: { ...front, B: [2, 0] },
    U: { ...front, B: [0, 2 * h] },
  };

  /** The corners in space: U on top, L and R in front. */
  const low = -1 / 3;
  const SPACE: Record<string, number[]> = {
    U: [0, 1, 0],
    L: [-Math.sqrt(6) / 3, low, Math.SQRT2 / 3],
    R: [Math.sqrt(6) / 3, low, Math.SQRT2 / 3],
    B: [0, low, (-2 * Math.SQRT2) / 3],
  };

  /** Each sticker with its middle, given where the corners of its face are. */
  function stickers(
    moves: string,
    cornersOf: (away: string) => Record<string, number[]>,
  ) {
    const puzzle = pyram.apply(moves);
    return pyram.PLACES.map(({ kind, away, corner }, i) => {
      const own = { tip: 7, centre: 5, edge: 1 }[kind]!;
      const corners = cornersOf(away);
      const at = corners[corner]!.map((_, axis) =>
        pyram.NAMES.filter((name) => name !== away).reduce(
          (sum, name) =>
            sum +
            ((name === corner ? own : (9 - own) / 2) / 9) *
              corners[name]![axis]!,
          0,
        ),
      );
      const colour = pyram.PLACES[puzzle[i]!]!.away;
      return { at, away, fill: FILLS[colour as keyof typeof FILLS] };
    });
  }
  const expected = (moves: string): Spot[] =>
    stickers(moves, (away) => NET[away]!).map(({ at, fill }) => ({
      ...{ x: at[0]!, y: at[1]!, fill },
    }));
  const expected3d = (moves: string) =>
    seenFrom3d(
      stickers(moves, () => SPACE).map((sticker) => ({
        ...sticker,
        facing: SPACE[sticker.away]!.map((n) => -n),
      })),
    );

  const SAMPLES = samples("pyram", [...pyram.MOVES.keys()], "U L' b R u'");

  test("every sticker has the right place and colour, also those of the tips", () => {
    for (const moves of SAMPLES)
      expect(mismatches(drawScramble("pyram", moves), expected(moves))).toEqual(
        [],
      );
  });

  test("in 3D, every sticker of F and R has the right place and colour, and none overlap", () => {
    expect(expected3d("")).toHaveLength(18);
    for (const moves of SAMPLES) {
      const svg = drawScramble("pyram", moves, { view: "3d" });
      expect(mismatches(svg, expected3d(moves))).toEqual([]);
      expect(overlaps(svg)).toBe(0);
    }
  });

  test("has 36 stickers that don't overlap", () => {
    expect(expected("")).toHaveLength(36);
    expect(overlaps(drawScramble("pyram", "U l"))).toBe(0);
  });
});

describe("skewb", () => {
  /**
   * By the direction a sticker faces: where the middle of its face is, and which ways right and down are there. The net
   * shows U, F and R in 3D, with L, B and D folded out. In `at`, x and y are in halves of a side.
   */
  const h = Math.sqrt(3) / 2;
  const [LEFT, RIGHT] = [
    { x: [h, 1 / 2], y: [0, 1] },
    { x: [h, -1 / 2], y: [0, 1] },
  ];
  const FACES: Record<
    string,
    {
      fill: string;
      at: number[];
      right: skewb.Vector;
      down: skewb.Vector;
      net: { x: number[]; y: number[] };
    }
  > = {
    "0,1,0": {
      ...{ fill: "#ffffff", at: [0, -1] },
      ...{ right: [1, 0, 0], down: [0, 0, 1] },
      net: { x: [h, 1 / 2], y: [-h, 1 / 2] },
    },
    "-1,0,0": {
      ...{ fill: "#ff8800", at: [-3 * h, -1 / 2] },
      ...{ right: [0, 0, 1], down: [0, -1, 0], net: LEFT },
    },
    "0,0,1": {
      ...{ fill: "#00ff00", at: [-h, 1 / 2] },
      ...{ right: [1, 0, 0], down: [0, -1, 0], net: LEFT },
    },
    "1,0,0": {
      ...{ fill: "#ff0000", at: [h, 1 / 2] },
      ...{ right: [0, 0, -1], down: [0, -1, 0], net: RIGHT },
    },
    "0,0,-1": {
      ...{ fill: "#0000ff", at: [3 * h, -1 / 2] },
      ...{ right: [-1, 0, 0], down: [0, -1, 0], net: RIGHT },
    },
    "0,-1,0": {
      ...{ fill: "#ffff00", at: [-h, 5 / 2] },
      ...{ right: [1, 0, 0], down: [0, 0, -1], net: LEFT },
    },
  };
  const faceOf = (facing: skewb.Vector) =>
    FACES[facing.map((n) => n + 0).join()]!;

  function expected(moves: string): Spot[] {
    const puzzle = skewb.apply(moves);
    return skewb.PLACES.map(({ piece, facing }, i) => {
      const { at, right, down, net } = faceOf(facing);
      const isCentre = piece.filter((n) => n !== 0).length === 1;
      const along = (way: skewb.Vector) =>
        isCentre ? 0 : (skewb.dot(piece, way) * 2) / 3;
      return {
        x: at[0]! + along(right) * net.x[0]! + along(down) * net.y[0]!,
        y: at[1]! + along(right) * net.x[1]! + along(down) * net.y[1]!,
        fill: faceOf(skewb.PLACES[puzzle[i]!]!.facing).fill,
      };
    });
  }

  function expected3d(moves: string): Spot[] {
    const puzzle = skewb.apply(moves);
    return seenFrom3d(
      skewb.PLACES.map(({ piece, facing }, i) => ({
        // Corner stickers have their middles two thirds of the way to the sides of the face.
        at: piece.map((p, axis) => (facing[axis] ? p : (p * 2) / 3)),
        facing,
        fill: faceOf(skewb.PLACES[puzzle[i]!]!.facing).fill,
      })),
    );
  }
  const SAMPLES = samples("skewb", skewb.MOVE_NAMES, "U L' B R");

  test("in 3D, every sticker of U, F and R has the right place and colour, and none overlap", () => {
    expect(expected3d("")).toHaveLength(15);
    for (const moves of SAMPLES) {
      const svg = drawScramble("skewb", moves, { view: "3d" });
      expect(mismatches(svg, expected3d(moves))).toEqual([]);
      expect(overlaps(svg)).toBe(0);
    }
  });

  test("every sticker has the right place and colour", () => {
    for (const moves of SAMPLES)
      expect(mismatches(drawScramble("skewb", moves), expected(moves))).toEqual(
        [],
      );
  });

  test("has 30 stickers that don't overlap", () => {
    expect(expected("")).toHaveLength(30);
    expect(overlaps(drawScramble("skewb", "U L'"))).toBe(0);
  });
});

describe("minx", () => {
  const FILLS: Record<minx.Face, string> = {
    ...{ U: "#ffffff", F: "#006600", R: "#dd0000", BR: "#0000bb" },
    ...{ BL: "#ffcc00", L: "#8811ff", D: "#999999", DR: "#ffffbb" },
    ...{ DBR: "#ff99ff", B: "#77ee00", DBL: "#ff8833", DL: "#88ddff" },
  };
  /** The two flowers: the middle face and those around it, clockwise from F at the bottom and B at the top. */
  const FLOWERS: [minx.Face, minx.Face[]][] = [
    ["U", ["F", "L", "BL", "BR", "R"]],
    ["D", ["B", "DBL", "DL", "DR", "DBR"]],
  ];
  /** Points `length` away in a direction given in fifths of a turn, clockwise from the bottom. */
  const step = (fifths: number, length: number) => ({
    x: -Math.sin((fifths * 2 * Math.PI) / 5) * length,
    y: Math.cos((fifths * 2 * Math.PI) / 5) * length,
  });

  /** Every face: the middle, and its neighbours clockwise with the direction of the first. The apothem is 1. */
  const NET = FLOWERS.flatMap(([middle, petals], flower) => {
    const [x, y] = [flower * 5.93, flower * 0.64];
    // D is upside down.
    const from = flower * 2.5;
    return [
      { face: middle, x, y, around: petals, first: from },
      ...petals.map((face, i) => {
        const [before, after] = [petals.at(i - 1)!, petals[(i + 1) % 5]!];
        const outer = (next: minx.Face) =>
          minx.FACES.find(
            (other) =>
              other !== middle &&
              !petals.includes(other) &&
              minx.adjacent(other, face) &&
              minx.adjacent(other, next),
          )!;
        const at = step(from + i, 2);
        return {
          ...{ face, x: x + at.x, y: y + at.y },
          around: [middle, before, outer(before), outer(after), after],
          // Back to the middle of the flower.
          first: from + i + 2.5,
        };
      }),
    ];
  });

  function expected(moves: string): Spot[] {
    const puzzle = moves ? minx.apply(moves) : minx.SOLVED;
    return NET.flatMap(({ face, x, y, around, first }) => {
      const spot = (fifths: number, length: number, ...others: minx.Face[]) => {
        const by = step(fifths, length);
        const fill = FILLS[minx.colourAt(puzzle, face, ...others)];
        return { x: x + by.x, y: y + by.y, fill };
      };
      return [
        spot(0, 0),
        ...around.flatMap((neighbour, i) => [
          spot(first + i, 0.78, neighbour),
          spot(first + i + 0.5, 0.93, neighbour, around[(i + 1) % 5]!),
        ]),
      ];
    });
  }
  const SAMPLES = samples(
    "minx",
    ["R++", "R--", "D++", "D--", "U", "U'"],
    "R++ D-- U R-- D-- U'",
  );

  function expected3d(moves: string): Spot[] {
    const puzzle = moves ? minx.apply(moves) : minx.SOLVED;
    // The middle of a face is this far from the middle of the puzzle if its sides are 1 from its own middle.
    const radius = (Math.sqrt(5) + 1) / 2;
    return seenFrom3d(
      minx.PIECES.flatMap((piece) =>
        piece.map((face) => {
          const facing = minx.NORMALS[face];
          const others = piece.filter((other) => other !== face);
          // Along the face towards the others, which are at an angle with a sine of 2 / sqrt(5).
          const towards = facing.map((n, axis) =>
            others.reduce(
              (sum, other) =>
                sum +
                (minx.NORMALS[other][axis]! - n / Math.sqrt(5)) *
                  (Math.sqrt(5) / 2),
              0,
            ),
          );
          const length = Math.hypot(...towards) || 1;
          const far = [0, 0.78, 0.93][others.length]!;
          return {
            at: facing.map(
              (n, axis) => n * radius + (towards[axis]! / length) * far,
            ),
            facing,
            fill: FILLS[minx.colourAt(puzzle, face, ...others)],
          };
        }),
      ),
    );
  }

  test("in 3D, every visible sticker has the right place and colour, and none overlap", () => {
    // U, F, R and the three faces to the right of and below those.
    expect(expected3d("")).toHaveLength(6 * 11);
    for (const moves of SAMPLES) {
      const svg = drawScramble("minx", moves, { view: "3d" });
      expect(mismatches(svg, expected3d(moves))).toEqual([]);
    }
    const svg = drawScramble("minx", "R++ D-- U", { view: "3d" });
    expect(overlaps(svg)).toBe(0);
    expect(textsOf(svg)).toEqual([]);
  });

  test("every sticker has the right place and colour", () => {
    for (const moves of SAMPLES)
      expect(mismatches(drawScramble("minx", moves), expected(moves))).toEqual(
        [],
      );
  });

  test("has 132 stickers that don't overlap", () => {
    expect(expected("")).toHaveLength(132);
    expect(overlaps(drawScramble("minx", "R++ D-- U"))).toBe(0);
  });

  test("a scramble in rows gives the same image", () => {
    const moves = scramble("minx", { rng: seeded(1) });
    expect(drawScramble("minx", moves.replace(/(U'?) /g, "$1\n"))).toBe(
      drawScramble("minx", moves),
    );
  });

  test("labels U in the middle of its flower, and F below it", () => {
    const [u, f, ...others] = textsOf(drawScramble("minx", "R++"));
    expect([u!.text, f!.text, others]).toEqual(["U", "F", []]);
    expect(f!.x).toBeCloseTo(u!.x, 2);
    expect(f!.y).toBeGreaterThan(u!.y);
  });
});

test.each([
  ["pyram", ["U2", "Uw", "D", "F", "u2", "x"]],
  ["skewb", ["U2", "F", "D", "r", "x"]],
  ["minx", ["R", "R+", "D+-", "U2", "U++", "F", "L++"]],
] as const)(
  "%s: a move it doesn't have throws an error naming it",
  (type, moves) => {
    for (const move of moves)
      expect(() => drawScramble(type, `${move}`)).toThrow(`"${move}"`);
  },
);
