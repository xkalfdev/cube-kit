/** The last-layer corner cases that `coll`, `cll` and `cmll` share, found by enumeration. */
import {
  countViews,
  lastLayerDiagram,
  type Case,
  type CaseState,
} from "./cases";
import { SOLVED, type Cube } from "./cube";
import { OLL_STATES, type OllCaseName } from "./oll";

/** Two U corner positions, numbered as in `Orbit`. */
type Swap = readonly [number, number];

const DIAGONAL: Swap = [0, 2];
const RIGHT: Swap = [0, 3];

/**
 * The number of a case says which two corners are swapped once all are oriented in place, seen from the angle of
 * its diagram. AUF aside, these are all the ways to permute four corners.
 */
const FOUR = [
  ["1", [0, 0]],
  ["2", DIAGONAL],
  ["3", [0, 1]],
  ["4", RIGHT],
] as const;
/** The back and left swaps. In group H these are the front and right ones seen from the other side. */
const SIX = [...FOUR, ["5", [2, 3]], ["6", [1, 2]]] as const;

/** Corners oriented as in an OLL case, with two of them swapped. The edges are solved, so parity can be odd. */
function cornerCase<Name extends string>(
  name: Name,
  oll: OllCaseName,
  [a, b]: Swap,
) {
  const perm = [...SOLVED.corners.perm];
  [perm[a], perm[b]] = [perm[b]!, perm[a]!];
  const { ori } = OLL_STATES.find(({ info }) => info.name === oll)!.cube
    .corners;
  return { name, cube: { corners: { perm, ori }, edges: SOLVED.edges } };
}

const group = <Group extends string, Number extends string>(
  name: Group,
  oll: OllCaseName,
  swaps: readonly (readonly [Number, Swap])[],
) =>
  swaps.map(([number, swap]) =>
    cornerCase(`${name} ${number}` as const, oll, swap),
  );

const CORNER_CASES = [
  ...group("Sune", "27", SIX),
  ...group("Anti-Sune", "26", SIX),
  ...group("Pi", "22", SIX),
  ...group("H", "21", FOUR),
  ...group("U", "23", SIX),
  ...group("T", "24", SIX),
  ...group("L", "25", SIX),
  cornerCase("adjacent", "oriented", RIGHT),
  cornerCase("diagonal", "oriented", DIAGONAL),
  cornerCase("solved", "oriented", [0, 0]),
];

/**
 * A corner case: `Sune`, `Anti-Sune`, `Pi`, `H`, `U`, `T` or `L` and a number, such as `Sune 1`, or one with the
 * corners already oriented. The number says which corners are swapped once all are oriented in place, from the
 * angle of the diagram: 1 none, 2 diagonal, 3 the front two, 4 the right, 5 the back, 6 the left. ZBLL numbers
 * its cases differently.
 */
export type CornerCaseName = (typeof CORNER_CASES)[number]["name"];

/** Greys out the edge stickers that `isIrrelevant` picks by their place in the diagram. */
const cornerDiagram = (
  cube: Cube,
  isIrrelevant: (place: number) => boolean,
): string =>
  [...lastLayerDiagram(cube)]
    .map((colour, place) => (isIrrelevant(place) ? "G" : colour))
    .join("");

const isSideOfEdge = (place: number) => place > 8 && place % 3 === 1;
const isEdge = (place: number) =>
  isSideOfEdge(place) || (place < 8 && place % 2 === 1);

const cllDiagram = (cube: Cube) => cornerDiagram(cube, isEdge);

export const CLL_STATES: readonly CaseState<CornerCaseName>[] =
  CORNER_CASES.map(({ name, cube }) => ({
    info: {
      name,
      // Each angle is counted once for each of the four turns of U that could follow it.
      weight: countViews(cube, cllDiagram) / 4,
      diagram: cllDiagram(cube),
    },
    cube,
  }));

/** The same cases with diagrams that show the edges oriented. */
export const COLL_STATES: readonly CaseState<CornerCaseName>[] = CLL_STATES.map(
  ({ info, cube }) => ({
    info: { ...info, diagram: cornerDiagram(cube, isSideOfEdge) },
    cube,
  }),
);

/** The corner cases of `coll`. Weights are out of 162. */
export const collCases: readonly Case<CornerCaseName>[] = COLL_STATES.map(
  ({ info }) => info,
);

/** The corner cases of `cll` and `cmll`: as `collCases`, with the edges grey. */
export const cllCases: readonly Case<CornerCaseName>[] = CLL_STATES.map(
  ({ info }) => info,
);
