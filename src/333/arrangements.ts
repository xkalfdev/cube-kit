/** Enumerates how the pieces of the last layer can be arranged, for the case sets that are too big to list. */
import { parity, SOLVED, type Cube } from "./cube";

/** Every order of `items`, starting with the given one and then in lexicographic order. */
const permutations = (items: readonly number[]): number[][] =>
  items.length === 0
    ? [[]]
    : items.flatMap((first) =>
        permutations(items.filter((item) => item !== first)).map((rest) => [
          first,
          ...rest,
        ]),
      );

const EDGE_ORDERS = permutations([0, 1, 2, 3]);

/**
 * The 72 cubes with every piece oriented, three U corners in any order and the U edges in any order that makes
 * the cube legal. `place` puts the three corners, numbered 1 to 3, among the other five.
 */
export const arrangements = (
  place: (three: readonly number[]) => readonly number[],
): Cube[] =>
  permutations([1, 2, 3]).flatMap((three) => {
    const corners = { perm: place(three), ori: SOLVED.corners.ori };
    return EDGE_ORDERS.filter(
      (edges) => parity(edges) === parity(corners.perm),
    ).map((edges) => ({
      corners,
      edges: {
        perm: [...edges, ...SOLVED.edges.perm.slice(4)],
        ori: SOLVED.edges.ori,
      },
    }));
  });

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** The numbers 1 to 40, as in case names. */
export type UpTo40 = `${Exclude<Digit, 0>}` | `${1 | 2 | 3}${Digit}` | "40";

/** The numbers 1 to 72, as in case names. */
export type UpTo72 =
  `${Exclude<Digit, 0>}` | `${1 | 2 | 3 | 4 | 5 | 6}${Digit}` | `7${0 | 1 | 2}`;
