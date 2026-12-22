import { describe, expect, test } from "bun:test";
import {
  drawScramble,
  scramble,
  scramblers,
  type DrawnType,
} from "../../src/index";
import * as cube3 from "../333/simulator";
import { box, type Place } from "../box-simulator";
import { inFreshProcess, seeded, times } from "../helpers";
import {
  gridOf,
  mismatches,
  overlaps,
  seenFrom3d,
  shapesOf,
  steps,
  type Spot,
} from "./svg";

/** The colours of official WCA scramble images, by the face that has them when solved. */
const LETTERS = {
  "#ffffff": "U",
  "#ff0000": "R",
  "#00ff00": "F",
  "#ffff00": "D",
  "#ff8000": "L",
  "#0000ff": "B",
};

const FILLS = Object.fromEntries(
  Object.entries(LETTERS).map(([fill, letter]) => [letter, fill]),
);

const netOf = (type: DrawnType, moves: string) =>
  gridOf(drawScramble(type, moves), LETTERS);

/** Lays out a cube as a net. `colourOf` says what is in each place. */
function layOut(
  layers: number,
  places: readonly Place[],
  colourOf: (place: Place, index: number) => string,
): string[] {
  const grid = times(3 * layers, () => Array<string>(4 * layers).fill("."));
  places.forEach((place, i) => {
    // From 0 at L, D and B to layers - 1 at R, U and F.
    const [x, y, z] = place.position.map((p) => (p + layers - 1) / 2) as [
      number,
      number,
      number,
    ];
    const last = layers - 1;
    const [column, row] = {
      U: [layers + x, z],
      L: [z, layers + last - y],
      F: [layers + x, layers + last - y],
      R: [2 * layers + last - z, layers + last - y],
      B: [3 * layers + last - x, layers + last - y],
      D: [layers + x, 2 * layers + last - z],
    }[place.face]!;
    grid[row!]![column!] = colourOf(place, i);
  });
  return grid.map((row) => row.join(""));
}

/** The colour that a simulator has in each place. Only the one for the 3x3x3 knows `M`. */
function coloursOf(layers: number, moves: string): string[] {
  const { places, apply, colours } = box(layers);
  if (!/M/.test(moves)) return [...colours(apply(moves))];
  const cube = cube3.apply(moves);
  return places.map(({ face, position: [x, y, z] }) =>
    cube3.colourAt(cube, [x / 2, y / 2, z / 2], face),
  );
}

function expected(layers: number, moves: string): string[] {
  const seen = coloursOf(layers, moves);
  return layOut(layers, box(layers).places, (_, i) => seen[i]!);
}

function expected3d(layers: number, moves: string): Spot[] {
  const seen = coloursOf(layers, moves);
  return seenFrom3d(
    box(layers).places.map(({ position, normal }, i) => ({
      at: position.map((p, axis) => p + normal[axis]!),
      facing: normal,
      fill: FILLS[seen[i]!]!,
    })),
  );
}

const SIZES = [
  ["222", 2],
  ["333", 3],
  ["444", 4],
  ["555", 5],
  ["666", 6],
  ["777", 7],
] as const;

/** Every move a cube allows: of one layer, of more but not all, and of the whole cube. */
function movesOf(layers: number): string[] {
  const wide = Array.from({ length: layers - 2 }, (_, i) => i + 2);
  const blocks = [..."URFDLB"].flatMap((face) => [
    face,
    ...wide.map((count) => `${count === 2 ? "" : count}${face}w`),
  ]);
  return [...blocks, ..."xyz", ...(layers === 3 ? ["M"] : [])].flatMap(
    (block) => [block, `${block}2`, `${block}'`],
  );
}

describe("net of a cube", () => {
  test("an empty scramble gives the solved cube, with white on top and green in front", () => {
    expect(netOf("333", "")).toEqual([
      "...UUU......",
      "...UUU......",
      "...UUU......",
      "LLLFFFRRRBBB",
      "LLLFFFRRRBBB",
      "LLLFFFRRRBBB",
      "...DDD......",
      "...DDD......",
      "...DDD......",
    ]);
  });

  test("R U moves the stickers as on a real cube", () => {
    expect(netOf("333", "R U")).toEqual([
      "...UUU......",
      "...UUU......",
      "...FFF......",
      "FFDRRRUBBLLL",
      "LLLFFDRRRUBB",
      "LLLFFDRRRUBB",
      "...DDB......",
      "...DDB......",
      "...DDB......",
    ]);
  });

  test.each(SIZES)("%s: every move goes to the right place", (type, layers) => {
    // After a few others, so that no two layers look the same.
    const before = "R U F D' L B2 U'";
    for (const move of movesOf(layers))
      expect(netOf(type, `${before} ${move}`)).toEqual(
        expected(layers, `${before} ${move}`),
      );
  });
});

describe("3D view of a cube", () => {
  test("shows U, F and R, and nothing of the back", () => {
    const fills = shapesOf(drawScramble("333", "", { view: "3d" })).map(
      ({ fill }) => LETTERS[fill as keyof typeof LETTERS],
    );
    expect(fills.sort().join("")).toBe("FFFFFFFFFRRRRRRRRRUUUUUUUUU");
  });

  test.each(SIZES)(
    "%s: every visible sticker has the right place and colour, and none overlap",
    (type, layers) => {
      const before = "R U F' D' L B2 U'";
      for (const move of ["", ...movesOf(layers)]) {
        const svg = drawScramble(type, `${before} ${move}`, { view: "3d" });
        expect(
          mismatches(svg, expected3d(layers, `${before} ${move}`)),
        ).toEqual([]);
      }
      expect(overlaps(drawScramble(type, before, { view: "3d" }))).toBe(0);
    },
  );

  test("takes the same colours as the net", () => {
    const svg = drawScramble("333", "", {
      view: "3d",
      colours: { U: "yellow" },
    });
    expect(shapesOf(svg).filter(({ fill }) => fill === "yellow")).toHaveLength(
      9,
    );
  });

  test("a puzzle without one throws an error that says what it has", () => {
    // @ts-expect-error also rejected at compile time
    const sq1 = () => drawScramble("sq1", "", { view: "3d" });
    expect(sq1).toThrow(/"3d".*Square-1.*net/);
    // @ts-expect-error also rejected at compile time
    const clock = () => drawScramble("clock", "", { view: "3d" });
    expect(clock).toThrow(/"3d".*Clock.*net/);
  });
});

const LAYERS: Readonly<Record<string, number>> = {
  ...{ "222": 2, "444": 4, "555": 5, "666": 6, "777": 7 },
  ...{ "444bf": 4, "555bf": 5 },
};
const OTHER_PUZZLES = ["clock", "minx", "pyram", "skewb", "sq1"];
/** Those that have no images. */
const NOT_DRAWN = [
  ...["888", "999", "101010", "111111", "233", "334", "335", "336", "337"],
  ...["133", "223"],
  ...["gear"],
  ...["fto", "diamond"],
  ...["kilominx"],
  ...["mpyram"],
  ...["ivy", "dino", "redi"],
  ...["8puzzle", "15puzzle"],
] as const;
const CUBES = Object.keys(scramblers).filter(
  (type) => ![...OTHER_PUZZLES, ...NOT_DRAWN].includes(type),
) as DrawnType[];

describe("drawScramble() with the scrambles of each type", () => {
  const required: Partial<Record<DrawnType, object>> = {
    "333custom": { pieces: { orient: ["UF", "UB"] } },
    easyc: { length: 4 },
    easyxc: { length: 6 },
  };

  test.each(CUBES)("%s", (type) => {
    const layers = LAYERS[type] ?? 3;
    const rng = seeded(38);
    for (const moves of times(5, () =>
      scramble(type, { rng, ...required[type] } as never),
    ))
      expect(netOf(type, moves)).toEqual(expected(layers, moves));
  });
});

describe("drawScramble()", () => {
  test("any white space separates moves", () => {
    expect(drawScramble("333", "\n R  U2\tF'\r\n")).toBe(
      drawScramble("333", "R U2 F'"),
    );
  });

  test("the type only decides which puzzle to draw", () => {
    expect(drawScramble("pll", "R U F")).toBe(drawScramble("333", "R U F"));
  });

  test.each([
    ["222", ["Rw", "M", "3Rw"]],
    ["333", ["r", "3Rw", "1Rw", "2R", "R3", "R2'", "Mw", "xw", "S", "R,", "<"]],
    ["444", ["M", "4Rw", "0Rw", "R++"]],
  ] as const)(
    "%s: a move it doesn't have throws an error naming it",
    (type, moves) => {
      for (const move of moves)
        expect(() => drawScramble(type, `R U ${move} F`)).toThrow(`"${move}"`);
    },
  );

  test("an unknown move throws an error that says which are allowed", () => {
    expect(() => drawScramble("222", "Rw")).toThrow(/R, U2 or F'.*x, y and z/);
    expect(() => drawScramble("222", "Rw")).not.toThrow(/wide|M/);
    expect(() => drawScramble("333", "r")).toThrow(/Rw.*M/);
    expect(() => drawScramble("777", "r")).toThrow(/Rw to 6Rw/);
  });

  test("a scramble that isn't text throws", () => {
    expect(() => drawScramble("333", undefined as never)).toThrow(/string/);
  });

  test("an unknown type throws an error naming it and the known types", () => {
    // @ts-expect-error also rejected at compile time
    expect(() => drawScramble("3x3", "R")).toThrow(/"3x3".*333/);
    expect(() => drawScramble("toString" as never, "R")).toThrow(/"toString"/);
  });

  test.each(NOT_DRAWN)("%s has no image", (type) => {
    // @ts-expect-error also rejected at compile time
    expect(() => drawScramble(type, "")).toThrow(
      `No image for scramble type "${type}"`,
    );
  });

  test("unknown options and views throw an error that says what is allowed", () => {
    expect(() =>
      // @ts-expect-error also rejected at compile time
      drawScramble("333", "R", { size: 3 }),
    ).toThrow(/"size".*view, colours/);
    expect(() =>
      // @ts-expect-error also rejected at compile time
      drawScramble("333", "R", { view: "top" }),
    ).toThrow(/"top".*net, 3d/);
    expect(() => drawScramble("333", "R", null as never)).toThrow(/object/);
    expect(drawScramble("333", "R", { view: "net" })).toBe(
      drawScramble("333", "R"),
    );
  });
});

describe("colours", () => {
  test("replace those of the faces they name", () => {
    const colours = { U: "yellow", D: "rgb(1 2 3 / 50%)", F: undefined };
    const svg = drawScramble("333", "R2", { colours });
    expect(
      gridOf(svg, {
        ...LETTERS,
        ...{ yellow: "u", "rgb(1 2 3 / 50%)": "d" },
      }).slice(0, 4),
    ).toEqual(["...uud......", "...uud......", "...uud......", "LLLFFBRRRFBB"]);
  });

  test("an unknown name throws an error that says which are allowed", () => {
    expect(() =>
      // @ts-expect-error also rejected at compile time
      drawScramble("333", "R", { colours: { X: "red" } }),
    ).toThrow(/"X".*U, R, F, D, L, B/);
    expect(() => drawScramble("333", "R", { colours: "red" as never })).toThrow(
      /colours must be an object/i,
    );
  });

  test("a colour that isn't text throws", () => {
    for (const colour of [5, null, "", " "])
      expect(() =>
        drawScramble("333", "R", { colours: { U: colour as never } }),
      ).toThrow(/colour of U/i);
  });

  test("can't add markup", () => {
    const colours = { U: `"/><script>alert('&')</script>` };
    const svg = drawScramble("333", "", { colours });
    expect(svg).not.toContain("<script");
    expect(svg).toContain(
      `fill="&quot;/&gt;&lt;script&gt;alert('&amp;')&lt;/script&gt;"`,
    );
  });
});

describe("the SVG", () => {
  test("is a single element that CSS can size", () => {
    const svg = drawScramble("444", "R U");
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[-\d. ]+"[^>]*>.*<\/svg>$/,
    );
    expect(/^<svg[^>]*>/.exec(svg)![0]).not.toMatch(/ (width|height|style)=/);
  });

  test.each(SIZES)(
    "%s: stickers are squares side by side, with a small gap between faces",
    (type, layers) => {
      const shapes = shapesOf(drawScramble(type, "R U2 F' x"));
      for (const { corners } of shapes) {
        expect(corners).toHaveLength(4);
        const sides = corners.map(([x, y], i) => {
          const [nextX, nextY] = corners[(i + 1) % 4]!;
          return [nextX - x, nextY - y] as const;
        });
        sides.forEach(([x, y], i) => {
          const [nextX, nextY] = sides[(i + 1) % 4]!;
          expect(Math.hypot(x, y)).toBeCloseTo(1, 2);
          expect(x * nextX + y * nextY).toBeCloseTo(0, 2);
        });
      }
      for (const [axis, faces] of [
        ["x", 4],
        ["y", 3],
      ] as const) {
        const middles = steps(shapes.map((shape) => shape[axis]));
        expect(middles).toHaveLength(faces * layers);
        const gaps = middles.slice(1).map((at, i) => at - middles[i]! - 1);
        const between = gaps.filter((_, i) => (i + 1) % layers === 0);
        const within = gaps.filter((_, i) => (i + 1) % layers !== 0);
        for (const gap of within) expect(gap).toBeCloseTo(0, 2);
        for (const gap of between) {
          expect(gap).toBeCloseTo(between[0]!, 2);
          expect(gap > 0 && gap < layers / 4).toBe(true);
        }
      }
    },
  );

  test.each(SIZES)(
    "%s: the viewBox just fits the stickers and their outlines",
    (type) => {
      const svg = drawScramble(type, "R U");
      const outline = Number(/stroke-width="([^"]*)"/.exec(svg)![1]);
      expect(outline > 0 && outline < 0.2).toBe(true);
      const [x, y, width, height] = /viewBox="([^"]*)"/
        .exec(svg)![1]!
        .split(" ")
        .map(Number) as [number, number, number, number];
      const corners = shapesOf(svg).flatMap((shape) => shape.corners);
      const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
      expect(Math.min(...xs) - x).toBeCloseTo(outline / 2, 2);
      expect(Math.min(...ys) - y).toBeCloseTo(outline / 2, 2);
      expect(x + width - Math.max(...xs)).toBeCloseTo(outline / 2, 2);
      expect(y + height - Math.max(...ys)).toBeCloseTo(outline / 2, 2);
    },
  );

  test("has a label for screen readers", () => {
    expect(drawScramble("pll", " R  U' ")).toContain(
      `role="img" aria-label="3x3x3 cube after R U'"`,
    );
    expect(drawScramble("222", "")).toContain(
      `role="img" aria-label="Solved 2x2x2 cube"`,
    );
    for (const [type, name] of [
      ["pyram", "Pyraminx"],
      ["skewb", "Skewb"],
      ["minx", "Megaminx"],
      ["sq1", "Square-1"],
      ["clock", "Clock"],
    ] as const)
      expect(drawScramble(type, "")).toContain(`aria-label="Solved ${name}"`);
  });

  test("is the same every time", () => {
    const draw = () => drawScramble("777", "R 3Uw F' x");
    expect(draw()).toBe(draw());
  });
});

test("drawing builds no solver tables", () => {
  const bytes = inFreshProcess(`
    for (const type of ${JSON.stringify([...CUBES, ...OTHER_PUZZLES])}) cubeKit.drawScramble(type, "");
    for (const type of ["222", "333", "444", "pll", "roux"]) cubeKit.drawScramble(type, "R U F");
    cubeKit.drawScramble("sq1", "(1,0) /");
    cubeKit.drawScramble("clock", "UR3+");
    return bytes();
  `);
  expect(bytes).toBe(0);
});
