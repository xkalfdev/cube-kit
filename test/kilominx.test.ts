import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { count, expectUniform } from "./helpers";
import { manyScrambles } from "./many-scrambles";
import {
  apply,
  colourAt,
  FACES,
  NORMALS,
  PIECES,
  type Face,
} from "./minx/simulator";
import { testOptionsAndTables } from "./small-puzzles";

/** A Kilominx is the corners of a Megaminx, so its simulator will do. */
const CORNERS = PIECES.filter((piece) => piece.length === 3);
const HOME = CORNERS[0]!;

const angle = (a: Face, b: Face) =>
  Math.round(
    10 * NORMALS[a].reduce((sum, n, axis) => sum + n * NORMALS[b][axis]!, 0),
  );

/** For each corner, its place and which of the faces there has its first colour, held so that `HOME` is solved. */
function stateOf(moves: string) {
  const minx = apply(moves);
  /** What is at each corner: the face of the place for each colour. */
  const corners = CORNERS.map(
    (place) =>
      new Map(
        place.map((face) => [
          colourAt(minx, face, ...place.filter((f) => f !== face)),
          face,
        ]),
      ),
  );
  const cornerOf = (colours: readonly Face[]) =>
    corners.find((corner) => colours.every((colour) => corner.has(colour)))!;
  const home = cornerOf(HOME);
  /** Where a face ends up when the puzzle is turned to have `HOME` as when solved. */
  const held = new Map(
    FACES.map((face) => [
      face,
      FACES.find((to) =>
        HOME.every((h) => angle(to, h) === angle(face, home.get(h)!)),
      )!,
    ]),
  );
  return CORNERS.slice(1).map((colours) => {
    const faces = colours.map((colour) =>
      held.get(cornerOf(colours).get(colour)!)!,
    );
    const place = CORNERS.findIndex((c) => faces.every((f) => c.includes(f)));
    return { place, turned: CORNERS[place]!.indexOf(faces[0]!) };
  });
}

describe("scramble('kilominx')", () => {
  let scrambles: string[];
  let states: ReturnType<typeof stateOf>[];
  beforeAll(async () => {
    scrambles = await manyScrambles("kilominx", 2004, 31);
    states = scrambles.map(stateOf);
  }, 180_000);

  test("is at most 30 moves, never of the same face twice in a row", () => {
    const names = FACES.join("|");
    const legal = new RegExp(`^(${names})2?'?( (${names})2?'?){1,29}$`);
    for (const moves of scrambles) {
      expect(moves).toMatch(legal);
      const faces = moves.replaceAll(/[2']/g, "").split(" ");
      expect(faces.some((face, i) => face === faces[i - 1])).toBe(false);
    }
  });

  test("draws again for a solved puzzle", () => {
    expect(() => scramble("kilominx", { rng: () => 0 })).toThrow(/unusable/);
  });

  test("states are evenly spread", () => {
    // One corner is home. Any other can be in the 19 places that are left, turned in 3 ways.
    for (let corner = 0; corner < 19; corner++) {
      expectUniform(count(states.map((state) => state[corner]!.place)), 19);
      expectUniform(count(states.map((state) => state[corner]!.turned)), 3);
    }
    // Two of them together.
    expectUniform(count(states.map(([a, b]) => `${a!.place < b!.place}`)), 2);
    expectUniform(count(states.map(([a, b]) => `${a!.turned}${b!.turned}`)), 9);
  });

  testOptionsAndTables("kilominx");
});
