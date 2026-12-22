import { at } from "./search";
import { testSmallPuzzle } from "./small-puzzles";

/** A simulator that shares nothing with the package. Pieces are named by their faces. */
const TURNS = {
  // Clockwise around each face, and for the middle layer behind it, clockwise as seen from there too.
  U: { face: ["UB UR UF UL", "UBR UFR UFL UBL"], middle: "BR FR FL BL" },
  R: { face: ["UR BR DR FR", "UFR UBR DBR DFR"], middle: "UB DB DF UF" },
  F: { face: ["UF FR DF FL", "UFL UFR DFR DFL"], middle: "UR DR DL UL" },
};
const EDGES = [..."UB UR UF UL BR FR FL BL DB DF DR DL".split(" ")];
const CORNERS = "UBR UFR UFL UBL DBR DFR DFL DBL".split(" ");
/** The places: for every edge which of three teeth points up, and then the corners. */
const PLACES = [
  ...EDGES.flatMap((e) => [`${e}0`, `${e}1`, `${e}2`]),
  ...CORNERS,
];

const moves = new Map(
  Object.entries(TURNS).flatMap(([name, { face, middle }]) => {
    const once = PLACES.map((_, i) => i);
    const bring = (from: string, to: string) =>
      (once[PLACES.indexOf(to)] = PLACES.indexOf(from));
    const [edges, corners] = face.map((cycle) => cycle.split(" "));
    const cogs = middle.split(" ");
    for (let i = 0; i < 4; i++) {
      // Half a turn of the face, whose gears keep still, and a quarter turn of the middle layer, whose gears turn.
      const [half, quarter] = [(i + 2) % 4, (i + 1) % 4];
      bring(corners![i]!, corners![half]!);
      for (let tooth = 0; tooth < 3; tooth++) {
        bring(`${edges![i]}${tooth}`, `${edges![half]}${tooth}`);
        bring(`${cogs[i]}${tooth}`, `${cogs[quarter]}${(tooth + 1) % 3}`);
      }
    }
    let times = once;
    return ["", "2", "3", "4", "5", "6", "5'", "4'", "3'", "2'", "'"].map(
      (suffix) => {
        const move = [`${name}${suffix}`, times] as const;
        times = once.map((from) => times[from]!);
        return move;
      },
    );
  }),
);

const placesOf = (pieces: string) =>
  pieces
    .split(" ")
    .flatMap((piece) =>
      PLACES.flatMap((place, i) =>
        place.replace(/\d/, "") === piece ? [i] : [],
      ),
    );
testSmallPuzzle({
  type: "gear",
  moves,
  // The corners and the edges between U and D, and the other edges.
  looks: [
    at(placesOf(`${CORNERS.join(" ")} ${TURNS.U.middle}`)),
    at(placesOf(`${TURNS.R.middle} ${TURNS.F.middle}`)),
  ],
  lengths: [7],
  // These only turn gears, so they can change places with any move and are written after U and R.
  neverFirst: ["F4", "F4'"],
  // https://www.jaapsch.net/puzzles/gearcube.htm, with any number of half turns of a face as one move.
  perDistance: [1, 33, 579, 5921, 18072, 13977, 2889],
});
