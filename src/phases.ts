/** Scrambles for puzzles that are too large to search at once, by solving one part after the other. */
import { compose, groupSampler, invert, type Perm } from "./groups";
import { lazyScrambler, redraw } from "./options";
import type { Rng } from "./random";
import { powersOf, project, redundancies, type Move } from "./words";

/**
 * Pieces to follow, each given by one of its points or by a few if it can turn in place. Points in a list of their
 * own belong to pieces that look the same, so that it doesn't matter which is which.
 */
type Part = readonly (number | readonly number[])[];

/** A step of the solution. */
export interface Phase {
  /** Which turns it may use, by their names. They must not touch what earlier phases have solved. */
  moves: readonly string[];
  /**
   * What to solve. There is a table for each pair, with how many moves all arrangements of its two parts need. The
   * search looks at the largest of these numbers.
   */
  tables: readonly (readonly [Part, Part])[];
  /** Pieces that look the same, if it doesn't matter which of them ends up where `tables` wants the first one. */
  alike?: readonly (readonly number[])[];
}

interface Puzzle {
  /** One turn of each kind, by the name of the move. */
  turns: () => Readonly<Record<string, Perm>>;
  phases: () => readonly Phase[];
  /** Turns of the whole puzzle, if nobody can tell how it is held. It then ends up held in any of these ways. */
  rotations?: () => readonly Perm[];
  /** Something that is the same for points that look the same. By default, no two do. */
  look?: (point: number) => number;
  /** How many ways to finish a phase to go on with. More give shorter scrambles, but take longer. */
  ways?: number;
  /** Random moves to put at the end, which no other move can do the work of. */
  ending?: (rng: Rng) => string[];
}

/** The points that some of `moves` turn, but none of `later`: what a phase with `moves` has to solve. */
export function toSolve(
  turns: Readonly<Record<string, Perm>>,
  moves: readonly string[],
  later: readonly string[] = [],
): number[] {
  const isTurned = (names: readonly string[], point: number) =>
    names.some((name) => turns[name]![point] !== point);
  return turns[moves[0]!]!.flatMap((_, point) =>
    isTurned(moves, point) && !isTurned(later, point) ? [point] : [],
  );
}

const UNSEEN = 255;

/**
 * How many moves every arrangement of two parts needs, found breadth-first. It is at
 * `first arrangement * size + second arrangement`. Plain loops that look up each part only once for all moves, as most
 * of the first scramble's time goes here.
 */
function measure(moves: readonly Move[], [a, b]: readonly [Part, Part]) {
  const [first, second] = [project(moves, a), project(moves, b)];
  const count = moves.length;
  const size = second.distance.length;
  const distances = new Uint8Array(first.distance.length * size).fill(UNSEEN);
  distances[0] = 0;
  /** Where the arrangements with the first part start, after every move of that part. */
  const starts = first.next.map((next) => next * size);
  const places = second.next;
  const half = Math.ceil(distances.length / 2);
  /** Every arrangement met so far, nearest first, as long as at most half of all are. */
  const queue = new Uint32Array(half);
  let met = 1;
  let distance = 1;
  for (let i = 0; i < met && met <= half; distance++) {
    for (const end = met; i < end; i++) {
      const state = queue[i]!;
      const place = state % size;
      const firstRow = ((state - place) / size) * count;
      const secondRow = place * count;
      for (let m = 0; m < count; m++) {
        const next = starts[firstRow + m]! + places[secondRow + m]!;
        if (distances[next] !== UNSEEN) continue;
        distances[next] = distance;
        if (met < half) queue[met] = next;
        met++;
      }
    }
  }
  // Then few are left, so look from each of those for one that is a move closer, and stop at the first. Every move can
  // be undone by another, as `moves` has all powers of each turn, so what leads there is also what it leads to.
  for (let found = met > half; found; distance++) {
    found = false;
    for (let i = 0, state = 0; state < distances.length; i++) {
      const firstRow = i * count;
      for (let place = 0; place < size; place++, state++) {
        if (distances[state] !== UNSEEN) continue;
        const secondRow = place * count;
        for (let m = 0; m < count; m++) {
          const next = starts[firstRow + m]! + places[secondRow + m]!;
          if (distances[next] !== distance - 1) continue;
          distances[state] = distance;
          found = true;
          break;
        }
      }
    }
  }
  return { first, second, size, distances };
}

/** A puzzle on the way to being solved. */
interface Partial {
  readonly state: Perm;
  /** The moves so far. */
  readonly path: readonly Move[];
}

/** Returns a function that finds up to `wanted` of the shortest ways to finish a phase from any of `partials`. */
function phaseSolver(all: readonly Move[], phase: Phase) {
  const moves = all.filter(({ name }) =>
    phase.moves.includes(name.replace(/[2']+$/, "")),
  );
  const tables = phase.tables.map((parts) => measure(moves, parts));
  const identity = all[0]!.perm.map((_, i) => i);
  /** Every way to exchange one of the pieces that look the same with the first of its kind. */
  const exchanges = (phase.alike ?? []).reduce<Perm[]>(
    (perms, [first, ...others]) =>
      [first!, ...others].flatMap((other) =>
        perms.map((perm) =>
          perm.map((piece) =>
            piece === first ? other : piece === other ? first! : piece,
          ),
        ),
      ),
    [identity],
  );
  const redundant = redundancies(moves);
  /** Where the two parts of each table are, after every move of the path. */
  const parts = new Uint32Array(2 * tables.length * UNSEEN);

  return (partials: readonly Partial[], wanted: number): Partial[] => {
    const starts = partials.flatMap(({ state, path }) => {
      const at = exchanges.map((exchange) => {
        const labelled = compose(exchange, state);
        const begins = tables.flatMap(({ first, second }) => [
          first.index(labelled),
          second.index(labelled),
        ]);
        const distance = tables.reduce(
          (most, { distances, size }, t) =>
            Math.max(
              most,
              distances[begins[2 * t]! * size + begins[2 * t + 1]!]!,
            ),
          0,
        );
        return { state: labelled, path, begins, distance };
      });
      return at.filter(({ distance }) => distance !== UNSEEN);
    });
    if (starts.length === 0)
      throw new Error("A phase can't solve what the one before it left");
    const found: Partial[] = [];
    let path: Move[] = [];
    let begin = starts[0]!;
    const finish = () =>
      found.push({
        state: path
          .slice(begin.path.length)
          .reduce((state, { perm }) => compose(state, perm), begin.state),
        path: [...path],
      });

    /**
     * Extends the path by exactly `left` moves that finish the phase. `last` is the one before, and `at` is where the
     * parts are. Plain loops, as making scrambles spends most of its time here.
     */
    function search(left: number, last: number, at: number): boolean {
      if (left === 0) return true;
      const skip = redundant[last];
      const next = at + 2 * tables.length;
      candidates: for (let m = 0; m < moves.length; m++) {
        if (skip?.[m]) continue;
        let isSolved = true;
        for (let t = 0; t < tables.length; t++) {
          const { first, second, size, distances } = tables[t]!;
          const a = first.next[parts[at + 2 * t]! * moves.length + m]!;
          const b = second.next[parts[at + 2 * t + 1]! * moves.length + m]!;
          const distance = distances[a * size + b]!;
          if (distance >= left) continue candidates;
          if (distance > 0) isSolved = false;
          parts[next + 2 * t] = a;
          parts[next + 2 * t + 1] = b;
        }
        // Finished too early: that is a shorter way.
        if (isSolved && left > 1) continue;
        path.push(moves[m]!);
        if (search(left - 1, m, next)) finish();
        path.pop();
        if (found.length >= wanted) return false;
      }
      return false;
    }
    const least = starts.reduce(
      (min, start) => Math.min(min, start.path.length + start.distance),
      Infinity,
    );
    // If all of them have solved this phase already, there is nothing to look for beyond that.
    const most = starts.every(({ distance }) => distance === 0)
      ? Math.max(...starts.map((start) => start.path.length))
      : Infinity;
    for (let length = least; length <= most; length++)
      for (const start of starts) {
        const left = length - start.path.length;
        if (start.distance > left || (start.distance === 0 && left > 0))
          continue;
        path = [...start.path];
        begin = start;
        parts.set(start.begins);
        if (search(left, moves.indexOf(path.at(-1)!), 0)) finish();
        if (found.length >= wanted) return found;
      }
    return found;
  };
}

/** The scrambler of a puzzle: all states that need at least 2 moves are equally likely. */
export const phasedScrambler = ({
  turns,
  phases,
  rotations = () => [],
  look = (point) => point,
  ways = 1,
  ending = () => [],
}: Puzzle) =>
  lazyScrambler(() => {
    const moves = powersOf(turns());
    const sample = groupSampler(moves.map(({ perm }) => perm));
    const solvers = phases().map((phase) => phaseSolver(moves, phase));
    const identity = moves[0]!.perm.map((_, i) => i);
    const held = [identity, ...rotations()];
    const lookOf = (state: Perm) => String(state.map(look));
    const tooEasy = new Set(
      [identity, ...moves.map(({ perm }) => perm)].flatMap((state) =>
        held.map((way) => lookOf(compose(state, way))),
      ),
    );
    return (rng) => {
      const { state, end } = redraw((r) => {
        const state = sample(r);
        const end = ending(r);
        return end.length < 2 && tooEasy.has(lookOf(state))
          ? undefined
          : { state, end };
      }, rng);
      const start = held.map((way) => ({
        state: compose(state, way),
        path: [],
      }));
      const [solution] = solvers.reduce<Partial[]>(
        (partials, solve, i) =>
          solve(partials, i === solvers.length - 1 ? 1 : ways),
        start,
      );
      const scramble = solution!.path.toReversed().map(({ perm }) => {
        const undone = String(invert(perm));
        return moves.find((move) => String(move.perm) === undone)!.name;
      });
      return [...scramble, ...end];
    };
  });
