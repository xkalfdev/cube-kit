/** The Pyraminx. Everything exported here is public. */
import { compose, groupSampler, type Perm } from "./groups";
import { redraw, scrambler } from "./options";
import { randomInt, type Rng } from "./random";
import { wordSearch, type Move } from "./words";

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

/** Every state can be solved in 11 moves without the tips, and also has a scramble of exactly 11. */
const LENGTH = 11;
/** WCA Regulation 4b3: a state must need at least this many moves, tips included. */
const MINIMUM = 6;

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

function build(): (rng: Rng) => string[] {
  const moves = Object.entries(TURNS).flatMap(
    ([name, cycle], generator): Move[] => {
      const perm = clockwise(name, cycle);
      return [
        { name, generator, perm },
        { name: `${name}'`, generator, perm: compose(perm, perm) },
      ];
    },
  );
  const sample = groupSampler(moves.map(({ perm }) => perm));
  const points = (...names: string[]) => names.map((n) => STICKERS.indexOf(n));
  const edges = ["edge UL", "edge UR", "edge UB", "edge LR", "edge LB"];
  const centres = ["centre UL", "centre LU", "centre RU", "centre BU"];
  const { ofLength, isCloserThan } = wordSearch(moves, [
    // The sixth edge follows from the others.
    points(...edges),
    points(...centres, ...edges.slice(0, 2)),
  ]);
  return (rng) => {
    const { state, tips } = redraw((r) => {
      const state = sample(r);
      // A tip turns along with its corner, so only a move of its own can set it apart, and only one can undo that.
      const tips = CORNERS.flatMap((corner) => {
        const tip = corner.toLowerCase();
        return [[], [tip], [`${tip}'`]][randomInt(r, 3)]!;
      });
      return isCloserThan(state, MINIMUM - tips.length)
        ? undefined
        : { state, tips };
    }, rng);
    return [...ofLength(state, LENGTH, rng)!, ...tips];
  };
}

let draw: ReturnType<typeof build> | undefined;

/**
 * `pyram`: a random state of the Pyraminx that needs at least 6 moves, tips included. Always 11 moves of U, L, R
 * and B, and then one for each turned tip.
 */
export const scramblePyram = scrambler((rng) =>
  (draw ??= build())(rng).join(" "),
);
