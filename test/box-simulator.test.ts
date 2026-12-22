import { describe, expect, test } from "bun:test";
import { box } from "./box-simulator";

const SIZES = [1, 2, 3, 4, 5, 6, 7, 11];

/** How many times `moves` must be repeated until `done`. */
function order(
  { apply, solved, colours }: ReturnType<typeof box>,
  moves: string,
) {
  let state = apply(moves);
  let count = 1;
  for (; colours(state) !== colours(solved); count++)
    state = apply(moves, state);
  return count;
}

describe.each(SIZES)("a cube with %i layers", (layers) => {
  const cube = box(layers);
  const { apply, solved, isSolved, places } = cube;

  test("has as many stickers as it should, all in different places", () => {
    expect(places).toHaveLength(6 * layers ** 2);
    expect(new Set(places.map((place) => JSON.stringify(place))).size).toBe(
      places.length,
    );
  });

  test("every turn is a quarter turn, with a half turn and an inverse", () => {
    const wide = Array.from({ length: Math.max(layers - 2, 0) }, (_, i) =>
      [..."URFDLB"].map((face) => `${i === 0 ? "" : i + 2}${face}w`),
    );
    for (const move of [..."URFDLBxyz", ...wide.flat()]) {
      expect(apply(`${move} ${move}`)).toEqual(apply(`${move}2`));
      expect(apply(`${move} ${move}'`)).toEqual(solved);
      expect(apply(`${move}2 ${move}2`)).toEqual(solved);
      expect(apply(`${move}2`)).not.toEqual(solved);
    }
  });

  test("a wide move is a turn of the other layers and a rotation", () => {
    for (let n = 2; n < layers; n++) {
      const rest = layers - n;
      const other = rest === 1 ? "" : String(rest);
      const w = rest === 1 ? "" : "w";
      for (const [face, opposite, rotation] of [
        ["R", "L", "x"],
        ["U", "D", "y"],
        ["F", "B", "z"],
        ["L", "R", "x'"],
        ["D", "U", "y'"],
        ["B", "F", "z'"],
      ])
        expect(apply(`${n}${face}w`)).toEqual(
          apply(`${other}${opposite}${w} ${rotation}`),
        );
    }
  });

  test("a rotation carries one face's turn to another, and leaves the cube solved", () => {
    expect(apply("x U x'")).toEqual(apply("F"));
    expect(apply("y F y'")).toEqual(apply("R"));
    expect(apply("z U z'")).toEqual(apply("L"));
    expect(isSolved(apply("x y2 z'"))).toBe(true);
    expect(isSolved(apply("R"))).toBe(layers === 1);
  });
});

test.each([
  [2, "R U R' U'", 6],
  [2, "R U", 15],
  [3, "R U", 105],
  [3, "R U'", 63],
  [3, "R U R' U' R' F R2 U' R' U' R U R' F'", 2], // T perm
  [3, "R U R' U R U2 R'", 6], // Sune
  // The outer layers of any cube move the corners alike.
  [7, "R U", 105],
])("on %i layers, %s has order %i", (layers, moves, expected) => {
  expect(order(box(layers), moves)).toBe(expected);
});

test("the 4x4x4 parity algorithm swaps the front and back edges of the top, and nothing else", () => {
  const { apply, colours, places } = box(4);
  const after = colours(apply("Rw2 R2 U2 Rw2 R2 Uw2 Rw2 R2 Uw2 U2"));
  const changed = places.flatMap(({ face, position }, i) =>
    after[i] === face ? [] : [`${face} ${position} ${after[i]}`],
  );
  // The other sticker of all four pieces has the colour of the top.
  expect(changed.sort()).toEqual([
    "B -1,3,-3 F",
    "B 1,3,-3 F",
    "F -1,3,3 B",
    "F 1,3,3 B",
  ]);
});

test("turns go clockwise", () => {
  const { apply, colours, places } = box(5);
  /** The colours of a face's stickers after `moves`, by how far they are from the turning face. */
  const layersOf = (moves: string, face: string, axis: 0 | 1 | 2) => {
    const after = colours(apply(moves));
    return [4, 2, 0, -2, -4].map((layer) =>
      [
        ...new Set(
          places.flatMap((p, i) =>
            p.face === face && p.position[axis] === layer ? [after[i]] : [],
          ),
        ),
      ].join(),
    );
  };
  // R carries the front colour up, U the right colour to the front, and F the top colour right.
  expect(layersOf("R", "U", 0)).toEqual(["F", "U", "U", "U", "U"]);
  expect(layersOf("Rw", "U", 0)).toEqual(["F", "F", "U", "U", "U"]);
  expect(layersOf("3Rw", "U", 0)).toEqual(["F", "F", "F", "U", "U"]);
  expect(layersOf("Uw'", "F", 1)).toEqual(["L", "L", "F", "F", "F"]);
  expect(layersOf("Fw", "R", 2)).toEqual(["U", "U", "R", "R", "R"]);
  expect(layersOf("Lw", "F", 0)).toEqual(["F", "F", "F", "U", "U"]);
});

test("a box turns only in ways that keep its shape", () => {
  const { apply, isSolved, places, solved } = box(3, 5, 3);
  expect(places).toHaveLength(2 * 9 + 4 * 15);
  expect(apply("U Uw' 3Uw2 D R2 F2 y x2")).not.toEqual(solved);
  expect(isSolved(apply("x2 y z2"))).toBe(true);
  for (const move of ["R", "Fw'", "x"])
    expect(() => apply(move)).toThrow("shape");
});

test("rejects what isn't a move", () => {
  const { apply } = box(5);
  for (const move of [
    "Q",
    "R3",
    "2R",
    "3R",
    "xw",
    "2x",
    "r",
    "M",
    "0Rw",
    "R2'",
  ])
    expect(() => apply(`R ${move}`)).toThrow(`"${move}"`);
  for (const move of ["1Rw", "5Rw"]) expect(() => apply(move)).toThrow("wide");
  expect(() => box(2).apply("Rw")).toThrow("wide");
});
