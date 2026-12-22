/**
 * Permutation groups: uniform sampling by the Schreier-Sims algorithm, and shortest words in the generators
 * by IDA*.
 */
import { randomInt, type Rng } from "./random";

/** A permutation of 0..n-1: `perm[i]` is what ends up at `i`. */
export type Perm = readonly number[];

/** `a` followed by `b`. */
export const compose = (a: Perm, b: Perm): Perm => b.map((from) => a[from]!);

export function invert(perm: Perm): Perm {
  const inverse = new Array<number>(perm.length);
  perm.forEach((from, to) => (inverse[from] = to));
  return inverse;
}

/**
 * One link of a stabiliser chain: the subgroup that fixes every point before `point`. `cosets` has, for each
 * place the subgroup can take `point` from, one element that does so.
 */
interface Stabiliser {
  readonly point: number;
  readonly generators: Perm[];
  readonly cosets: Map<number, Perm>;
}

/** Schreier-Sims, in Knuth's incremental form. */
function stabiliserChain(generators: readonly Perm[]): Stabiliser[] {
  const identity = generators[0]!.map((_, i) => i);
  const chain = identity.map((point): Stabiliser => ({
    point,
    generators: [],
    cosets: new Map([[point, identity]]),
  }));

  /** Whether the chain from `level` down generates `perm`, which fixes every earlier point. */
  function contains(level: number, perm: Perm): boolean {
    for (const { point, cosets } of chain.slice(level)) {
      const coset = cosets.get(perm[point]!);
      if (!coset) return false;
      perm = compose(invert(coset), perm);
    }
    return true;
  }

  /** Enlarges the subgroup at `level` to include `generator`. */
  function add(level: number, generator: Perm): void {
    if (contains(level, generator)) return;
    const { point, generators, cosets } = chain[level]!;
    generators.push(generator);

    const visit = (perm: Perm): void => {
      const coset = cosets.get(perm[point]!);
      if (coset) {
        // By Schreier's lemma, these quotients generate the next subgroup.
        add(level + 1, compose(invert(coset), perm));
      } else {
        cosets.set(perm[point]!, perm);
        for (const next of generators) visit(compose(next, perm));
      }
    };
    for (const coset of [...cosets.values()]) visit(compose(generator, coset));
  }

  for (const generator of generators) add(0, generator);
  return chain;
}

/** Returns a function that draws uniformly from the group the generators generate. */
export function groupSampler(generators: readonly Perm[]): (rng: Rng) => Perm {
  // Every element is a product of one coset representative per level in exactly one way.
  const levels = stabiliserChain(generators)
    .map(({ cosets }) => [...cosets.values()])
    .filter((cosets) => cosets.length > 1);
  return (rng) =>
    levels
      .map((cosets) => cosets[randomInt(rng, cosets.length)]!)
      .reduce(compose);
}

export interface Move {
  readonly name: string;
  /** Moves with the same generator are its powers. */
  readonly generator: number;
  readonly perm: Perm;
}

/** What the moves do to one set of points, with every reachable arrangement numbered. Solved is 0. */
interface Projection {
  index(perm: Perm): number;
  /** `next[index * moves.length + m]` is the arrangement after move `m`. */
  readonly next: Uint32Array;
  /** Moves needed to solve these points alone. */
  readonly distance: Uint8Array;
}

function project(
  moves: readonly Move[],
  start: number,
  end: number,
): Projection {
  const keyOf = (points: Perm) => String.fromCharCode(...points);
  const solved = moves[0]!.perm.map((_, i) => i).slice(start, end);
  const actions = moves.map(({ perm }) =>
    perm.slice(start, end).map((from) => from - start),
  );
  const arrangements: Perm[] = [solved];
  const indexOf = new Map([[keyOf(solved), 0]]);
  const next: number[] = [];
  const distance = [0];
  // Breadth first, so an arrangement is first met at its distance.
  for (let i = 0; i < arrangements.length; i++) {
    for (const action of actions) {
      const arrangement = compose(arrangements[i]!, action);
      const key = keyOf(arrangement);
      let index = indexOf.get(key);
      if (index === undefined) {
        index = arrangements.push(arrangement) - 1;
        indexOf.set(key, index);
        distance.push(distance[i]! + 1);
      }
      next.push(index);
    }
  }
  return {
    index: (perm) => indexOf.get(keyOf(perm.slice(start, end)))!,
    next: Uint32Array.from(next),
    distance: Uint8Array.from(distance),
  };
}

/**
 * Returns a function that finds a shortest sequence of `moves` producing an element of their group.
 *
 * `blocks` splits the points into ranges no move mixes. Each is small enough to enumerate, and the largest
 * distance over the blocks guides the search.
 */
export function wordFinder(
  moves: readonly Move[],
  blocks: readonly (readonly [start: number, end: number])[],
): (target: Perm) => string[] {
  const projections = blocks.map(([start, end]) => project(moves, start, end));
  /** Whether move `m` after move `last` repeats it, or is the redundant order of two commuting moves. */
  const redundant = moves.map((last) =>
    moves.map(
      (move) =>
        move.generator === last.generator ||
        (move.generator < last.generator &&
          String(compose(move.perm, last.perm)) ===
            String(compose(last.perm, move.perm))),
    ),
  );

  return (target) => {
    // Moves that produce the target also take its inverse back to solved.
    const inverse = invert(target);
    const path: number[] = [];

    /** Extends the path by exactly `left` moves that end solved. */
    function search(indexes: readonly number[], left: number): boolean {
      if (left === 0) return true;
      const skip = redundant[path.at(-1) ?? -1];
      candidates: for (let m = 0; m < moves.length; m++) {
        if (skip?.[m]) continue;
        // Plain loops that give up early: scrambling spends most of its time here.
        const reached: number[] = [];
        for (let i = 0; i < projections.length; i++) {
          const { next, distance } = projections[i]!;
          const index = next[indexes[i]! * moves.length + m]!;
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
    let length = Math.max(...projections.map((p, i) => p.distance[start[i]!]!));
    while (!search(start, length)) length++;
    return path.map((m) => moves[m]!.name);
  };
}
