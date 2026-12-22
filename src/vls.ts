/** The Winter Variation and Valk Last Slot cases: a joined pair above its slot, and how the last layer is oriented. */
import { STICKERS, type Case, type CaseState } from "./cases";
import type { Cube } from "./cube";
import { solvedBy } from "./turns";

/** The pair joined at UF and UFL, where `R U' R'` puts it in the slot. No edge is flipped. */
const JOINED = solvedBy("R U' R'");

/** The faces of the corners after the pair, clockwise. An orientation is the place of the face with the U sticker. */
const CORNERS = {
  ulb: ["U", "L", "B"],
  ubr: ["U", "B", "R"],
  urf: ["U", "R", "F"],
} as const;

/** The sets of flipped edges, by their sides. */
const FLIPS = ["L", "B", "R", "LB", "LR", "BR", "LBR"] as const;

/**
 * A Winter Variation case. With the pair at UF and UFL, ready for `R U' R'`, the letters are the faces that show
 * the last-layer colour of the corners ULB, UBR and URF, in that order. `UUU` has all three oriented.
 */
export type WvlsCaseName =
  `${(typeof CORNERS.ulb)[number]}${(typeof CORNERS.ubr)[number]}${(typeof CORNERS.urf)[number]}`;

/**
 * A VLS case: the name of the Winter Variation case with the same corners. If any of the edges UL, UB and UR
 * are flipped, a dash and their sides follow, in that order: `LUR-LB` has UL and UB flipped.
 */
export type VlsCaseName =
  WvlsCaseName | `${WvlsCaseName}-${(typeof FLIPS)[number]}`;

/** The stickers with the last-layer colour, and the pair in its own colours: F and L, with the cross colour U. */
function diagramOf({ corners, edges }: Cube): string {
  const diagram = [..."GGGGDGFFGLLGGGGGGGGGU"];
  for (const position of [0, 2, 3]) {
    diagram[STICKERS.corners[position]![corners.ori[position]!]!] = "D";
    diagram[STICKERS.edges[position]![edges.ori[position]!]!] = "D";
  }
  return diagram.join("");
}

/** `corners` are the orientations at ULB, UBR and URF. */
function toState<Name extends VlsCaseName>(
  name: Name,
  [ulb, ubr, urf]: readonly [number, number, number],
  flips = "",
): CaseState<Name> {
  const cornerOri = [...JOINED.corners.ori];
  [cornerOri[2], cornerOri[3], cornerOri[0]] = [ulb, ubr, urf];
  // The pieces in the slot make up for the others, since twists add up to a multiple of 3 and flips of 2.
  cornerOri[4] = (3 - ((cornerOri[1]! + ulb + ubr + urf) % 3)) % 3;
  const edgeOri = [...JOINED.edges.ori];
  for (const side of flips) edgeOri["R LB".indexOf(side)] = 1;
  edgeOri[8] = flips.length % 2;
  const cube: Cube = {
    corners: { perm: JOINED.corners.perm, ori: cornerOri },
    edges: { perm: JOINED.edges.perm, ori: edgeOri },
  };
  return { info: { name, weight: 4, diagram: diagramOf(cube) }, cube };
}

const CORNER_CASES = CORNERS.ulb.flatMap((a, ulb) =>
  CORNERS.ubr.flatMap((b, ubr) =>
    CORNERS.urf.map((c, urf) => ({
      name: `${a}${b}${c}` as const,
      twists: [ulb, ubr, urf] as const,
    })),
  ),
);

export const WVLS_STATES: readonly CaseState<WvlsCaseName>[] = CORNER_CASES.map(
  ({ name, twists }) => toState(name, twists),
);

export const VLS_STATES: readonly CaseState<VlsCaseName>[] = [
  ...WVLS_STATES,
  ...FLIPS.flatMap((flips) =>
    CORNER_CASES.map(({ name, twists }) =>
      toState(`${name}-${flips}` as const, twists, flips),
    ),
  ),
];

/** The 27 Winter Variation cases, all equally likely. Diagrams also show the pair, in its own colours. */
export const wvlsCases: readonly Case<WvlsCaseName>[] = WVLS_STATES.map(
  ({ info }) => info,
);

/** The 216 VLS cases, all equally likely: those of `wvlsCases` first, then the same with each set of edges flipped. */
export const vlsCases: readonly Case<VlsCaseName>[] = VLS_STATES.map(
  ({ info }) => info,
);
