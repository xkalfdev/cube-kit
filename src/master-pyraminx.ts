/** The Master Pyraminx. Everything exported here is public. */
import { phasedScrambler } from "./phases";
import { randomTips } from "./random-moves";
import { add, scale, turnOf, type Vector } from "./vectors";

/** The corners by the letters of their moves, held as a Pyraminx. */
const CORNERS: Readonly<Record<string, Vector>> = {
  U: [0, 1, 0],
  L: [-Math.sqrt(2 / 3), -1 / 3, Math.SQRT2 / 3],
  R: [Math.sqrt(2 / 3), -1 / 3, Math.SQRT2 / 3],
  B: [0, -1 / 3, (-2 * Math.SQRT2) / 3],
};

/**
 * The stickers without the tips, each as the corner opposite its face, and how many layers it is from the sides of that
 * face, towards each of the others:
 * - `U RRB` is a wing: the piece between R and B that is next to R.
 * - `U RLB` is the middle of the face.
 * - `U RR` is the piece right below the tip of R.
 * - `U RB` is the edge in the middle between R and B.
 */
const STICKERS = Object.keys(CORNERS).flatMap((opposite) => {
  const [a = "", b = "", c = ""] = Object.keys(CORNERS).filter(
    (corner) => corner !== opposite,
  );
  return [
    ...[a + a + b, a + a + c, b + b + a, b + b + c, c + c + a, c + c + b],
    ...[a + b + c, a + a, b + b, c + c, a + b, a + c, b + c],
  ].map((towards) => `${opposite} ${towards}`);
});
const POINTS = STICKERS.map((sticker) => {
  const [opposite = "", towards = ""] = sticker.split(" ");
  return add(
    scale(CORNERS[opposite]!, towards.length === 3 ? -1 / 3 : -2 / 3),
    ...[...towards].map((corner) => CORNERS[corner]!),
  );
});

/** Stickers by the corner opposite, and where they are. The order of the letters of the latter doesn't matter. */
const stickers = (names: string) => {
  const sorted = (name: string) => [...name].sort().join("");
  const words = names.split(" ");
  return words.flatMap((opposite, i) =>
    i % 2 === 0
      ? [
          STICKERS.findIndex(
            (name) =>
              name.startsWith(opposite) &&
              sorted(name.slice(2)) === sorted(words[i + 1]!),
          ),
        ]
      : [],
  );
};

/**
 * One sticker of each wing but the one that the first phase solves. The other sticker of a wing never gets to these
 * places.
 */
const WINGS = stickers(
  "U RRB L URR R UBB B LRR B ULL R UUL R LLB B UUR U LBB U LLR L UUB",
);
/** One sticker of each edge but the one between R and B, chosen so that the first phase can orient them all. */
const EDGES = stickers("U LB L UB R UL B LR B UR");
const MIDDLES = stickers("U LRB L URB");
/** One sticker of each piece below a tip. They only turn in place. */
const BELOW_TIPS = stickers("U RR U LL L UU");

/**
 * `mpyram`: a random state of the Master Pyraminx that needs at least 2 moves, tips included. The moves of the tips
 * come last.
 */
export const scrambleMpyram = phasedScrambler({
  // Along the axis, the cuts are at 0 and 4 / 3, and the corner is at 4.
  turns: () =>
    Object.fromEntries(
      Object.entries(CORNERS).flatMap(([name, corner]) => [
        [name, turnOf(POINTS, corner, 1 / 3, 4 / 3)],
        [`${name}w`, turnOf(POINTS, corner, 1 / 3, 0)],
      ]),
    ),
  phases: () => [
    // What the moves of the next phase leave alone: the edge between R and B, a wing next to it, how the other edges
    // are flipped, and the piece below the tip of B.
    {
      moves: ["U", "L", "R", "B", "Uw", "Lw", "Rw", "Bw"],
      tables: [
        [[...stickers("U RB L RB"), EDGES], stickers("U RBB L RBB U BB L BB")],
      ],
    },
    {
      moves: ["U", "Uw", "L", "Lw", "R"],
      tables: [
        [WINGS.slice(0, 4), [...EDGES.slice(0, 3), ...MIDDLES]],
        [WINGS.slice(4, 8), [...EDGES.slice(0, 3), ...MIDDLES]],
        [WINGS.slice(7), [...MIDDLES, ...BELOW_TIPS]],
      ],
    },
  ],
  ways: 100,
  ending: randomTips,
});
