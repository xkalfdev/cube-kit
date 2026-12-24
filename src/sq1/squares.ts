/**
 * The tables for phase 2 of the solver, in which both layers are square.
 *
 * The corners and the edges are then two permutations of 8, the top four clockwise and then the bottom four. They
 * are numbered with both layers turned to start with a corner (type 0). A move is a turn and then `/`, seen from
 * there and back to there: it turns both layers to the same type, does `/`, and undoes the change of type. If the
 * types differed, `/` would make the layers something other than square.
 */
import { compose, rank, type Perm } from "../groups";
import { imported, unpack } from "../tables/packed";

const PERMS = 40320; // 8!
/** Quarter turns of both layers: `4 * top + bottom`. */
export const QUARTERS = 16;
/** `16 * type + quarter turns`. */
export const MOVES = 32;
/** The groups that pieces are in when the tables don't tell them all apart. */
const GROUPS = [0, 0, 1, 1, 2, 2, 2, 2];
/** The ways to place the groups: 8! / (2! 2! 4!). */
const PATTERNS = 420;
const UNKNOWN = 255;

export interface Squares {
  /** `turned[perm * QUARTERS + quarters]`, for corners as well as edges. */
  readonly turned: Uint16Array;
  /** `next[perm * MOVES + move]` for the edges. The corners move as if the type were 0. */
  readonly next: Uint16Array;
  /** What `bound` looks up. */
  readonly pruning: Uint8Array;
  /**
   * A number of `/` that is certainly needed, if their parity is `parity`. The larger of two bounds, each from one
   * kind of piece and how the other kind is placed, with some pieces not told apart.
   */
  bound(corners: number, edges: number, parity: number): number;
}

/** All permutations of 0 to 7, each at its rank. */
function permutations(): Perm[] {
  const places = [0, 1, 2, 3, 4, 5, 6, 7];
  let perms: Perm[] = [[]];
  for (const _ of places)
    perms = perms.flatMap((perm) =>
      places.filter((i) => !perm.includes(i)).map((i) => [...perm, i]),
    );
  return perms;
}

export function buildSquares(): Squares {
  const perms = permutations();
  const tableOf = (move: Perm) =>
    Uint16Array.from(perms, (perm) => rank(compose(perm, move)));
  const top = tableOf([3, 0, 1, 2, 4, 5, 6, 7]);
  const bottom = tableOf([0, 1, 2, 3, 7, 4, 5, 6]);
  const swap = tableOf([0, 1, 4, 5, 2, 3, 6, 7]);

  const turned = new Uint16Array(PERMS * QUARTERS);
  const next = new Uint16Array(PERMS * MOVES);
  for (let perm = 0; perm < PERMS; perm++) {
    let after = perm;
    for (let q = 0; q < QUARTERS; q++) {
      turned[perm * QUARTERS + q] = after;
      after = bottom[after]!;
      // Four turns of the bottom do nothing, so then it is the top's turn.
      if (q % 4 === 3) after = top[after]!;
    }
  }
  // To change a layer from type 0 to 1, its last edge moves to the front. For the edges, that is a quarter turn.
  const BOTH = 5;
  const BOTH_BACK = 15;
  for (let perm = 0; perm < PERMS; perm++)
    for (let q = 0; q < QUARTERS; q++) {
      const after = turned[perm * QUARTERS + q]!;
      next[perm * MOVES + q] = swap[after]!;
      const changed = swap[turned[after * QUARTERS + BOTH]!]!;
      next[perm * MOVES + QUARTERS + q] =
        turned[changed * QUARTERS + BOTH_BACK]!;
    }

  // Turns are free, so permutations that differ by quarter turns are one class: `class * QUARTERS + the quarter
  // turns that lead to the first of the class`.
  const classOf = new Uint16Array(PERMS);
  const firsts: number[] = [];
  const seen = new Uint8Array(PERMS);
  for (let perm = 0; perm < PERMS; perm++) {
    if (seen[perm]) continue;
    const index = firsts.push(perm) - 1;
    for (let q = 0; q < QUARTERS; q++) {
      const member = turned[perm * QUARTERS + q]!;
      seen[member] = 1;
      const back = ((16 - (q & 12)) & 12) + ((4 - (q & 3)) & 3);
      classOf[member] = index * QUARTERS + back;
    }
  }

  const patternOf = new Uint16Array(PERMS);
  const members: number[] = [];
  const patternIndex = new Map<string, number>();
  perms.forEach((perm, i) => {
    const key = perm.map((piece) => GROUPS[piece]).join("");
    let pattern = patternIndex.get(key);
    if (pattern === undefined) {
      pattern = members.push(i) - 1;
      patternIndex.set(key, pattern);
    }
    patternOf[i] = pattern;
  });
  const patternTurned = new Uint16Array(PATTERNS * QUARTERS);
  members.forEach((perm, pattern) => {
    for (let q = 0; q < QUARTERS; q++)
      patternTurned[pattern * QUARTERS + q] =
        patternOf[turned[perm * QUARTERS + q]!]!;
  });

  /** Where the first kind of piece, the pattern of the other kind and the parity are in `pruning`. */
  const indexOf = (perm: number, pattern: number, parity: number): number => {
    const found = classOf[perm]!;
    const there = patternTurned[pattern * QUARTERS + (found % QUARTERS)]!;
    return ((found >> 4) * PATTERNS + there) * 2 + parity;
  };
  const buildPruning = (): Uint8Array => {
    const pruning = new Uint8Array(firsts.length * PATTERNS * 2).fill(UNKNOWN);
    const solved = indexOf(0, patternOf[0]!, 0);
    pruning[solved] = 0;

    // The same as `indexOf`, but looked up once for each class, pattern and move. A move leads to a class, and turns the
    // first of that class by some quarter turns, which the pattern then has to follow.
    const classes = firsts.length;
    const classAfter = new Uint32Array(classes * MOVES);
    const turnsAfter = new Uint8Array(classes * MOVES);
    firsts.forEach((corners, index) => {
      for (let move = 0; move < MOVES; move++) {
        const found = classOf[next[corners * MOVES + (move % QUARTERS)]!]!;
        classAfter[index * MOVES + move] = (found >> 4) * PATTERNS * 2;
        turnsAfter[index * MOVES + move] = found % QUARTERS;
      }
    });
    const patternAfter = new Uint16Array(PATTERNS * MOVES * QUARTERS);
    members.forEach((edges, pattern) => {
      for (let move = 0; move < MOVES; move++) {
        const after = patternOf[next[edges * MOVES + move]!]!;
        for (let q = 0; q < QUARTERS; q++)
          patternAfter[(pattern * MOVES + move) * QUARTERS + q] =
            patternTurned[after * QUARTERS + q]!;
      }
    });
    // Moves can be undone by moves, so distances from solved are also distances to it. For the same reason, once over
    // half of the table is filled, each pass can look from the entries that are left for one that is a move closer.
    let total = 1;
    for (let d = 1, filled = 1; filled > 0; d++, total += filled) {
      filled = 0;
      const backward = total * 2 > pruning.length;
      const from = backward ? UNKNOWN : d - 1;
      const to = backward ? d - 1 : UNKNOWN;
      // Every move changes the parity, so only half of the entries can have this distance.
      const parity = (backward ? d : d - 1) % 2;
      for (let index = 0; index < classes; index++) {
        const row = index * MOVES;
        for (let pattern = 0; pattern < PATTERNS; pattern++) {
          const node = (index * PATTERNS + pattern) * 2 + parity;
          if (pruning[node] !== from) continue;
          for (let move = 0; move < MOVES; move++) {
            const after =
              patternAfter[
                (pattern * MOVES + move) * QUARTERS + turnsAfter[row + move]!
              ]!;
            const reached = classAfter[row + move]! + after * 2 + (parity ^ 1);
            if (pruning[reached] !== to) continue;
            filled++;
            if (backward) {
              pruning[node] = d;
              break;
            }
            pruning[reached] = d;
          }
        }
      }
    }
    return pruning;
  };
  const pruning = imported.sq1 ? unpack(imported.sq1.squares) : buildPruning();

  // Going round a square layer, corners and edges look alike, so the table also holds with their roles swapped. The
  // corner that follows an edge is then the one that belongs to it, and it has that edge's number.
  const following = [1, 2, 3, 0, 5, 6, 7, 4];
  const cornersAsEdges = Uint16Array.from(perms, (perm) =>
    rank(following.map((place) => following.indexOf(perm[place]!))),
  );

  return {
    turned,
    next,
    pruning,
    bound: (corners, edges, parity) =>
      Math.max(
        pruning[indexOf(corners, patternOf[edges]!, parity)]!,
        pruning[indexOf(edges, patternOf[cornersAsEdges[corners]!]!, parity)]!,
      ),
  };
}
