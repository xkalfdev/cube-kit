/** Images of scrambled puzzles. Everything exported here is public. */
import { cubeNet, type CubeFace } from "./cube";
import { checkKeys } from "../options";
import { svgOf } from "./svg";
// Only the type: the scramblers would bring all solvers along.
import type { ScrambleType } from "../scramblers";

/** Those of official WCA scramble images. */
const CUBE_COLOURS: Readonly<Record<CubeFace, string>> = {
  U: "#ffffff",
  R: "#ff0000",
  F: "#00ff00",
  D: "#ffff00",
  L: "#ff8000",
  B: "#0000ff",
};

/** How many layers the cube of each type has. */
const LAYERS = {
  "222": 2,
  "333": 3,
  "333fm": 3,
  "333custom": 3,
  "333bf": 3,
  edges: 3,
  corners: 3,
  easyc: 3,
  easyxc: 3,
  f2l: 3,
  lsll2: 3,
  zbls: 3,
  eols: 3,
  wvls: 3,
  vls: 3,
  ll: 3,
  oll: 3,
  pll: 3,
  coll: 3,
  cll: 3,
  ell: 3,
  zbll: 3,
  zbllx2: 3,
  zzll: 3,
  "2gll": 3,
  ttll: 3,
  sbrx: 3,
  cmll: 3,
  lse: 3,
  eoline: 3,
  eocross: 3,
  mt3qb: 3,
  mteole: 3,
  mttdr: 3,
  mt6cp: 3,
  mtl5ep: 3,
  mtcdrll: 3,
  "2gen": 3,
  "2genl": 3,
  half: 3,
  roux: 3,
  "3gen_F": 3,
  "3gen_L": 3,
  RrU: 3,
  "333drud": 3,
  "444": 4,
  "444bf": 4,
  "555": 5,
  "555bf": 5,
  "666": 6,
  "777": 7,
} as const satisfies Readonly<Partial<Record<ScrambleType, number>>>;

/** The scramble types that `drawScramble()` can draw. */
export type DrawableType = keyof typeof LAYERS;

const VIEWS = ["net"] as const;

/** Options of `drawScramble()`. */
export interface DrawOptions {
  /** `"net"`, the default, lays all faces out flat. */
  view?: (typeof VIEWS)[number];
  /**
   * Colours to use instead of the default ones, by the face that has them when solved. Any CSS colour works, such as
   * `{ U: "yellow", D: "#fff" }`.
   */
  colours?: Partial<Record<CubeFace, string>>;
}

/** The default colours with those in `chosen` replaced. */
function withDefaults(
  chosen: NonNullable<DrawOptions["colours"]>,
): Record<CubeFace, string> {
  checkKeys(chosen, Object.keys(CUBE_COLOURS), "colour");
  const colours = { ...CUBE_COLOURS };
  for (const [face, colour] of Object.entries(chosen)) {
    if (colour === undefined) continue;
    if (typeof colour !== "string" || colour.trim() === "")
      throw new Error(`The colour of ${face} must be a CSS colour`);
    colours[face as CubeFace] = colour;
  }
  return colours;
}

/**
 * Draws the puzzle as it is after `scramble`, as a string with one `<svg>` element. It has a `viewBox` but no size, so
 * CSS can set that.
 *
 * `scramble` is in the notation that `scramble()` uses for the type. The type only decides which puzzle to draw.
 *
 * @throws if the puzzle doesn't have one of the moves, `type` can't be drawn or an option is invalid.
 */
export function drawScramble(
  type: DrawableType,
  scramble: string,
  options: DrawOptions = {},
): string {
  if (!Object.hasOwn(LAYERS, type))
    throw new Error(
      `Can't draw the type "${type}". Types with a drawing: ${Object.keys(LAYERS).join(", ")}`,
    );
  if (typeof scramble !== "string")
    throw new Error("The scramble must be a string");
  checkKeys(options, ["view", "colours"]);
  const { view = "net", colours = {} } = options;
  if (!VIEWS.includes(view))
    throw new Error(
      `Unknown view "${view}". Supported here: ${VIEWS.join(", ")}`,
    );
  const layers = LAYERS[type];
  const moves = scramble.split(/\s+/).filter(Boolean);
  const name = `${layers}x${layers}x${layers} cube`;
  return svgOf(
    cubeNet(layers, moves),
    withDefaults(colours),
    moves.length > 0 ? `${name} after ${moves.join(" ")}` : `Solved ${name}`,
  );
}
