/** The cases of the last F2L pair, in the FR slot, derived from the algorithms that solve them. */
import { type Case, type CaseState } from "./cases";
import { SOLVED, type Cube } from "./cube";
import { solvedBy } from "./turns";

/**
 * An algorithm that solves each case, written in face turns. Numbers and angles are those of the public list at
 * https://www.speedcubedb.com/a/3x3/F2L, and so are the algorithms, except that `y' R' ... y` became `F' ...`.
 */
const ALGORITHMS = [
  ["1", "U R U' R'"],
  ["2", "U' F' U F"],
  ["3", "F' U' F"],
  ["4", "R U R'"],
  ["5", "U' R U R' U2 R U' R'"],
  ["6", "U F' U' F U2 F' U F"],
  ["7", "U' R U2 R' U2 R U' R'"],
  ["8", "U F' U2 F U F' U2 F"],
  ["9", "U' R U' R' U F' U' F"],
  ["10", "U' R U R' U R U R'"],
  ["11", "U' R U2 R' U F' U' F"],
  ["12", "R U' R' U R U' R' U2 R U' R'"],
  ["13", "U F' U F U' F' U' F"],
  ["14", "U' R U' R' U R U R'"],
  ["15", "F' U F U2 R U R'"],
  ["16", "R U' R' U2 F' U' F"],
  ["17", "R U2 R' U' R U R'"],
  ["18", "F' U2 F U F' U' F"],
  ["19", "U R U2 R' U R U' R'"],
  ["20", "U' F' U2 F U' F' U F"],
  ["21", "U2 R U R' U R U' R'"],
  ["22", "U2 F' U' F U' F' U F"],
  ["23", "U R U' R' U' R U' R' U R U' R'"],
  ["24", "F U R U' R' F' R U' R'"],
  ["25", "U' F' U F U R U' R'"],
  ["26", "U R U' R' U' F' U F"],
  ["27", "R U' R' U R U' R'"],
  ["28", "F' U F U' F' U F"],
  ["29", "F' U' F U F' U' F"],
  ["30", "R U R' U' R U R'"],
  ["31", "U' R' F R F' R U' R'"],
  ["32", "U R U' R' U R U' R' U R U' R'"],
  ["33", "U' R U' R' U2 R U' R'"],
  ["34", "U R U R' U2 R U R'"],
  ["35", "U' R U R' U F' U' F"],
  ["36", "U F' U' F U' R U R'"],
  ["37", "R2 U2 F R2 F' U2 R' U R'"],
  ["38", "R U' R' U' R U R' U2 R U' R'"],
  ["39", "R U' R' U R U2 R' U R U' R'"],
  ["40", "R U' R' F R U R' U' F' R U' R'"],
  ["41", "R U' R' F' L' U2 L F"],
] as const;

/** An F2L case by its number in the public list, or `solved` for a pair that is already in place. */
export type F2lCaseName = (typeof ALGORITHMS)[number][0] | "solved";

/** The numbers of the corner DFR and the edge FR, as pieces and as positions. */
const PAIR = { corners: 4, edges: 8 } as const;

/** A sticker that isn't on any of the three faces. */
const HIDDEN = -1;

/** Where the stickers of the positions a pair can be in are on a diagram, in the order of `Orbit`. */
const STICKERS: Record<
  keyof typeof PAIR,
  Readonly<Record<number, readonly number[]>>
> = {
  corners: {
    0: [8, 18, 11],
    1: [6, 9, HIDDEN],
    2: [0, HIDDEN, HIDDEN],
    3: [2, HIDDEN, 20],
    4: [HIDDEN, 17, 24],
  },
  edges: {
    0: [5, 19],
    1: [7, 10],
    2: [3, HIDDEN],
    3: [1, HIDDEN],
    8: [14, 21],
  },
};

/** The colours of the pair in the same order, as named in diagrams. */
const COLOURS = { corners: "UFL", edges: "FL" } as const;

/** The U, F and R faces with everything solved but the last layer and the slot, which are grey. */
const WITHOUT_PAIR = "GGGGDGGGG" + "GGGFFGFFG" + "GGGGLLGLL";

function diagramOf(cube: Cube): string {
  const diagram = [...WITHOUT_PAIR];
  for (const kind of ["corners", "edges"] as const) {
    const position = cube[kind].perm.indexOf(PAIR[kind]);
    const stickers = STICKERS[kind][position]!;
    const colours = COLOURS[kind];
    [...colours].forEach((colour, i) => {
      const turned = (i + cube[kind].ori[position]!) % colours.length;
      const sticker = stickers[turned]!;
      if (sticker !== HIDDEN) diagram[sticker] = colour;
    });
  }
  return diagram.join("");
}

const isInSlot = (cube: Cube): boolean =>
  cube.corners.perm[PAIR.corners] === PAIR.corners &&
  cube.edges.perm[PAIR.edges] === PAIR.edges;

const toState = (name: F2lCaseName, cube: Cube): CaseState<F2lCaseName> => ({
  info: { name, weight: isInSlot(cube) ? 1 : 4, diagram: diagramOf(cube) },
  cube,
});

export const F2L_STATES: readonly CaseState<F2lCaseName>[] = [
  ...ALGORITHMS.map(([name, algorithm]) => toState(name, solvedBy(algorithm))),
  toState("solved", SOLVED),
];

/**
 * The 41 F2L cases and `solved`. Weights are out of 150.
 *
 * Unlike those of the last layer, these diagrams have 27 stickers: the top (U), front (F) and right (R) faces
 * in that order, each in reading order as seen when facing it. The top face has F nearest. Colours are named
 * in the same way. Everything but the pair, the centres and the solved pieces is grey.
 */
export const f2lCases: readonly Case<F2lCaseName>[] = F2L_STATES.map(
  ({ info }) => info,
);

/** The cases in which the slot edge is oriented. */
const ORIENTED = [
  ...(["1", "4", "5", "7", "10", "12", "14", "15", "17", "19", "21"] as const),
  ...(["23", "25", "27", "30", "32", "33", "34", "38", "39"] as const),
  "solved",
] as const satisfies readonly F2lCaseName[];

/** An F2L case whose slot edge is oriented, by the same name as in `F2lCaseName`. */
export type EolsCaseName = (typeof ORIENTED)[number];

export const EOLS_STATES: readonly CaseState<EolsCaseName>[] = ORIENTED.map(
  (name) => {
    const { info, cube } = F2L_STATES.find(
      (state) => state.info.name === name,
    )!;
    return {
      info: info as Case<EolsCaseName>,
      // The algorithm may flip last-layer edges.
      cube: {
        corners: cube.corners,
        edges: { perm: cube.edges.perm, ori: SOLVED.edges.ori },
      },
    };
  },
);

/** The 21 F2L cases whose slot edge is oriented. Weights are out of 75, and diagrams as in `f2lCases`. */
export const eolsCases: readonly Case<EolsCaseName>[] = EOLS_STATES.map(
  ({ info }) => info,
);
