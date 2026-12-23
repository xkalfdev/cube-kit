import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { count, expectUniform, inFreshProcess, seeded, times } from "./helpers";
import { manyScrambles } from "./many-scrambles";
import { CORNERS, dot, NAMES, type Vector } from "./pyram-simulator";
import { testOptionsAndTables } from "./small-puzzles";
import { applyWith, movesOf, type Puzzle } from "./turns";

/**
 * A simulator that shares nothing with the package. The middle of each sticker is given by its weights on the corners
 * of its face, in twelfths.
 */
const PLACES = [
  { kind: "tip", weights: [[10, 1, 1]] },
  { kind: "below", weights: [[8, 2, 2]] },
  {
    kind: "wing",
    weights: [
      [7, 4, 1],
      [7, 1, 4],
    ],
  },
  { kind: "edge", weights: [[2, 5, 5]] },
]
  .flatMap(({ kind, weights }) =>
    weights.flatMap((weight, side) =>
      NAMES.flatMap((away) =>
        [0, 1, 2].map((turn) => ({ kind, side, away, turn, weight })),
      ),
    ),
  )
  .concat(
    NAMES.map((away) => ({
      ...{ kind: "middle", side: 0, away, turn: 0, weight: [4, 4, 4] },
    })),
  )
  .map(({ kind, side, away, turn, weight }) => {
    const face = NAMES.filter((name) => name !== away);
    return {
      kind,
      side,
      facing: CORNERS[away]!,
      piece: [0, 1, 2].map((axis) =>
        face.reduce(
          (sum, name, i) =>
            sum + weight[(i - turn + 3) % 3]! * CORNERS[name]![axis]!,
          0,
        ),
      ) as unknown as Vector,
    };
  });
/** How near a sticker is to a corner, in twelfths. */
const nearness = (piece: Vector, corner: Vector) =>
  (dot(piece, corner) + 12) / 4;
const movesOfLayer = (suffix: string, from: number) =>
  movesOf(
    PLACES,
    Object.fromEntries(
      NAMES.map((name) => [
        suffix === "tip" ? name.toLowerCase() : name + suffix,
        CORNERS[name]!,
      ]),
    ),
    (piece, corner) => nearness(piece, corner) > from,
  );
const MOVES = new Map([
  ...movesOfLayer("tip", 9),
  ...movesOfLayer("", 6),
  ...movesOfLayer("w", 3),
]);
const apply = applyWith(MOVES);
const placesOf = (kind: string) =>
  PLACES.flatMap((place, i) => (place.kind === kind ? [i] : []));

/** For each corner, a sticker of its tip and the three of the piece below. */
const TIPS = NAMES.map((name) => {
  const nearest = (kind: string, from: number) =>
    placesOf(kind).filter(
      (i) => nearness(PLACES[i]!.piece, CORNERS[name]!) >= from,
    );
  return { tip: nearest("tip", 10)[0]!, below: nearest("below", 8) };
});

describe("scramble('mpyram')", () => {
  let scrambles: string[];
  let puzzles: Puzzle[];
  beforeAll(async () => {
    scrambles = await manyScrambles("mpyram", 4002, 32);
    puzzles = scrambles.map(apply);
  }, 180_000);

  test("the simulator turns one, two or three layers", () => {
    const turned = (move: string) =>
      apply(move).filter((from, to) => from !== to).length;
    expect(turned("u")).toBe(3);
    expect(turned("U")).toBe(12);
    // All but the face at the bottom and the rows next to it. The middle of a face moves to another face.
    expect(turned("Uw")).toBe(27);
    // U takes the front to the left, as on a Pyraminx.
    const tip = (away: string) =>
      placesOf("tip").find(
        (i) =>
          PLACES[i]!.facing === CORNERS[away] &&
          nearness(PLACES[i]!.piece, CORNERS.U!) === 10,
      )!;
    expect(apply("U")[tip("R")]).toBe(tip("B"));
  });

  test("is at most 32 moves with the tips last, and none that undoes another", () => {
    for (const moves of scrambles) {
      expect(moves).toMatch(
        /^[ULRB]w?'?( [ULRB]w?'?)*( u'?)?( l'?)?( r'?)?( b'?)?$/,
      );
      const names = moves.replaceAll("'", "").split(" ");
      expect(names.length).toBeLessThanOrEqual(32);
      expect(names.some((name, i) => name === names[i - 1])).toBe(false);
    }
  });

  test("draws again for a solved puzzle", () => {
    expect(() => scramble("mpyram", { rng: () => 0 })).toThrow(/unusable/);
  });

  test("finishes if the state has the first phase solved already", () => {
    // About 1 in 10,000 states do. These are the first draws that lead to one.
    const draws = times(100, seeded(2477));
    const moves = inFreshProcess(`
      const draws = ${JSON.stringify(draws)};
      return cubeKit.scramble("mpyram", { rng: () => draws.shift() });
    `) as string;
    expect(moves).toMatch(/^[ULRB]w?'?( [ULRB]w?'?)*( [ulrb]'?)*$/);
  }, 120_000);

  test("states are evenly spread", () => {
    // Every way to turn the four pieces below the tips, and the tips against them.
    expectUniform(
      count(puzzles.map((p) => TIPS.map(({ below }) => p[below[0]!]).join())),
      81,
    );
    const facingAt = (puzzle: Puzzle, place: number) =>
      PLACES[puzzle[place]!]!.facing;
    expectUniform(
      count(
        puzzles.map((p) =>
          TIPS.map(({ tip, below }) =>
            below.findIndex((i) => facingAt(p, i) === facingAt(p, tip)),
          ).join(),
        ),
      ),
      81,
    );
    // Each edge in each place, either way up.
    for (const edge of placesOf("edge"))
      expectUniform(count(puzzles.map((p) => p.indexOf(edge))), 12);
    // Each wing in each place. Which of its stickers shows there depends on the place.
    const wings = placesOf("wing").filter((i) => PLACES[i]!.side === 0);
    for (const wing of wings)
      expectUniform(count(puzzles.map((p) => p.indexOf(wing))), 12);
    expectUniform(
      count(
        puzzles.map((p) => `${p.indexOf(wings[0]!)},${p.indexOf(wings[1]!)}`),
      ),
      132,
    );
    // The middles of the faces only make cycles of three.
    expectUniform(
      count(
        puzzles.map((p) =>
          placesOf("middle")
            .map((i) => p[i])
            .join(),
        ),
      ),
      12,
    );
  });

  testOptionsAndTables("mpyram");
});
