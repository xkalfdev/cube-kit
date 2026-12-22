/** The Pyraminx. Everything exported here is public. */
import { fixedLengthScrambler } from "./fixed-length";
import type { Perm } from "./groups";
import { randomInt } from "./random";

/** Where a clockwise turn of each corner takes the other three: each to the place of the next. */
const TURNS = { U: "LBR", L: "URB", R: "BLU", B: "RUL" };
const CORNERS = Object.keys(TURNS);

/**
 * The stickers of the edges and of the centres, which are the pieces right below the tips. Turns treat the
 * letters of a name alike, so they needn't say which of its stickers comes first:
 * - `edge UL` and `edge LU` are the two stickers of the edge between U and L.
 * - `centre UL` is the sticker of the centre at U that faces away from L.
 */
const STICKERS = ["edge", "centre"].flatMap((kind) =>
  CORNERS.flatMap((a) =>
    CORNERS.filter((b) => b !== a).map((b) => `${kind} ${a}${b}`),
  ),
);

function clockwise(corner: string, cycle: string): Perm {
  const before = (letter: string) => cycle.at(cycle.indexOf(letter) - 1)!;
  return STICKERS.map((sticker, i) => {
    const [kind, [a = "", b = ""] = ""] = sticker.split(" ");
    const isTurned = a === corner || (kind === "edge" && b === corner);
    if (!isTurned) return i;
    const from = [a, b].map((c) => (c === corner ? c : before(c))).join("");
    return STICKERS.indexOf(`${kind} ${from}`);
  });
}

const points = (...names: string[]) => names.map((n) => STICKERS.indexOf(n));
const EDGES = ["edge UL", "edge UR", "edge UB", "edge LR", "edge LB"];
const CENTRES = ["centre UL", "centre LU", "centre RU", "centre BU"];

/**
 * `pyram`: a random state of the Pyraminx that needs at least 6 moves, tips included. Always 11 moves of U, L, R
 * and B, and then one for each turned tip.
 */
export const scramblePyram = fixedLengthScrambler({
  turns: () =>
    Object.fromEntries(
      Object.entries(TURNS).map(([name, cycle]) => [
        name,
        clockwise(name, cycle),
      ]),
    ),
  views: [
    // The sixth edge follows from the others.
    points(...EDGES),
    points(...CENTRES, ...EDGES.slice(0, 2)),
  ],
  // Every state can be solved in 11 moves without the tips, and also has a scramble of exactly 11.
  length: 11,
  // WCA Regulation 4b3, tips included.
  minimum: 6,
  // A tip turns along with its corner, so only a move of its own can set it apart, and only one can undo that.
  ending: (rng) =>
    CORNERS.flatMap((corner) => {
      const tip = corner.toLowerCase();
      return [[], [tip], [`${tip}'`]][randomInt(rng, 3)]!;
    }),
});
