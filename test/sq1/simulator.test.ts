/** Checks the simulator itself against what is known about the puzzle. */
import { expect, test } from "bun:test";
import { apply, keyOf, PIECES, SOLVED, turnsFrom } from "./simulator";

const moved = (moves: string): string[] => {
  const { places } = apply(moves);
  return PIECES.filter((_, i) => {
    const [now, before] = [places[i]!, SOLVED.places[i]!];
    return now.top !== before.top || now.start !== before.start;
  });
};

test("turns are clockwise as seen when facing the layer", () => {
  const { places } = apply("(3,0)");
  // UF goes to the left and UR to the front.
  expect(places[PIECES.indexOf("UF")]).toEqual(
    SOLVED.places[PIECES.indexOf("UL")]!,
  );
  const below = apply("(0,3)").places;
  // From below, clockwise takes DF to the right.
  expect(below[PIECES.indexOf("DF")]).toEqual(
    SOLVED.places[PIECES.indexOf("DR")]!,
  );
});

test("/ trades the right halves and is its own inverse", () => {
  expect(moved("/").sort()).toEqual([
    "DBR",
    "DF",
    "DFR",
    "DR",
    "UBR",
    "UF",
    "UFR",
    "UR",
  ]);
  expect(apply("/").flipped).toBe(true);
  expect(apply("/ /")).toEqual(SOLVED);
});

test("/ is only possible if no corner is in the way", () => {
  expect(() => apply("(1,0) /")).not.toThrow();
  expect(() => apply("(0,-1) /")).not.toThrow();
  expect(() => apply("(-1,0) /")).toThrow();
  expect(() => apply("(0,1) /")).toThrow();
  // Of the 12 angles of each layer, 4 have corners in the way.
  expect(turnsFrom(SOLVED).length).toBe(8 * 8 - 1);
});

test("known sequences do what they are known for", () => {
  // Flips the middle layer and nothing else.
  expect(moved("/ (6,0) / (6,0) / (6,0)")).toEqual([]);
  expect(apply("/ (6,0) / (6,0) / (6,0)").flipped).toBe(true);
  // M2 swaps two edges of the top with two of the bottom.
  const m2 = "(1,0) / (-1,-1) / (0,1)";
  expect(moved(m2).length).toBe(4);
  expect(moved(m2).every((name) => name.length === 2)).toBe(true);
  expect(keyOf(apply(`${m2} ${m2}`))).toBe(keyOf(SOLVED));
});
