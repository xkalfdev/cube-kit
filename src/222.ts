/** The 2x2x2. Its DBL corner never moves, so U, R and F reach every state. */
import { fixedLengthScrambler } from "./fixed-length";
import type { Perm } from "./groups";

/** The corners that move. The letters go clockwise around each. */
const CORNERS = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DRB"];

const rotationsOf = ([a, b, c]: string) => [a + b! + c, b! + c + a, c! + a + b];

/** Every sticker is a point. It is named after its corner, with its own face first. */
const STICKERS = CORNERS.flatMap(rotationsOf);

/** Where each face, turned clockwise, takes its stickers: each to the place of the next. */
const TURNS = {
  U: ["URF", "UFL", "ULB", "UBR"],
  R: ["RFU", "RUB", "RBD", "RDF"],
  F: ["FUR", "FRD", "FDL", "FLU"],
};

function quarterTurn(cycle: readonly string[]): Perm {
  const from = new Map(
    cycle.flatMap((sticker, i) => {
      const sources = rotationsOf(cycle.at(i - 1)!);
      return rotationsOf(sticker).map((to, j) => [to, sources[j]!] as const);
    }),
  );
  return STICKERS.map((sticker) =>
    STICKERS.indexOf(from.get(sticker) ?? sticker),
  );
}

/** `222`: a random state of the 2x2x2 that needs at least 4 moves, always as 11 moves of U, R and F. */
export const scramble222 = fixedLengthScrambler({
  turns: () => ({
    U: quarterTurn(TURNS.U),
    R: quarterTurn(TURNS.R),
    F: quarterTurn(TURNS.F),
  }),
  // One sticker of each corner.
  views: [
    [0, 3, 6, 9],
    [12, 15, 18],
  ],
  // Every state can be solved in 11 moves, and also has a scramble of exactly 11.
  length: 11,
  // WCA Regulation 4b3.
  minimum: 4,
});
