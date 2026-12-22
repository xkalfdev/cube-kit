import { describe, expect, test } from "bun:test";
import { apply, colourAt, fingerprint, pieces, SOLVED } from "./simulator";

const solved = fingerprint(SOLVED);
const run = (moves: string) => fingerprint(apply(moves));

/** How many times `moves` must be repeated to get back to a solved cube. */
function order(moves: string): number {
  let cube = apply(moves);
  let count = 1;
  while (fingerprint(cube) !== solved) {
    cube = apply(moves, cube);
    count++;
  }
  return count;
}

describe("simulator agrees with well-known cube facts", () => {
  test.each([
    ["R U R' U'", 6],
    ["R U", 105],
    ["R U'", 63],
    ["R2 U2", 6],
    ["R U R' U' R' F R2 U' R' U' R U R' F'", 2], // T perm
    ["R U R' U R U2 R'", 6], // Sune
    ["U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2", 2], // superflip
  ])("%s has order %i", (moves, expected) => {
    expect(order(moves)).toBe(expected);
  });

  test.each(["U", "R", "F", "D", "L", "B", "Rw", "M", "E", "x", "y", "z"])(
    "%s is a quarter turn",
    (move) => {
      expect(order(move)).toBe(4);
      expect(run(`${move} ${move}`)).toBe(run(`${move}2`));
      expect(run(`${move} ${move}'`)).toBe(solved);
    },
  );

  test("turns go clockwise", () => {
    // R carries the front colour up, U carries the right colour to the front, F carries the top colour right.
    expect(colourAt(apply("R"), [1, 1, 0], "U")).toBe("F");
    expect(colourAt(apply("U"), [0, 1, 1], "F")).toBe("R");
    expect(colourAt(apply("F"), [1, 0, 1], "R")).toBe("U");
    // M follows L: the front centre gets the top colour.
    expect(colourAt(apply("M"), [0, 0, 1], "F")).toBe("U");
  });

  test.each([
    ["Rw", "L x"],
    ["Lw", "R x'"],
    ["Fw", "B z"],
    ["Uw", "D y"],
    ["M", "R L' x'"],
    ["E", "z M z'"],
    ["x U x'", "F"],
    ["y F y'", "R"],
    ["z U z'", "L"],
  ])("%s equals %s", (a, b) => {
    expect(run(a)).toBe(run(b));
  });

  test("superflip flips every edge and nothing else", () => {
    const cube = apply("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
    expect(pieces(cube, "corner")).toEqual(pieces(SOLVED, "corner"));
    expect(pieces(cube, "edge")).toEqual(
      pieces(SOLVED, "edge").map((edge) => ({ ...edge, orientation: 1 })),
    );
  });

  test("only F and B quarter turns flip edges, and Sune twists three corners the same way", () => {
    const flips = (moves: string) =>
      pieces(apply(moves), "edge").filter((edge) => edge.orientation).length;
    expect(["U", "R", "D", "L", "F2", "B2"].map(flips)).toEqual([
      0, 0, 0, 0, 0, 0,
    ]);
    expect(["F", "B"].map(flips)).toEqual([4, 4]);

    const twists = pieces(apply("R U R' U R U2 R'"), "corner").map(
      (corner) => corner.orientation,
    );
    expect(twists.filter(Boolean)).toHaveLength(3);
    expect(new Set(twists.filter(Boolean)).size).toBe(1);
  });

  test("rejects unknown moves", () => {
    expect(() => apply("R Q")).toThrow('"Q"');
    expect(() => apply("R3")).toThrow('"R3"');
  });
});
