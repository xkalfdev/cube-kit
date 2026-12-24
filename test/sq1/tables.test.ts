import { expect, test } from "bun:test";
import { buildShapes } from "../../src/sq1/shapes";
import { buildSquares } from "../../src/sq1/squares";
import { hashes } from "../helpers";

// Any change here can change which scramble a seed gives.
test("the solver's tables keep their contents", () => {
  const { moves, distance } = buildShapes();
  const written = new TextEncoder().encode(JSON.stringify(moves));
  expect(hashes({ moves: written, distance })).toEqual({
    moves: "4073361 06e225a921df642e",
    distance: "7356 c8c9b74b95162738",
  });
  expect(hashes(buildSquares())).toEqual({
    turned: "645120 22de987d15e97454",
    next: "1290240 80448744a97cc78e",
    pruning: "2116800 4bf6d7d21ecc1ff5",
  });
});
