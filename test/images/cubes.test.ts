import { describe, expect, test } from "bun:test";
import {
  drawScramble,
  scramble,
  scramblers,
  type DrawableType,
} from "../../src/index";
import * as cube3 from "../333/simulator";
import { box, type Place } from "../box-simulator";
import { inFreshProcess, seeded, times } from "../helpers";
import { gridOf } from "./svg";

/** The colours of official WCA scramble images, by the face that has them when solved. */
const LETTERS = {
  "#ffffff": "U",
  "#ff0000": "R",
  "#00ff00": "F",
  "#ffff00": "D",
  "#ff8000": "L",
  "#0000ff": "B",
};

const netOf = (...args: Parameters<typeof drawScramble>) =>
  gridOf(drawScramble(...args), LETTERS);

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

/** The net that a simulator expects. Only the one for the 3x3x3 knows `M`. */
function expected(layers: number, moves: string): string[] {
  const { places, apply, colours } = box(layers);
  if (/M/.test(moves)) {
    const cube = cube3.apply(moves);
    return layOut(3, places, ({ face, position: [x, y, z] }) =>
      cube3.colourAt(cube, [x / 2, y / 2, z / 2], face),
    );
  }
  const seen = colours(apply(moves));
  return layOut(layers, places, (_, i) => seen[i]!);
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

const LAYERS: Readonly<Record<string, number>> = {
  ...{ "222": 2, "444": 4, "555": 5, "666": 6, "777": 7 },
  ...{ "444bf": 4, "555bf": 5 },
};
const OTHER_PUZZLES = ["clock", "minx", "pyram", "skewb", "sq1"];
const CUBES = Object.keys(scramblers).filter(
  (type) => !OTHER_PUZZLES.includes(type),
) as DrawableType[];

describe("drawScramble() with the scrambles of each type", () => {
  const required: Partial<Record<DrawableType, object>> = {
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
    // @ts-expect-error a scramble type without a drawing yet
    expect(() => drawScramble("clock", "UR3+")).toThrow(/"clock"/);
  });

  test("unknown options and views throw an error that says what is allowed", () => {
    expect(() =>
      // @ts-expect-error also rejected at compile time
      drawScramble("333", "R", { size: 3 }),
    ).toThrow(/"size".*view, colours/);
    expect(() =>
      // @ts-expect-error also rejected at compile time
      drawScramble("333", "R", { view: "top" }),
    ).toThrow(/"top".*net/);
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

  test("shows everything, with nothing outside of its viewBox", () => {
    for (const [type] of SIZES) {
      const svg = drawScramble(type, "R U");
      const [x, y, width, height] = /viewBox="([^"]*)"/
        .exec(svg)![1]!
        .split(" ")
        .map(Number) as [number, number, number, number];
      for (const [, points = ""] of svg.matchAll(/points="([^"]*)"/g))
        for (const point of points.split(" ")) {
          const [px, py] = point.split(",").map(Number) as [number, number];
          expect(px > x && px < x + width).toBe(true);
          expect(py > y && py < y + height).toBe(true);
        }
    }
  });

  test("has a label for screen readers", () => {
    expect(drawScramble("pll", " R  U' ")).toContain(
      `role="img" aria-label="3x3x3 cube after R U'"`,
    );
    expect(drawScramble("222", "")).toContain(
      `role="img" aria-label="Solved 2x2x2 cube"`,
    );
  });

  test("is the same every time", () => {
    const draw = () => drawScramble("777", "R 3Uw F' x");
    expect(draw()).toBe(draw());
  });
});

test("drawing builds no solver tables", () => {
  const bytes = inFreshProcess(`
    for (const type of ["222", "333", "444", "pll", "roux"]) cubeKit.drawScramble(type, "R U F");
    return bytes();
  `);
  expect(bytes).toBe(0);
});
