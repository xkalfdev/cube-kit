/** The permutation cases of the last layer, derived from the algorithms that solve them. */
import {
  caseSet,
  countViews,
  lastLayerDiagram,
  type Case,
  type CaseState,
} from "./cases";
import { SOLVED, type Cube } from "./cube";
import { solvedBy } from "./turns";

/**
 * An algorithm that solves each case, written in face turns. Each ends with the U turn that makes the arrows
 * show the swaps or 3-cycles the case is known for.
 */
const ALGORITHMS = [
  ["Aa", "R' F R' B2 R F' R' B2 R2"],
  ["Ab", "R2 B2 R F R' B2 R F' R"],
  ["E", "R B' R' F R B R' F' R B R' F R B' R' F'"],
  ["F", "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
  ["Ga", "R2 U R' U R' U' R U' R2 D U' R' U R D' U"],
  ["Gb", "R' U' R U D' R2 U R' U R U' R U' R2 D U'"],
  ["Gc", "R2 U' R U' R U R' U R2 D' U R U' R' D U'"],
  ["Gd", "R U R' U' D R2 U' R U' R' U R' U R2 D' U"],
  ["H", "R2 L2 D R2 L2 U2 R2 L2 D R2 L2"],
  ["Ja", "R2 D R D' R F2 L' U L F2"],
  ["Jb", "R U R' F' R U R' U' R' F R2 U' R' U'"],
  ["Na", "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"],
  ["Nb", "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
  ["Ra", "R U' R' U' R U R D R' U' R D' R' U2 R' U'"],
  ["Rb", "R2 F R U R U' R' F' R U2 R' U2 R U"],
  ["T", "R U R' U' R' F R2 U' R' U' R U R' F'"],
  ["Ua", "R U' R U R U R U' R' U' R2"],
  ["Ub", "R2 U R U R' U' R' U' R' U R'"],
  ["V", "R' U R' U' B' R' B2 U' B' U B' R B R"],
  ["Y", "F R U' R' U' R U R' F' R U R' U' R' F R F'"],
  ["Z", "R' L F R2 L2 B R2 L2 F R' L D2 R2 L2 U'"],
] as const;

/** A PLL case by its usual name, or `solved` for a last layer that only needs AUF. */
export type PllCaseName = (typeof ALGORITHMS)[number][0] | "solved";

export interface PllCase extends Case<PllCaseName> {
  /**
   * One `[from, to]` pair for each piece out of place, as places in `diagram`: the piece at `from` belongs at
   * `to`. Two pieces that swap give a pair in each direction.
   */
  readonly arrows: readonly (readonly [from: number, to: number])[];
}

/** Where in a diagram the U sticker of each U position is. */
const PLACES = { corners: [8, 6, 0, 2], edges: [5, 7, 3, 1] } as const;

const arrowsOf = (cube: Cube): PllCase["arrows"] =>
  (["corners", "edges"] as const).flatMap((kind) =>
    PLACES[kind].flatMap((from, position) => {
      const to = PLACES[kind][cube[kind].perm[position]!]!;
      return from === to ? [] : [[from, to] as const];
    }),
  );

interface PllState extends CaseState<PllCaseName> {
  readonly info: PllCase;
}

const toState = (name: PllCaseName, cube: Cube): PllState => ({
  info: {
    name,
    // Each angle is counted once for each of the four turns of U that could follow it.
    weight: countViews(cube, lastLayerDiagram) / 4,
    diagram: lastLayerDiagram(cube),
    arrows: arrowsOf(cube),
  },
  cube,
});

const PLL_STATES: readonly PllState[] = [
  ...ALGORITHMS.map(([name, algorithm]) => toState(name, solvedBy(algorithm))),
  toState("solved", SOLVED),
];

export const PLL = caseSet<PllCase>(PLL_STATES, "solved");

/** The 21 PLL cases and `solved`. Weights are out of 72. */
export const pllCases = PLL.cases;
