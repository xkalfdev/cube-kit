/** The last-layer cases with oriented edges, found by going through every arrangement. */
import { arrangements, type UpTo40, type UpTo72 } from "./arrangements";
import { caseSet, lastLayerDiagram, type Case, type CaseState } from "./cases";
import { multiplyCubes, SOLVED, type Cube } from "./cube";
import { OLL, type OllCaseName } from "./oll";
import { PLL, type PllCaseName } from "./pll";
import { U_TURNS } from "./turns";

/** The sets of cases by how the corners are twisted, with the OLL case that twists them so. */
const SETS = [
  ["Sune", "27"],
  ["Anti-Sune", "26"],
  ["Pi", "22"],
  ["H", "21"],
  ["U", "23"],
  ["T", "24"],
  ["L", "25"],
] as const satisfies readonly (readonly [string, OllCaseName])[];

type SetName = (typeof SETS)[number][0];

/**
 * A ZBLL case: its set and a number, such as `Sune 12`, or its PLL name if the corners are oriented. There is no
 * community standard for the numbers, so these are specific to this package. `solved` only needs AUF.
 *
 * To find a case's number, hold the cube as in the diagram of its set's OLL case: 27 (Sune), 26 (Anti-Sune),
 * 22 (Pi), 21 (H), 23 (U), 24 (T) or 25 (L). Going clockwise from the front right corner, write down how many
 * quarter turns clockwise each corner's home is from the home of the front right one. Then do the same for the
 * edges, going clockwise from the right one. Edge 0 is the one whose home is just anticlockwise of the home of
 * the front right corner. If all pieces are in the right order this gives `0123 0123`. Cases are numbered by the
 * order of these digits, so each arrangement of the corners has 12 cases in a row. An H case can be held in two
 * ways, and gets its number from the one that comes first; H therefore has fewer cases.
 */
export type ZbllCaseName =
  `${Exclude<SetName, "H">} ${UpTo72}` | `H ${UpTo40}` | PllCaseName;

/** Every order of the U pieces, given that the front right corner is URF. Others differ by a U turn before. */
const ARRANGEMENTS = arrangements((three) => [0, ...three, 4, 5, 6, 7]);

/** The diagram of a cube after a turn of U, and one before that brings URF to the front right again. */
function viewAfter(turn: Cube, cube: Cube): string {
  const turned = multiplyCubes(cube, turn);
  const before = U_TURNS[turned.corners.perm[0]!]!;
  return lastLayerDiagram(multiplyCubes(before, turned));
}

function statesOf(set: SetName, oll: OllCaseName): CaseState<ZbllCaseName>[] {
  const twisted = OLL.states.find(({ info }) => info.name === oll)!.cube;
  const { ori } = twisted.corners;
  // A case can only look the same after one of these turns: in H also after U2, in the other sets only after none.
  const turns = U_TURNS.filter(
    (turn) => String(multiplyCubes(twisted, turn).corners.ori) === String(ori),
  );
  const seen = new Set<string>();
  const states: CaseState<ZbllCaseName>[] = [];
  for (const { corners, edges } of ARRANGEMENTS) {
    const cube = { corners: { perm: corners.perm, ori }, edges };
    const [diagram = "", ...others] = turns.map((turn) =>
      viewAfter(turn, cube),
    );
    if (seen.has(diagram)) continue;
    const views = new Set([diagram, ...others]);
    views.forEach((view) => seen.add(view));
    // The tests check that the numbers end where the type says.
    const name = `${set} ${states.length + 1}` as ZbllCaseName;
    const weight = (4 / turns.length) * views.size;
    states.push({ info: { name, weight, diagram }, cube });
  }
  return states;
}

const ZBLL_STATES: readonly CaseState<ZbllCaseName>[] = [
  ...SETS.flatMap(([set, oll]) => statesOf(set, oll)),
  ...PLL.states,
];

export const ZBLL = caseSet<Case<ZbllCaseName>>(ZBLL_STATES, "solved");

/**
 * The 493 ZBLL cases and `solved`. Weights are out of 1,944: a quarter of the states of each case, as each can be
 * followed by four turns of U.
 */
export const zbllCases = ZBLL.cases;

/** The whole cube turned over sideways, which swaps U with D and R with L. It is its own inverse. */
const HALF_TURN: Cube = {
  corners: { perm: [5, 4, 7, 6, 1, 0, 3, 2], ori: SOLVED.corners.ori },
  edges: {
    perm: [6, 5, 4, 7, 2, 1, 0, 3, 9, 8, 11, 10],
    ori: SOLVED.edges.ori,
  },
};

/** The same cube with everything that was done to the U layer done to the D layer instead. */
export const turnOver = (cube: Cube): Cube =>
  [HALF_TURN, cube, HALF_TURN].reduce(multiplyCubes);
