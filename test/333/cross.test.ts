import { describe, expect, test } from "bun:test";
import { scramble } from "../../src/index";
import { inFreshProcess, seeded } from "../helpers";
import { FACE_TURNS, hasRedundantTurn } from "./helpers";
import { apply, SOLVED, type Cube } from "./simulator";

/*
 * A brute-force oracle built on the sticker simulator. A sticker's place is its index in SOLVED, and one
 * sticker per piece says both where that piece is and how it is turned.
 */
const keyOf = ({ position, normal }: Cube[number]) => `${position}/${normal}`;
const PLACE = new Map(SOLVED.map((sticker, i) => [keyOf(sticker), i]));
const placesIn = (cube: Cube): number[] =>
  cube.map((sticker) => PLACE.get(keyOf(sticker))!);
/** For each of the 18 face turns, the place that each place's sticker goes to. */
const TURNS = [..."URFDLB"].flatMap((face) =>
  ["", "2", "'"].map((suffix) => placesIn(apply(face + suffix))),
);

/** The place of one sticker of the piece at these coordinates, on a solved cube. */
const stickerOf = (position: string) =>
  SOLVED.findIndex((sticker) => sticker.piece === position);
const CROSS = ["0,-1,1", "1,-1,0", "0,-1,-1", "-1,-1,0"].map(stickerOf);
const XCROSSES = ["1,-1,1", "-1,-1,1", "-1,-1,-1", "1,-1,-1"].map((corner) => [
  ...CROSS,
  stickerOf(corner),
  stickerOf(corner.replace("-1,", "0,").replace(/^0,-1/, "-1,0")),
]);

const pack = (places: readonly number[]) =>
  places.reduce((key, place) => key * 54 + place, 0);

/** The distance from solved of every arrangement of the tracked stickers at most `depth` turns away. */
function explore(tracked: readonly number[], depth: number) {
  const distances = new Map([[pack(tracked), 0]]);
  let frontier = [tracked];
  for (let distance = 1; distance <= depth; distance++) {
    frontier = frontier.flatMap((places) =>
      TURNS.flatMap((turn) => {
        const next = places.map((place) => turn[place]!);
        const key = pack(next);
        if (distances.has(key)) return [];
        distances.set(key, distance);
        return [next];
      }),
    );
  }
  return distances;
}

/** How many arrangements are at each distance, up to `limit`. */
function countByDistance(distances: Map<number, number>, limit: number) {
  const counts = new Array<number>(limit + 1).fill(0);
  for (const distance of distances.values())
    if (distance <= limit) counts[distance]!++;
  return counts;
}

const crossDistances = explore(CROSS, 8);
const NEAR = 4;
const nearXcross = XCROSSES.map((tracked) => explore(tracked, NEAR));

/** Whether at most `turns` more turns bring the cross and a pair to an arrangement in `reached`. */
const canReach = (
  reached: Map<number, number>,
  places: readonly number[],
  turns: number,
): boolean =>
  reached.has(pack(places)) ||
  (turns > 0 &&
    // Hopeless if the cross alone is too far away.
    crossDistances.get(pack(places.slice(0, CROSS.length)))! <= NEAR + turns &&
    TURNS.some((turn) =>
      canReach(
        reached,
        places.map((place) => turn[place]!),
        turns - 1,
      ),
    ));

const select = (cube: Cube, tracked: readonly number[]) => {
  const places = placesIn(cube);
  return tracked.map((sticker) => places[sticker]!);
};
const crossDistance = (cube: Cube) =>
  crossDistances.get(pack(select(cube, CROSS)))!;
/** The slots whose cross and pair can be solved together in at most `limit` turns. */
const easySlots = (cube: readonly number[], limit: number): number[] =>
  XCROSSES.flatMap((tracked, slot) => {
    const places = tracked.map((sticker) => cube[sticker]!);
    const distance = nearXcross[slot]!.get(pack(places));
    const easy =
      distance === undefined
        ? limit > NEAR && canReach(nearXcross[slot]!, places, limit - NEAR)
        : distance <= limit;
    return easy ? [slot] : [];
  });

/** Checks observed counts against the expected shares, allowing five standard deviations. */
function expectShares(counts: readonly number[], weights: readonly number[]) {
  const samples = counts.reduce((a, b) => a + b, 0);
  const total = weights.reduce((a, b) => a + b, 0);
  counts.forEach((count, i) => {
    const p = weights[i]! / total;
    const tolerance = 5 * Math.sqrt(samples * p * (1 - p)) + 1;
    expect(Math.abs(count - samples * p)).toBeLessThanOrEqual(tolerance);
  });
}

const tallyOf = <T>(values: readonly T[], keys: readonly T[]) =>
  keys.map((key) => values.filter((value) => value === key).length);

/** Where the piece from this position ends up on each cube. */
const placesOf = (cubes: readonly Cube[], position: string) =>
  cubes.map((cube) => select(cube, [stickerOf(position)])[0]!);

function draw(
  type: "easyc" | "easyxc",
  length: number,
  samples: number,
  seed: number,
): Cube[] {
  const rng = seeded(seed);
  return Array.from({ length: samples }, () => {
    const moves = scramble(type, { length, rng });
    expect(moves).toMatch(FACE_TURNS);
    expect(hasRedundantTurn(moves)).toBe(false);
    expect(moves.split(" ").length).toBeWithin(2, 22);
    return apply(moves);
  });
}

test("the brute force finds the published number of crosses at each distance", () => {
  expect(countByDistance(crossDistances, 8)).toEqual([
    1, 15, 158, 1394, 9809, 46381, 97254, 34966, 102,
  ]);
});

describe("scramble('easyc')", () => {
  test.each([0, 1, 2, 3, 4, 5, 6, 7, 8])(
    "with length %i, every cross within the limit is equally likely and no other appears",
    (length) => {
      const distances = draw("easyc", length, 70, length).map(crossDistance);
      expect(Math.max(...distances)).toBeLessThanOrEqual(length);
      const counts = countByDistance(crossDistances, length);
      expectShares(tallyOf(distances, [...counts.keys()]), counts);
    },
  );

  test("gives each of the 16 crosses within one move equally often, with everything else random", () => {
    const cubes = draw("easyc", 1, 480, 20);
    // Solved, or after any turn but one of U, which is the first face.
    const near = [CROSS, ...TURNS.slice(3).map((t) => CROSS.map((s) => t[s]!))];
    expectShares(
      tallyOf(
        cubes.map((cube) => pack(select(cube, CROSS))),
        near.map(pack),
      ),
      near.map(() => 1),
    );

    // A corner can be anywhere; an edge can be wherever the cross edges aren't.
    const placesFor = (position: string) => {
      const kind = position.split("0").length;
      return SOLVED.flatMap(({ piece }, i) =>
        piece.split("0").length === kind ? [i] : [],
      );
    };
    const corners = placesFor("1,1,1");
    expectShares(
      tallyOf(placesOf(cubes, "1,1,1"), corners),
      corners.map(() => 1),
    );
    const edges = placesFor("0,1,1");
    const freeCrosses = (place: number) =>
      near.filter((cross) =>
        cross.every((taken) => SOLVED[taken]!.piece !== SOLVED[place]!.piece),
      ).length;
    expectShares(
      tallyOf(placesOf(cubes, "0,1,1"), edges),
      edges.map(freeCrosses),
    );
  });
});

describe("scramble('easyxc')", () => {
  test.each([0, 1, 2, 3, 4])(
    "with length %i, brute force solves the cross and a pair within the limit, and all such states are equally likely",
    (length) => {
      const found = draw("easyxc", length, 90, 30 + length).map((cube) => {
        const slots = easySlots(placesIn(cube), length);
        if (slots.length === 0)
          throw new Error(`No XCross within ${length} moves`);
        // Two easy slots are too rare here to matter; the next test covers them.
        const slot = slots[0]!;
        const key = pack(select(cube, XCROSSES[slot]!));
        return { slot, distance: nearXcross[slot]!.get(key)! };
      });
      expectShares(
        tallyOf(
          found.map(({ slot }) => slot),
          [0, 1, 2, 3],
        ),
        [1, 1, 1, 1],
      );
      const counts = countByDistance(nearXcross[0]!, length);
      expectShares(
        tallyOf(
          found.map(({ distance }) => distance),
          [...counts.keys()],
        ),
        counts,
      );
    },
  );

  test("cubes with several easy pairs are as likely as any other, and the rest is random", () => {
    const length = 7;
    const slots = [0, 1, 2, 3];
    const cubes = draw("easyxc", length, 300, 40);
    const easy = cubes.map((cube) => easySlots(placesIn(cube), length));
    expect(easy).not.toContainEqual([]);

    // The definition itself: random cubes, keeping those that qualify.
    const rng = seeded(41);
    const reference = Array.from({ length: 1500 }, () => {
      let places = SOLVED.map((_, i) => i);
      for (let i = 0; i < 50; i++) {
        const turn = TURNS[Math.floor(rng() * TURNS.length)]!;
        places = places.map((place) => turn[place]!);
      }
      return easySlots(places, length);
    }).filter((found) => found.length > 0);
    const byCount = (found: number[][]) =>
      tallyOf(
        found.map((each) => each.length),
        [1, 2, 3, 4],
      );
    expectShares(byCount(easy), byCount(reference));
    expectShares(
      tallyOf(easy.flat(), slots),
      slots.map(() => 1),
    );
    for (const piece of ["1,1,1", "0,1,1"])
      expect(new Set(placesOf(cubes, piece)).size).toBe(24);
  });

  test("accepts the longest length, at which every cube qualifies", () => {
    draw("easyxc", 10, 20, 42);
  });
});

describe.each([
  ["easyc", 8],
  ["easyxc", 10],
] as const)("%s", (type, max) => {
  test("a length that is missing, fractional or out of range throws, stating the range", () => {
    for (const bad of [-1, max + 1, 2.5, NaN, Infinity, "3", null, undefined])
      expect(() =>
        // @ts-expect-error some of these are also rejected at compile time
        scramble(type, { length: bad }),
      ).toThrow(new RegExp(`length.* 0 to ${max}\\b`));
    // @ts-expect-error `length` is required
    expect(() => scramble(type)).toThrow(/length/);
  });

  test("other options are checked too", () => {
    expect(() =>
      // @ts-expect-error only 333custom has pieces
      scramble(type, { length: 3, pieces: {} }),
    ).toThrow(/"pieces".*length/);
    expect(() =>
      // @ts-expect-error not a neutrality
      scramble(type, { length: 3, neutrality: "x" }),
    ).toThrow(/neutrality/);
  });

  test("neutrality picks the colour of the easy cross", () => {
    // At length 0 the cross is solved, so its colour shows.
    const colours = { none: "D", y: "D", yz: "UD", full: "URFDLB" } as const;
    for (const neutrality of ["none", "y", "yz", "full"] as const) {
      const rng = seeded(50);
      const samples = 15 * colours[neutrality].length;
      const seen = Array.from({ length: samples }, () => {
        const places = placesIn(
          apply(scramble(type, { length: 0, neutrality, rng })),
        );
        return [..."URFDLB"].filter((face) =>
          SOLVED.every(
            ({ colour, position }, i) =>
              colour !== face ||
              // Edges are the pieces with exactly one coordinate 0.
              position.filter((value) => value === 0).length !== 1 ||
              places[i] === i,
          ),
        );
      });
      expect(seen).not.toContainEqual([]);
      const allowed = [...colours[neutrality]];
      expect(
        seen.every((faces) => faces.some((f) => allowed.includes(f))),
      ).toBe(true);
      for (const face of allowed)
        expect(
          seen.filter((faces) => faces.includes(face)).length,
        ).toBeGreaterThan(5);
    }
  });

  test("the same seed gives the same scramble", () => {
    const once = scramble(type, { length: 5, rng: seeded(60) });
    expect(scramble(type, { length: 5, rng: seeded(60) })).toBe(once);
    expect(scramble(type, { length: 5, rng: seeded(61) })).not.toBe(once);
  });
});

test("the cross tables are built once, by the first scramble that needs them", () => {
  // Every other type goes first. Had any of them built the cross tables, none would be left for easyc to build.
  const [first, ...later] = inFreshProcess(`
    const { scramble, scramblers } = cubeKit;
    const rng = Math.random;
    const pieces = { orient: ["UF", "UB", "UL"] };
    for (const type of Object.keys(scramblers))
      if (!type.startsWith("easy"))
        scramble(type, type === "333custom" ? { rng, pieces } : { rng });
    const added = (type, length) => {
      const before = bytes();
      scramble(type, { rng, length });
      return bytes() - before;
    };
    return [added("easyc", 3), added("easyc", 8), added("easyxc", 3)];
  `) as number[];
  expect(first).toBeGreaterThan(100_000);
  expect(later).toEqual([0, 0]);
}, 60_000);
