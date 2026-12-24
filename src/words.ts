/**
 * Words: sequences of moves that give a wanted element of the group the moves generate. The search can ask for
 * a word of an exact length, which gives small puzzles scrambles of a fixed length, or for a shortest one.
 */
import { compose, invert, type Perm } from "./groups";
import { randomInt, type Rng } from "./random";

export interface Move {
  readonly name: string;
  /** Moves with the same generator are its powers. */
  readonly generator: number;
  readonly perm: Perm;
}

/** What to add to the name of a turn for each of its powers, by how many of them there are. */
const SUFFIXES: Readonly<Record<number, readonly string[]>> = {
  1: [""],
  2: ["", "'"],
  3: ["", "2", "'"],
  4: ["", "2", "2'", "'"],
  11: ["", "2", "3", "4", "5", "6", "5'", "4'", "3'", "2'", "'"],
};

/** All moves that repeat one of `turns`, given by name: `R`, `R2` and `R'` for a quarter turn `R`. */
export const powersOf = (turns: Readonly<Record<string, Perm>>): Move[] =>
  Object.entries(turns).flatMap(([name, turn], generator) => {
    const perms = [turn];
    for (;;) {
      const next = compose(perms.at(-1)!, turn);
      if (next.every((from, i) => from === i)) break;
      perms.push(next);
    }
    return perms.map((perm, i) => ({
      name: name + SUFFIXES[perms.length]![i]!,
      generator,
      perm,
    }));
  });

/**
 * For each move, whether each other one is redundant after it: because it repeats it, or as they commute and the other
 * order will do.
 */
export const redundancies = (moves: readonly Move[]): boolean[][] =>
  moves.map((last) =>
    moves.map(
      (move) =>
        move.generator === last.generator ||
        (move.generator < last.generator &&
          String(compose(move.perm, last.perm)) ===
            String(compose(last.perm, move.perm))),
    ),
  );

/** What the moves do to a few points, with every reachable arrangement of them numbered. Solved is 0. */
export interface Projection {
  index(perm: Perm): number;
  /** `next[index * moves.length + m]` is the arrangement after move `m`. */
  readonly next: Uint32Array;
  /** Moves needed to solve these points alone. */
  readonly distance: Uint8Array;
}

export function project(
  moves: readonly Move[],
  points: readonly (number | readonly number[])[],
): Projection {
  /** Where each list of points that look the same begins and ends. Their order doesn't count, so they are sorted. */
  const alike: [from: number, to: number][] = [];
  const all: number[] = [];
  for (const point of points)
    if (typeof point === "number") all.push(point);
    else alike.push([all.length, all.push(...point)]);
  const sorted = (places: number[]) => {
    for (const [from, to] of alike)
      places
        .slice(from, to)
        .sort((a, b) => a - b)
        .forEach((place, i) => (places[from + i] = place));
    return places;
  };
  const keyOf = (places: readonly number[]) => String.fromCharCode(...places);
  /** Where each move takes what is at a place. */
  const actions = moves.map(({ perm }) => invert(perm));
  /** Where the points are, in every arrangement. */
  const arrangements = [sorted(all)];
  const indexOf = new Map([[keyOf(all), 0]]);
  const next: number[] = [];
  const distance = [0];
  const moved = [...all];
  // Breadth first, so an arrangement is first met at its distance.
  for (let i = 0; i < arrangements.length; i++) {
    const arrangement = arrangements[i]!;
    for (const action of actions) {
      for (let p = 0; p < moved.length; p++)
        moved[p] = action[arrangement[p]!]!;
      const key = keyOf(sorted(moved));
      let index = indexOf.get(key);
      if (index === undefined) {
        index = arrangements.push([...moved]) - 1;
        indexOf.set(key, index);
        distance.push(distance[i]! + 1);
      }
      next.push(index);
    }
  }
  return {
    index: (perm) => {
      const places = invert(perm);
      return indexOf.get(keyOf(sorted(all.map((point) => places[point]!))))!;
    },
    next: Uint32Array.from(next),
    distance: Uint8Array.from(distance),
  };
}

export interface WordSearch {
  /**
   * A word of exactly `length` moves that gives `target`, or nothing if there is none. No generator comes twice
   * in a row, not even with only moves that commute with it in between, so the length is real.
   *
   * If every move changes a parity, a target has words of odd lengths only or of even lengths only. A puzzle
   * like that asks for one length and, if there is no such word, for the next.
   *
   * With `rng`, the search tries the moves in a random order. Without it, it prefers the first ones, and as a
   * long word can start with almost any move, nearly every scramble would start the same.
   */
  ofLength(target: Perm, length: number, rng?: Rng): string[] | undefined;
  /** Whether fewer than `length` moves give `target`. */
  isCloserThan(target: Perm, length: number): boolean;
}

/**
 * Prepares a search for words in `moves`. Targets must be in the group that the moves generate.
 *
 * Each of `views` is a set of points to follow. Their arrangements are enumerated, so there should be at most
 * some 100,000 of them, and the largest distance over the views guides the search. Together, the views must
 * see enough to tell a solved puzzle: one point of a piece says where the whole piece is.
 */
export function wordSearch(
  moves: readonly Move[],
  views: readonly (readonly number[])[],
): WordSearch {
  const projections = views.map((points) => project(moves, points));
  const redundant = redundancies(moves);

  function ofLength(
    target: Perm,
    length: number,
    rng?: Rng,
  ): string[] | undefined {
    // Moves that produce the target also take its inverse back to solved.
    const inverse = invert(target);
    const path: number[] = [];

    /** Extends the path by exactly `left` moves that end solved. */
    function search(indexes: readonly number[], left: number): boolean {
      if (left === 0) return true;
      const skip = redundant[path.at(-1) ?? -1];
      const first = rng ? randomInt(rng, moves.length) : 0;
      candidates: for (let i = 0; i < moves.length; i++) {
        const m = (first + i) % moves.length;
        if (skip?.[m]) continue;
        // Plain loops that give up early: scrambling spends most of its time here.
        const reached: number[] = [];
        for (let p = 0; p < projections.length; p++) {
          const { next, distance } = projections[p]!;
          const index = next[indexes[p]! * moves.length + m]!;
          if (distance[index]! >= left) continue candidates;
          reached.push(index);
        }
        path.push(m);
        if (search(reached, left - 1)) return true;
        path.pop();
      }
      return false;
    }

    const start = projections.map((p) => p.index(inverse));
    if (projections.some((p, i) => p.distance[start[i]!]! > length))
      return undefined;
    return search(start, length) ? path.map((m) => moves[m]!.name) : undefined;
  }

  return {
    ofLength,
    isCloserThan(target, length) {
      for (let shorter = 0; shorter < length; shorter++)
        if (ofLength(target, shorter)) return true;
      return false;
    },
  };
}

/** Returns a function that finds a shortest word in `moves` for an element of their group. See `wordSearch`. */
export function wordFinder(
  moves: readonly Move[],
  views: readonly (readonly number[])[],
): (target: Perm) => string[] {
  const { ofLength } = wordSearch(moves, views);
  return (target) => {
    for (let length = 0; ; length++) {
      const word = ofLength(target, length);
      if (word) return word;
    }
  };
}
