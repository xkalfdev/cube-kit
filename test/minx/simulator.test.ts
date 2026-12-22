import { describe, expect, test } from "bun:test";
import {
  adjacent,
  apply,
  colourAt,
  FACES,
  isSolved,
  PIECES,
  SOLVED,
} from "./simulator";

/** How many times `moves` must be repeated to get back to a solved puzzle, held as before. */
function order(moves: string): number {
  let minx = apply(moves);
  let count = 1;
  while (!Bun.deepEquals(minx, SOLVED)) {
    minx = apply(moves, minx);
    count++;
  }
  return count;
}

describe("simulator agrees with well-known Megaminx facts", () => {
  test("it has 12 faces, 30 edges and 20 corners", () => {
    expect(FACES).toHaveLength(12);
    for (const face of FACES)
      expect(FACES.filter((other) => adjacent(face, other))).toHaveLength(5);
    const sizes = PIECES.map((piece) => piece.length);
    expect(sizes.filter((size) => size === 2)).toHaveLength(30);
    expect(sizes.filter((size) => size === 3)).toHaveLength(20);
    expect(SOLVED).toHaveLength(12 * 11);
  });

  test("each move is a fifth or two fifths of a turn", () => {
    for (const move of [...FACES, "R++", "D++"]) expect(order(move)).toBe(5);
    for (const face of FACES) {
      expect(apply(`${face} ${face}`)).toEqual(apply(`${face}2`));
      expect(apply(`${face} ${face}'`)).toEqual(SOLVED);
      expect(apply(`${face}2 ${face}2'`)).toEqual(SOLVED);
      // A face turn moves the 5 edges and 5 corners of its layer: 5 x 2 + 5 x 3 stickers.
      const moved = apply(face).filter((colour, i) => colour !== SOLVED[i]);
      expect(moved).toHaveLength(15);
    }
    for (const big of ["R", "D"])
      expect(apply(`${big}++ ${big}--`)).toEqual(SOLVED);
  });

  test("turns of two faces commute unless the faces touch, and then their commutator has order 6", () => {
    for (const a of FACES)
      for (const b of FACES)
        if (a !== b)
          expect(order(`${a} ${b} ${a}' ${b}'`)).toBe(adjacent(a, b) ? 6 : 1);
  });

  test("turns go clockwise", () => {
    // As on a cube, U takes the front to the left, R the front to the top and F the top to the right.
    expect(colourAt(apply("U"), "L", "U")).toBe("F");
    expect(colourAt(apply("R"), "U", "R")).toBe("F");
    expect(colourAt(apply("F"), "R", "F")).toBe("U");
  });

  test("big moves hold a layer still and turn the rest by two fifths", () => {
    // Clockwise from the right, the front goes over the top; clockwise from below, it goes to the right.
    expect(colourAt(apply("R++"), "BL")).toBe("F");
    expect(colourAt(apply("D++"), "BR")).toBe("F");
    // Once the layer that was held still follows, the whole puzzle has turned.
    for (const moves of ["R++ L2'", "R-- L2", "D++ U2'", "D-- U2"])
      expect(isSolved(apply(moves))).toBe(true);
    for (const moves of ["R++", "D++", "R++ L2", "D++ U2"])
      expect(isSolved(apply(moves))).toBe(false);
  });

  test("no big move moves the three pieces at the top left", () => {
    const minx = apply("R++ D-- R-- D-- R++ D++ R++ D--");
    const still = PIECES.filter((piece) =>
      piece.every((face) => {
        const others = piece.filter((other) => other !== face);
        return colourAt(minx, face, ...others) === face;
      }),
    );
    expect(still.map((piece) => piece.join(" ")).sort()).toEqual([
      "U BL L",
      "U F L",
      "U L",
    ]);
  });
});
