/**
 * A two-phase solver: phase 1 makes both layers square, and phase 2 solves the puzzle while keeping them so. Both
 * count only `/`, as there is always exactly one turn between two of them.
 */
import { rank } from "../groups";
import {
  piecesOf,
  slash,
  turn,
  type Slots,
  type State,
  type Turn,
} from "./puzzle";
import { buildShapes, squareType } from "./shapes";
import { buildSquares, MOVES, QUARTERS } from "./squares";
import { easyStates } from "./too-easy";

/** What a turn, `/`, a turn, `/` and so on up to a last turn do. The first and last can be `[0, 0]`. */
export type Solution = readonly Turn[];

function buildTables() {
  const shapes = buildShapes();
  return { ...shapes, ...buildSquares(), isEasy: easyStates(shapes) };
}
let tables: ReturnType<typeof buildTables> | undefined;
const getTables = () => (tables ??= buildTables());

const isZero = ([x, y]: Turn): boolean => x === 0 && y === 0;

/** Turns `a` and then `b`, each from 0 to 11. */
const add = (a: Turn, b: Turn): Turn => [
  (a[0] + b[0] + 12) % 12,
  (a[1] + b[1] + 12) % 12,
];

/**
 * Few states can be solved with less than this in phase 2, and looking for them takes most of the time: allowing 4
 * makes scrambles only 0.3 `/` shorter on average, but takes several times as long.
 */
const MIN_PHASE2 = 5;

/** A solution with exactly `total` `/`, at least `MIN_PHASE2` of them in phase 2. */
function findSolution(
  { slots, flipped }: State,
  total: number,
): Solution | undefined {
  // Each `/` flips the middle layer.
  if (total % 2 !== flipped) return undefined;
  const { nodeOf, moves, distance, turned, next, bound } = getTables();
  const path: Turn[] = [];

  /** `toCorners` turns both layers to type 0, and `last` is the move whose turn would be none at all. */
  function phase2(
    corners: number,
    edges: number,
    left: number,
    toCorners: Turn,
    last: number,
  ): Solution | undefined {
    if (left === 0) {
      for (let q = 0; q < QUARTERS; q++) {
        if (turned[corners * QUARTERS + q] || turned[edges * QUARTERS + q])
          continue;
        // The bottom of the solved puzzle starts with an edge.
        const by: Turn = [3 * (q >> 2), 3 * (q % 4) + 1];
        return [...path, add(toCorners, by)];
      }
      return undefined;
    }
    for (let move = 0; move < MOVES; move++) {
      if (move === last) continue;
      const nextCorners = next[corners * MOVES + (move % QUARTERS)]!;
      const nextEdges = next[edges * MOVES + move]!;
      if (bound(nextCorners, nextEdges, (left - 1) % 2) >= left) continue;
      const type = move >> 4;
      const quarters = move % QUARTERS;
      const by: Turn = [3 * (quarters >> 2) + type, 3 * (quarters % 4) + type];
      path.push(add(toCorners, by));
      const solution = phase2(
        nextCorners,
        nextEdges,
        left - 1,
        [-type, -type],
        type * QUARTERS,
      );
      if (solution) return solution;
      path.pop();
    }
    return undefined;
  }

  function startPhase2(from: Slots, left: number): Solution | undefined {
    const top = squareType(from, 0)!;
    const bottom = squareType(from, 12)!;
    const toCorners: Turn = [-top, -bottom];
    const pieces = piecesOf(turn(from, add(toCorners, [0, 0])));
    const corners = rank(pieces.filter((piece) => piece < 8));
    const edges = rank(
      pieces.filter((piece) => piece >= 8).map((piece) => piece - 8),
    );
    if (bound(corners, edges, left % 2) > left) return undefined;
    const last = path.length > 0 && top === bottom ? top * QUARTERS : -1;
    return phase2(corners, edges, left, toCorners, last);
  }

  function phase1(
    from: Slots,
    node: number,
    left: number,
  ): Solution | undefined {
    if (left === 0) return startPhase2(from, total - path.length);
    // Phase 1 could have ended here if its last `/` starts from a square, so a shorter one covers this.
    if (left === 1 && distance[node] === 0) return undefined;
    for (const { turn: by, next: shape, odd } of moves[node >> 1]!) {
      if (path.length > 0 && isZero(by)) continue;
      const reached = shape * 2 + ((node & 1) ^ odd);
      if (distance[reached]! >= left) continue;
      path.push(by);
      const solution = phase1(slash(turn(from, by)), reached, left - 1);
      if (solution) return solution;
      path.pop();
    }
    return undefined;
  }

  const start = nodeOf(slots);
  for (let length = distance[start]!; length <= total - MIN_PHASE2; length++) {
    const solution = phase1(slots, start, length);
    if (solution) return solution;
  }
  return undefined;
}

/** Whether at most 10 moves can solve the state, counted as in Regulation 12c. */
export const isTooEasy = (state: State): boolean => getTables().isEasy(state);

/** A short solution, but not always a shortest one. */
export function solve(state: State): Solution {
  for (let total = MIN_PHASE2; ; total++) {
    const solution = findSolution(state, total);
    if (solution) return solution;
  }
}
