/** Permutation groups, and uniform sampling from them by the Schreier-Sims algorithm. */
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

/** The rank of a permutation among all of 0..n-1 in lexicographic order, for n up to 8. */
export function rank(perm: Perm): number {
  // The 4 bits at `4 * i` count the numbers below `i` that are still to come.
  let smaller = 0x76543210;
  let index = 0;
  for (let i = 0; i < perm.length; i++) {
    const shift = perm[i]! << 2;
    index = index * (perm.length - i) + ((smaller >> shift) & 7);
    // One less for every larger number.
    smaller -= 0x11111110 << shift;
  }
  return index;
}

/** Every element of the group the generators generate, solved first. Only for small groups. */
export function closure(generators: readonly Perm[]): Perm[] {
  const identity: Perm = generators[0]!.map((_, i) => i);
  const found = new Map([[String(identity), identity]]);
  for (const perm of found.values())
    for (const generator of generators) {
      const next = compose(perm, generator);
      found.set(String(next), next);
    }
  return [...found.values()];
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
