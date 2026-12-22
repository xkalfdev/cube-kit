/** The orientation cases of the last layer, derived from the algorithms that solve them. */
import {
  caseSet,
  countViews,
  lastLayerDiagram,
  type Case,
  type CaseState,
} from "./cases";
import { SOLVED, type Cube } from "./cube";
import { solvedBy } from "./turns";

/** An algorithm that orients each case, written in face turns. Numbered in the usual way. */
const ALGORITHMS = [
  ["1", "R U2 R2 F R F' U2 R' F R F'"],
  ["2", "F R U R' U' F' B U L U' L' B'"],
  ["3", "B U L U' L' B' U' F R U R' U' F'"],
  ["4", "B U L U' L' B' U F R U R' U' F'"],
  ["5", "L' B2 R B R' B L"],
  ["6", "L F2 R' F' R F' L'"],
  ["7", "L F R' F R F2 L'"],
  ["8", "L' B' R B' R' B2 L"],
  ["9", "R U R' U' R' F R2 U R' U' F'"],
  ["10", "R U R' U R' F R F' R U2 R'"],
  ["11", "L F R' F R' D R D' R F2 L'"],
  ["12", "F R U R' U' F' U F R U R' U' F'"],
  ["13", "F U R U' R2 F' R U R U' R'"],
  ["14", "R' F R U R' F' R F U' F'"],
  ["15", "R' F' R L' U' L U R' F R"],
  ["16", "L F L' R U R' U' L F' L'"],
  ["17", "R U R' U R' F R F' U2 R' F R F'"],
  ["18", "L F R' F R F2 L2 B' R B' R' B2 L"],
  ["19", "L' R B R B R' B' R' L R' F R F'"],
  ["20", "L F R' F' R2 L2 B R B' R' B' R' L"],
  ["21", "R U2 R' U' R U R' U' R U' R'"],
  ["22", "R U2 R2 U' R2 U' R2 U2 R"],
  ["23", "R2 D' R U2 R' D R U2 R"],
  ["24", "L F R' F' L' F R F'"],
  ["25", "F' L F R' F' L' F R"],
  ["26", "R U2 R' U' R U' R'"],
  ["27", "R U R' U R U2 R'"],
  ["28", "L F R' F' L' R U R U' R'"],
  ["29", "R U R' U' R U' R' F' U' F R U R'"],
  ["30", "F R' F R2 U' R' U' R U R' F2"],
  ["31", "R' U' F U R U' R' F' R"],
  ["32", "L U F' U' L' U L F L'"],
  ["33", "R U R' U' R' F R F'"],
  ["34", "R U R2 U' R' F R U R U' F'"],
  ["35", "R U2 R2 F R F' R U2 R'"],
  ["36", "L' U' L U' L' U L U L F' L' F"],
  ["37", "F R' F' R U R U' R'"],
  ["38", "R U R' U R U' R' U' R' F R F'"],
  ["39", "L F' L' U' L U F U' L'"],
  ["40", "R' F R U R' U' F' U R"],
  ["41", "R U R' U R U2 R' F R U R' U' F'"],
  ["42", "R' U' R U' R' U2 R F R U R' U' F'"],
  ["43", "F' U' L' U L F"],
  ["44", "F U R U' R' F'"],
  ["45", "F R U R' U' F'"],
  ["46", "R' U' R' F R F' U R"],
  ["47", "R' U' R' F R F' R' F R F' U R"],
  ["48", "F R U R' U' R U R' U' F'"],
  ["49", "L F' L2 B L2 F L2 B' L"],
  ["50", "L' B L2 F' L2 B' L2 F L'"],
  ["51", "B U L U' L' U L U' L' B'"],
  ["52", "R' U' R U' R' U F' U F R"],
  ["53", "L' B' R B' R' B R B' R' B2 L"],
  ["54", "L F R' F R F' R' F R F2 L'"],
  ["55", "R U2 R2 U' R U' R' U2 F R F'"],
  ["56", "L F L' U R U' R' U R U' R' L F' L'"],
  ["57", "R U R' U' R' L F R F' L'"],
] as const;

/** An OLL case by its usual number, or `oriented` for a last layer that is already oriented. */
export type OllCaseName = (typeof ALGORITHMS)[number][0] | "oriented";

/** Only whether each sticker has the last-layer colour. */
const orientationDiagram = (cube: Cube): string =>
  lastLayerDiagram(cube).replace(/[^D]/g, "G");

const toState = (name: OllCaseName, cube: Cube): CaseState<OllCaseName> => ({
  info: {
    name,
    weight: countViews(cube, orientationDiagram),
    diagram: orientationDiagram(cube),
  },
  cube,
});

const OLL_STATES: readonly CaseState<OllCaseName>[] = [
  ...ALGORITHMS.map(([name, algorithm]) => toState(name, solvedBy(algorithm))),
  toState("oriented", SOLVED),
];

export const OLL = caseSet<Case<OllCaseName>>(OLL_STATES);

/** The 57 OLL cases and `oriented`. Weights are out of 216. */
export const ollCases = OLL.cases;
