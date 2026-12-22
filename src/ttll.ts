/** The cases with everything oriented and the FR slot's corner swapped into the last layer. */
import { arrangements, type UpTo72 } from "./arrangements";
import { caseSet, lastLayerDiagram, type Case, type CaseState } from "./cases";

/**
 * A TTLL case, by a number that is specific to this package, as there is no community standard.
 *
 * To find it, turn U until the slot's corner is right above the slot. Going clockwise from there, write down how
 * many quarter turns clockwise the home of each of the other three corners is from the home of the one in the
 * slot. Then do the same for the edges, going clockwise from the right one. Edge 0 is the one whose home is just
 * anticlockwise of the home of the corner in the slot. Cases are numbered by the order of these digits, from
 * `123 0132` to `321 3210`, so each arrangement of the corners has 12 cases in a row.
 */
export type TtllCaseName = UpTo72;

/** DFR is above its slot and URF in it. All other states differ by turns of U before and after. */
const TTLL_STATES: readonly CaseState<TtllCaseName>[] = arrangements(
  (three) => [4, ...three, 0, 5, 6, 7],
).map((cube, i) => ({
  info: {
    name: `${i + 1}` as TtllCaseName,
    // No case looks the same from two angles.
    weight: 4,
    diagram: lastLayerDiagram(cube),
  },
  cube,
}));

export const TTLL = caseSet<Case<TtllCaseName>>(TTLL_STATES);

/**
 * The 72 TTLL cases, all equally likely. Their diagrams show the U layer, with the slot's corner at the front
 * right, above the slot. It is the one with a `U` sticker, the cross colour, on top. The corner in the slot isn't
 * drawn: it is the last-layer corner that is missing, with its `D` sticker facing down.
 */
export const ttllCases = TTLL.cases;
