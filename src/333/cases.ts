/** What the scramble types with selectable cases share: case data, weighted selection and diagrams. */
import { multiplyCubes, type Cube } from "./cube";
import { randomInt, type Rng } from "../random";
import { U_TURNS } from "./turns";

/** One case of a scramble type, as plain data for case pickers. */
export interface Case<Name extends string = string> {
  readonly name: Name;
  /** How often the case comes up relative to the others of its type. */
  readonly weight: number;
  /**
   * The case seen from one of its angles, with the cross colour underneath. First come the nine stickers of
   * the top face in reading order, with F nearest. Then come the top rows of the F, R, B and L sides, each from
   * left to right as seen when facing it.
   *
   * Letters are the colours of the faces on a solved cube and `G` is grey, for stickers that don't matter. The
   * last layer has colour `D`, so with F in front the right side is `L`: the cube is turned over sideways.
   *
   * F2L cases show three whole faces instead; see `f2lCases`.
   */
  readonly diagram: string;
}

/** A case with the cube it stands for. Turning U before or after that cube gives the same case. */
export interface CaseState<Name extends string> {
  readonly info: Case<Name>;
  readonly cube: Cube;
}

/** The cases of a scramble type, with what only the type itself needs to know about them. */
export interface CaseSet<Info extends Case = Case> {
  readonly states: readonly { readonly info: Info; readonly cube: Cube }[];
  /** The public list. */
  readonly cases: readonly Info[];
  /** The case that needs nothing but AUF, if there is one. It only comes up on request. */
  readonly aufOnly?: Info["name"];
}

export const caseSet = <Info extends Case>(
  states: CaseSet<Info>["states"],
  aufOnly?: Info["name"],
): CaseSet<Info> => ({
  states,
  cases: states.map(({ info }) => info),
  aufOnly,
});

/** Counts the different diagrams that `draw` gives when U is turned before and after `cube`. */
export const countViews = (cube: Cube, draw: (cube: Cube) => string): number =>
  new Set(
    U_TURNS.flatMap((before) =>
      U_TURNS.map((after) =>
        draw(multiplyCubes(multiplyCubes(before, cube), after)),
      ),
    ),
  ).size;

/** Where in a diagram the stickers of each U position are: the U sticker first, then clockwise. */
export const STICKERS = {
  corners: [
    [8, 12, 11],
    [6, 9, 20],
    [0, 18, 17],
    [2, 15, 14],
  ],
  edges: [
    [5, 13],
    [7, 10],
    [3, 19],
    [1, 16],
  ],
} as const;

/** The colours of each U piece in the same order, as named in diagrams, and of DFR, which can be in U too. */
const COLOURS = {
  corners: ["DLF", "DFR", "DRB", "DBL", "UFL"],
  edges: ["DL", "DF", "DR", "DB"],
} as const;

/** The diagram of a cube with only last-layer pieces or DFR in the last layer, with every colour shown. */
export function lastLayerDiagram(cube: Cube): string {
  const diagram = new Array<string>(21).fill("D");
  for (const kind of ["corners", "edges"] as const) {
    STICKERS[kind].forEach((stickers, position) => {
      const colours = COLOURS[kind][cube[kind].perm[position]!]!;
      [...colours].forEach((colour, i) => {
        const turned = (i + cube[kind].ori[position]!) % stickers.length;
        diagram[stickers[turned]!] = colour;
      });
    });
  }
  return diagram.join("");
}

/**
 * Picks one of the `allowed` cases, given as the named `option`, at random and following their weights. By
 * default that is any case but the one that only needs AUF.
 */
export function pickCase<Info extends Case>(
  rng: Rng,
  { states, aufOnly }: CaseSet<Info>,
  allowed: readonly Info["name"][] = states
    .map(({ info }) => info.name)
    .filter((name) => name !== aufOnly),
  option = "cases",
): CaseSet<Info>["states"][number] {
  const names: string[] = states.map(({ info }) => info.name);
  if (!Array.isArray(allowed) || allowed.length === 0)
    throw new Error(`${option} must be a list of at least one case`);
  const unknown = allowed.filter((name) => !names.includes(name));
  if (unknown.length > 0)
    throw new Error(
      `Unknown case "${unknown[0]}". Known cases: ${names.join(", ")}`,
    );
  const pool = states.filter(({ info }) => allowed.includes(info.name));
  let left = randomInt(
    rng,
    pool.reduce((sum, { info }) => sum + info.weight, 0),
  );
  return pool.find(({ info }) => (left -= info.weight) < 0)!;
}
