/** The 2x2x2. Its DBL corner never moves, so U, R and F reach every state. */
import { compose, groupSampler, type Perm } from "./groups";
import { redraw, scrambler } from "./options";
import type { Rng } from "./random";
import { wordSearch, type Move } from "./words";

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

/** Every state can be solved in 11 moves, and also has a scramble of exactly 11. */
const LENGTH = 11;
/** WCA Regulation 4b3: a state must need at least this many moves. */
const MINIMUM = 4;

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

function build(): (rng: Rng) => string[] {
  const moves = Object.entries(TURNS).flatMap(
    ([name, cycle], generator): Move[] => {
      const quarter = quarterTurn(cycle);
      const half = compose(quarter, quarter);
      return [
        { name, generator, perm: quarter },
        { name: `${name}2`, generator, perm: half },
        { name: `${name}'`, generator, perm: compose(half, quarter) },
      ];
    },
  );
  const sample = groupSampler(moves.map(({ perm }) => perm));
  // One sticker of each corner.
  const { ofLength, isCloserThan } = wordSearch(moves, [
    [0, 3, 6, 9],
    [12, 15, 18],
  ]);
  return (rng) => {
    const state = redraw((r) => {
      const drawn = sample(r);
      return isCloserThan(drawn, MINIMUM) ? undefined : drawn;
    }, rng);
    return ofLength(state, LENGTH, rng)!;
  };
}

let draw: ReturnType<typeof build> | undefined;

/** `222`: a random state of the 2x2x2 that needs at least 4 moves, always as 11 moves of U, R and F. */
export const scramble222 = scrambler((rng) =>
  (draw ??= build())(rng).join(" "),
);
