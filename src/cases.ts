/** What the scramble types with selectable cases share: case data, weighted selection and diagrams. */
import { multiplyCubes, SOLVED, type Cube } from "./cube";
import { randomInt, type Rng } from "./random";
import { FACES } from "./solver";
import { FACE_TURNS } from "./tables";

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

/** A solved cube with U turned by 0 to 3 quarter turns. */
export const U_TURNS: readonly Cube[] = [1, 2, 3].reduce(
  (turns) => [...turns, multiplyCubes(turns.at(-1)!, FACE_TURNS[0]!)],
  [SOLVED],
);

/** The cube that `algorithm`, made of face turns, solves. */
export function solvedBy(algorithm: string): Cube {
  let cube = SOLVED;
  for (const move of algorithm.split(" ").reverse()) {
    const turn = FACE_TURNS[FACES.indexOf(move.charAt(0))]!;
    // The inverse of each move: three quarter turns for a clockwise one.
    const quarterTurns = { "": 3, "2": 2, "'": 1 }[move.slice(1)]!;
    for (let i = 0; i < quarterTurns; i++) cube = multiplyCubes(cube, turn);
  }
  return cube;
}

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

/** Picks one of the `allowed` cases, given as the named `option`, at random and following their weights. */
export function pickCase<Name extends string>(
  rng: Rng,
  states: readonly CaseState<Name>[],
  allowed: readonly Name[],
  option = "cases",
): CaseState<Name> {
  if (!Array.isArray(allowed) || allowed.length === 0)
    throw new Error(`${option} must be a list of at least one case`);
  const names = states.map(({ info }) => info.name);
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
