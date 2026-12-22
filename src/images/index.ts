/** Images of scrambled puzzles. Everything exported here is public. */
import { checkKeys } from "../options";
// Only the type: the scramblers would bring all solvers along.
import type { ScrambleType } from "../scramblers";
import { clock } from "./clock";
import { cube } from "./cube";
import { minx } from "./minx";
import type { Puzzle } from "./puzzle";
import { pyram } from "./pyram";
import { skewb } from "./skewb";
import { sq1 } from "./sq1";
import { svgOf } from "./svg";

/** What to draw for each type. A function, so that bundlers can leave all of it out if nothing is drawn. */
function puzzles() {
  const three = cube(3);
  const [four, five] = [cube(4), cube(5)];
  return {
    "222": cube(2),
    "333": three,
    "333fm": three,
    "333custom": three,
    "333bf": three,
    edges: three,
    corners: three,
    easyc: three,
    easyxc: three,
    f2l: three,
    lsll2: three,
    zbls: three,
    eols: three,
    wvls: three,
    vls: three,
    ll: three,
    oll: three,
    pll: three,
    coll: three,
    cll: three,
    ell: three,
    zbll: three,
    zbllx2: three,
    zzll: three,
    "2gll": three,
    ttll: three,
    sbrx: three,
    cmll: three,
    lse: three,
    eoline: three,
    eocross: three,
    mt3qb: three,
    mteole: three,
    mttdr: three,
    mt6cp: three,
    mtl5ep: three,
    mtcdrll: three,
    "2gen": three,
    "2genl": three,
    half: three,
    roux: three,
    "3gen_F": three,
    "3gen_L": three,
    RrU: three,
    "333drud": three,
    "444": four,
    "444bf": four,
    "555": five,
    "555bf": five,
    "666": cube(6),
    "777": cube(7),
    pyram: pyram(),
    skewb: skewb(),
    minx: minx(),
    sq1: sq1(),
    clock: clock(),
  } satisfies Partial<Record<ScrambleType, unknown>>;
}

/** The types that can be drawn: those of the WCA puzzles, and all for the 3x3x3. */
export type DrawnType = keyof ReturnType<typeof puzzles>;

/** The names of the colours of a type's puzzle: its faces, or the parts of a Clock. */
export type ColourName<T extends DrawnType> = keyof ReturnType<
  typeof puzzles
>[T]["colours"];

/** The names of the views that a type's puzzle has. */
export type ViewName<T extends DrawnType> = string &
  keyof ReturnType<typeof puzzles>[T]["views"];

/** Options of `drawScramble()`. */
export interface DrawOptions<T extends DrawnType = DrawnType> {
  /**
   * `"net"`, the default, shows all faces next to each other, or both sides of a Clock. `"3d"` shows the puzzle from
   * the front right and above. The Square-1 and the Clock don't have it.
   */
  view?: ViewName<T>;
  /**
   * Colours to use instead of the default ones, by the face that has them when solved. Any CSS colour works, such as
   * `{ U: "yellow", D: "#fff" }`.
   */
  colours?: Partial<Record<ColourName<T>, string>>;
}

/** `defaults` with the colours in `chosen` instead of those of the same name. */
function withDefaults<Colour extends string>(
  defaults: Readonly<Record<Colour, string>>,
  chosen: Partial<Record<Colour, string>>,
): Record<Colour, string> {
  checkKeys(chosen, Object.keys(defaults), "colour");
  const colours: Record<Colour, string> = { ...defaults };
  for (const [name, colour] of Object.entries(chosen)) {
    if (colour === undefined) continue;
    if (typeof colour !== "string" || colour.trim() === "")
      throw new Error(`The colour of ${name} must be a CSS colour`);
    colours[name as Colour] = colour;
  }
  return colours;
}

/**
 * Draws the puzzle as it is after `scramble`, as a string with one `<svg>` element. It has a `viewBox` but no size, so
 * CSS can set that.
 *
 * `scramble` is in the notation that `scramble()` uses for the type. The type only decides which puzzle to draw.
 *
 * @throws if a move is unknown or not possible, `type` is unknown or an option is invalid.
 */
export function drawScramble<T extends DrawnType>(
  type: T,
  scramble: string,
  options: DrawOptions<T> = {},
): string {
  const all: Record<string, Puzzle<string>> = puzzles();
  if (!Object.hasOwn(all, type))
    throw new Error(
      `No image for scramble type "${type}". Supported here: ${Object.keys(all).join(", ")}`,
    );
  if (typeof scramble !== "string")
    throw new Error("The scramble must be a string");
  checkKeys(options, ["view", "colours"]);
  const puzzle = all[type]!;
  const { colours = {} } = options;
  const view: string = options.view ?? "net";
  if (!Object.hasOwn(puzzle.views, view))
    throw new Error(
      `Unknown view "${view}" for the ${puzzle.name}. Supported here: ${Object.keys(puzzle.views).join(", ")}`,
    );
  const moves = scramble.trim().replace(/\s+/g, " ");
  return svgOf(
    puzzle.views[view]!(moves),
    withDefaults(puzzle.colours, colours),
    moves ? `${puzzle.name} after ${moves}` : `Solved ${puzzle.name}`,
  );
}
