/** Practice states on random colours. */
import { drawCube, type Draw } from "./draw";
import { rotationAfter } from "./offsets";
import { checkKeys, type ScrambleOptions } from "../options";
import { cryptoRng, randomInt } from "../random";
import { generate } from "./solver";
import { FACES } from "./turns";

/** The four turns about the vertical axis, as the faces that U R F D L B become. */
const Y_TURNS = ["URFDLB", "UFLDBR", "ULBDRF", "UBRDFL"];

/** Renames the face at the start of a move as if the whole cube had been turned first. */
const recolour =
  (rotation: string) =>
  (move: string): string =>
    rotation.charAt(FACES.indexOf(move.charAt(0))) + move.slice(1);

/** Each tilt, preceded by each turn about the vertical axis. */
const withYTurns = (tilts: readonly string[]): string[] =>
  tilts.flatMap((tilt) =>
    Y_TURNS.map((turn) => [...turn].map(recolour(tilt)).join("")),
  );

const ROTATIONS = {
  none: ["URFDLB"],
  y: Y_TURNS,
  yz: withYTurns(["URFDLB", "DLFURB"]),
  full: withYTurns([
    "URFDLB",
    "DLFURB",
    "RDFLUB",
    "LUFRDB",
    "BRUFLD",
    "FRDBLU",
  ]),
} as const;

/**
 * Which rotations of the practice state are equally likely: only the standard one (`none`), the 4 about the
 * vertical axis (`y`), those and the same upside down (`yz`, 8), or all 24 (`full`).
 */
export type Neutrality = keyof typeof ROTATIONS;

/** Options of the types that practise a step, whose solved pieces could be on any colour. */
export interface NeutralOptions extends ScrambleOptions {
  /** Defaults to `none`: the cross colour on D. */
  neutrality?: Neutrality;
}

/**
 * The scrambler of a practice step, which can be put on random colours. With `aufOnly`, `draw` gives cubes
 * that are one U turn from solved, and they are scrambled the long way round.
 */
export const neutralScrambler =
  (draw: Draw, { aufOnly = false } = {}) =>
  (options: NeutralOptions = {}): string => {
    checkKeys(options, ["rng", "neutrality"]);
    const { rng = cryptoRng, neutrality = "none" } = options;
    if (!Object.hasOwn(ROTATIONS, neutrality))
      throw new Error(
        `Unknown neutrality "${neutrality}". Use one of: ${Object.keys(ROTATIONS).join(", ")}`,
      );
    const cube = aufOnly ? draw(rng) : drawCube(draw, rng);
    if (!cube) throw new Error("An AUF-only draw always gives a cube");
    const moves = generate(cube, aufOnly ? { avoidFirst: "UD" } : {});
    const rotations = ROTATIONS[neutrality];
    const rename = recolour(rotations[randomInt(rng, rotations.length)]!);
    return [...moves.map(rename), ...rotationAfter(cube, rename)].join(" ");
  };
