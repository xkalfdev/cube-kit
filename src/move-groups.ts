/** Scrambles to a random element of the group that a few moves generate. */
import { ORIENTATIONS, SOLVED, type Orbit } from "./cube";
import {
  compose,
  groupSampler,
  wordFinder,
  type Move,
  type Perm,
} from "./groups";
import { cryptoRng } from "./random";
import type { ScrambleOptions } from "./scramblers";
import { FACE_TURNS } from "./tables";

/**
 * A whole cube, centres included, as one permutation of points: the 3 orientations of each of the 8 corners,
 * the 2 of each of the 12 edges, then the centres U R F D L B.
 */
const CORNERS = [0, 24] as const;
const EDGES = [24, 48] as const;
const CENTRES = [48, 54] as const;
/** Tracked together by the search: apart, they say much less about how far <M, U> is from solved. */
const EDGES_AND_CENTRES = [24, 54] as const;

/** The points of one kind of piece: `start + piece * orientations + orientation`. */
const orbitPoints = (
  { perm, ori }: Orbit,
  start: number,
  orientations: number,
): Perm =>
  perm.flatMap((piece, i) =>
    Array.from(
      { length: orientations },
      (_, o) => start + piece * orientations + ((o + ori[i]!) % orientations),
    ),
  );

const pointsOf = (corners: Orbit, edges: Orbit, centres: Perm): Perm => [
  ...orbitPoints(corners, CORNERS[0], ORIENTATIONS.corners),
  ...orbitPoints(edges, EDGES[0], ORIENTATIONS.edges),
  ...centres.map((centre) => CENTRES[0] + centre),
];

const SOLVED_CENTRES = [0, 1, 2, 3, 4, 5];

/** One clockwise quarter turn of each layer the groups use. */
function quarterTurns() {
  const [U, R, F, D, L, B] = FACE_TURNS.map(({ corners, edges }) =>
    pointsOf(corners, edges, SOLVED_CENTRES),
  );
  // The slice between L and R, turning like L: up goes to front, front to down.
  const M = pointsOf(
    SOLVED.corners,
    {
      perm: [0, 3, 2, 7, 4, 1, 6, 5, 8, 9, 10, 11],
      ori: [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0],
    },
    [5, 1, 0, 2, 4, 3],
  );
  return { U: U!, R: R!, F: F!, D: D!, L: L!, B: B!, M };
}

type Generator = "U" | "R" | "F" | "D" | "L" | "B" | "M";

/** The moves of a group. A half turn generates only itself; a quarter turn, all three turns. */
function movesOf(generators: readonly (Generator | `${Generator}2`)[]): Move[] {
  const turns = quarterTurns();
  return generators.flatMap((name, generator) => {
    const layer = name.charAt(0) as Generator;
    const quarter = turns[layer];
    const half = compose(quarter, quarter);
    const double = { name: `${layer}2`, generator, perm: half };
    if (name !== layer) return [double];
    return [
      { name: layer, generator, perm: quarter },
      double,
      { name: `${layer}'`, generator, perm: compose(half, quarter) },
    ];
  });
}

/** A scrambler whose tables are built on its first call. */
function lazyScrambler(
  build: () => (rng: () => number) => string[] | undefined,
) {
  let draw: ReturnType<typeof build> | undefined;
  return ({ rng = cryptoRng }: ScrambleOptions = {}): string => {
    draw ??= build();
    while (true) {
      const moves = draw(rng);
      if (moves) return moves.join(" ");
    }
  };
}

/** For groups small enough to solve using only their own moves. The scramble is as short as possible. */
const smallGroup = (generators: Parameters<typeof movesOf>[0]) =>
  lazyScrambler(() => {
    const moves = movesOf(generators);
    const sample = groupSampler(moves.map(({ perm }) => perm));
    const find = wordFinder(moves, [CORNERS, EDGES_AND_CENTRES]);
    return (rng) => {
      const word = find(sample(rng));
      return word.length >= 2 ? word : undefined;
    };
  });

/** `2gen`: a random element of <U, R>, using only those moves. */
export const scramble2gen = smallGroup(["U", "R"]);

/** `2genl`: a random element of <U, L>, using only those moves. */
export const scramble2genl = smallGroup(["U", "L"]);

/** `half`: a random element of the half-turn group, using only half turns. */
export const scrambleHalf = smallGroup(["U2", "R2", "F2", "D2", "L2", "B2"]);

/** `roux`: a random element of <M, U>, using only those moves. The centres may end up offset by M. */
export const scrambleRoux = smallGroup(["M", "U"]);
