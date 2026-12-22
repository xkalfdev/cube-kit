/** Scrambles for puzzles that are too large to search at once, by solving one part after the other. */
import { compose, groupSampler, invert, type Perm } from "./groups";
import { lazyScrambler, redraw } from "./options";
import { powersOf, project, type Move } from "./words";

/** A step of the solution. */
interface Phase {
  /** Which turns it may use, by their names. They must not touch what earlier phases have solved. */
  moves: Iterable<string>;
  /** The points to solve, in two parts whose arrangements are counted separately to keep the tables small. */
  parts: readonly [readonly number[], readonly number[]];
}

interface Puzzle {
  /** One turn of each kind, by the name of the move. */
  turns: () => Readonly<Record<string, Perm>>;
  phases: readonly Phase[];
}

const UNSEEN = 255;

/** Returns a function that solves the parts of a phase in as few moves as possible, and gives those. */
function phaseSolver(moves: readonly Move[], [a, b]: Phase["parts"]) {
  const [first, second] = [project(moves, a), project(moves, b)];
  const [sizeA, sizeB] = [first.distance.length, second.distance.length];
  const distances = new Uint8Array(sizeA * sizeB).fill(UNSEEN);
  const after = (state: number, move: number) =>
    first.next[Math.floor(state / sizeB) * moves.length + move]! * sizeB +
    second.next[(state % sizeB) * moves.length + move]!;
  const queue = new Uint32Array(distances.length);
  distances[0] = 0;
  let end = 1;
  for (let i = 0; i < end; i++)
    for (let move = 0; move < moves.length; move++) {
      const next = after(queue[i]!, move);
      if (distances[next] !== UNSEEN) continue;
      distances[next] = distances[queue[i]!]! + 1;
      queue[end++] = next;
    }

  return (perm: Perm): Move[] => {
    let state = first.index(perm) * sizeB + second.index(perm);
    const solution: Move[] = [];
    while (distances[state] !== 0) {
      const next = moves.findIndex(
        (_, move) => distances[after(state, move)]! < distances[state]!,
      );
      state = after(state, next);
      solution.push(moves[next]!);
    }
    return solution;
  };
}

/** The scrambler of a puzzle: all states that need at least 2 moves are equally likely. */
export const phasedScrambler = ({ turns, phases }: Puzzle) =>
  lazyScrambler(() => {
    const moves = powersOf(turns());
    const names = Object.keys(turns());
    const sample = groupSampler(moves.map(({ perm }) => perm));
    const solvers = phases.map((phase) => {
      const allowed = [...phase.moves].map((name) => names.indexOf(name));
      return phaseSolver(
        moves.filter(({ generator }) => allowed.includes(generator)),
        phase.parts,
      );
    });
    const identity = moves[0]!.perm.map((_, i) => i);
    const tooEasy = new Set(
      [identity, ...moves.map(({ perm }) => perm)].map(String),
    );
    return (rng) => {
      const target = redraw((r) => {
        const state = sample(r);
        return tooEasy.has(String(state)) ? undefined : state;
      }, rng);
      // Moves that take the inverse to solved lead from solved to the target.
      let left = invert(target);
      const word: Move[] = [];
      for (const solve of solvers)
        for (const move of solve(left)) {
          left = compose(left, move.perm);
          const last = word.at(-1);
          if (last?.generator !== move.generator) word.push(move);
          else {
            // Where a phase goes on with the turn that the one before it ended with.
            word.pop();
            const both = String(compose(last.perm, move.perm));
            const joined = moves.find(({ perm }) => String(perm) === both);
            if (joined) word.push(joined);
          }
        }
      return word.map(({ name }) => name);
    };
  });
