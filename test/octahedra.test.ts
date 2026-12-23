import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { count, expectUniform } from "./helpers";
import { manyScrambles } from "./many-scrambles";
import { at } from "./search";
import { DIRECTIONS, dot, type Vector } from "./skewb-simulator";
import { testOptionsAndTables, testSmallPuzzle } from "./small-puzzles";
import { applyWith, movesOf, type Place, type Puzzle } from "./turns";

/** The faces, by the directions they point in. */
const FACES: Record<string, Vector> = {
  ...{ U: [1, 1, 1], R: [1, -1, 1], F: [-1, -1, 1], L: [-1, 1, 1] },
  ...{ D: [-1, -1, -1], BL: [-1, 1, -1], B: [1, 1, -1], BR: [1, -1, -1] },
};
const NORMALS = Object.values(FACES);

const DIAMOND_PLACES: Place[] = [
  ...NORMALS.map((face) => ({ piece: face, facing: face })),
  ...DIRECTIONS.flatMap((corner) =>
    NORMALS.filter((face) => dot(face, corner) > 0).map((face) => ({
      piece: corner,
      facing: face,
    })),
  ),
];
testSmallPuzzle({
  type: "diamond",
  moves: movesOf(
    DIAMOND_PLACES,
    { U: FACES.U!, R: FACES.R!, F: FACES.F!, L: FACES.L! },
    // The cuts go through the middle of the puzzle.
    (piece, axis) => dot(piece, axis) > 0,
  ),
  looks: [
    at(NORMALS.map((_, i) => i)),
    at(DIAMOND_PLACES.map((_, i) => i).slice(8)),
  ],
  lengths: [10],
  // https://www.jaapsch.net/puzzles/diamond.htm
  perDistance: [1, 8, 48, 288, 1632, 8568, 36114, 74799, 16547, 220, 15],
});

describe("scramble('fto')", () => {
  /** The stickers of a face by how far they are along each axis, in ninths of the way to a corner. */
  const KINDS = {
    corner: [7, 1, 1],
    edge: [1, 4, 4],
    centre: [5, 2, 2],
  } as const;
  const PLACES = Object.entries(KINDS).flatMap(([kind, along]) =>
    NORMALS.flatMap((facing) =>
      [0, 1, 2].map((turn) => ({
        kind,
        facing,
        piece: facing.map(
          (side, axis) => side * along[(axis + turn) % 3]!,
        ) as unknown as Vector,
      })),
    ),
  );
  const MOVES = movesOf(PLACES, FACES, (piece, axis) => dot(piece, axis) > 3);
  const apply = applyWith(MOVES);
  const colourAt = (puzzle: Puzzle, place: number) =>
    NORMALS.indexOf(PLACES[puzzle[place]!]!.facing);
  const placesOf = (kind: string) =>
    PLACES.flatMap((place, i) => (place.kind === kind ? [i] : []));

  /** How to hold the puzzle to have one corner as when solved: where each place gets its sticker from. */
  const HOME = placesOf("corner").filter(
    (place) => PLACES[place]!.piece[0] === 7,
  );
  function hold(puzzle: Puzzle): Puzzle {
    const from = HOME.map((home) => puzzle.indexOf(home));
    // Both have the same angles to the stickers of that corner.
    const matches = (here: Vector, there: Vector) =>
      HOME.every(
        (home, i) =>
          dot(here, PLACES[home]!.facing) ===
          dot(there, PLACES[from[i]!]!.facing),
      );
    return PLACES.map(
      (place) =>
        puzzle[
          PLACES.findIndex(
            (other) =>
              matches(place.piece, other.piece) &&
              matches(place.facing, other.facing),
          )
        ]!,
    );
  }

  let scrambles: string[];
  let puzzles: Puzzle[];
  beforeAll(async () => {
    scrambles = await manyScrambles("fto", 240, 30);
    puzzles = scrambles.map((moves) => hold(apply(moves)));
  }, 300_000);

  test("the simulator turns 5 stickers of 3 faces, 1 of 3 others and the 9 of its own", () => {
    for (const move of MOVES.values()) {
      const turned = move.flatMap((from, to) => (from === to ? [] : [to]));
      const perFace = count(turned.map((i) => PLACES[i]!.facing));
      // The middle of a face has no sticker, so all of them move.
      expect([...perFace.values()].sort()).toEqual([1, 1, 1, 5, 5, 5, 9]);
    }
    // U takes the edge between U and R to U and L, as the viewer sees it with a corner in front.
    const edge = (...faces: string[]) =>
      placesOf("edge").findIndex((place) => {
        const { piece } = PLACES[place]!;
        const near = faces.map((face) => dot(piece, FACES[face]!));
        return near[0] === 9 && near[1] === 7;
      }) + placesOf("edge")[0]!;
    const after = apply("U");
    expect(after[edge("U", "L")]).toBe(edge("U", "R"));
  });

  test("is at most 40 moves, never of the same face twice in a row", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(/^(BL|BR|[URFLDB])'?( (BL|BR|[URFLDB])'?){1,39}$/);
      const faces = moves.replaceAll("'", "").split(" ");
      expect(faces.some((face, i) => face === faces[i - 1])).toBe(false);
    }
  });

  test("draws again for a solved puzzle", () => {
    expect(() => scramble("fto", { rng: () => 0 })).toThrow(/unusable/);
  });

  test("states are evenly spread", () => {
    // One corner is home, so the others can be in 5 places and turned in 2 ways each.
    const corners = placesOf("corner").filter((i) => !HOME.includes(i));
    const axisOf = (place: number) =>
      PLACES[place]!.piece.map((n) => Math.trunc(n / 7)).join();
    const [corner] = corners;
    expectUniform(count(puzzles.map((p) => p.indexOf(corner!))), 10);
    // One of the four stickers of each place.
    const places = corners.filter(
      (i, n) => corners.findIndex((j) => axisOf(j) === axisOf(i)) === n,
    );
    expectUniform(
      count(puzzles.flatMap((p) => places.map((i) => `${i}:${axisOf(p[i]!)}`))),
      25,
    );
    // Each of the 12 edges in each place, by the sticker that shows on one kind of face.
    const edges = placesOf("edge").filter(
      (i) => PLACES[i]!.facing.reduce((a, b) => a * b) === 1,
    );
    expectUniform(
      count(puzzles.flatMap((p) => edges.map((i) => `${i}:${p[i]}`))),
      144,
    );
    // Each of the 4 colours that can be there in each place for a centre.
    const centres = placesOf("centre");
    expectUniform(
      count(
        puzzles.flatMap((p) => centres.map((i) => `${i}:${colourAt(p, i)}`)),
      ),
      96,
    );
  });

  testOptionsAndTables("fto");
});
