import { box } from "./box-simulator";
import { at } from "./search";
import { testSmallPuzzle } from "./small-puzzles";

const flat = box(3, 1, 3);
/** The places whose pieces have as many coordinates that aren't 0 as given: 2 for corners, 1 for edges. */
const flatPlaces = (wanted: number) =>
  flat.places.flatMap(({ position }, i) =>
    position.filter((n) => n !== 0).length === wanted ? [i] : [],
  );
testSmallPuzzle({
  type: "133",
  moves: new Map(["R2", "L2", "F2", "B2"].map((m) => [m, flat.apply(m)])),
  looks: [at(flatPlaces(2)), at(flatPlaces(1))],
  lengths: [8, 9],
  perDistance: [1, 4, 10, 24, 53, 64, 31, 4, 1],
});

const tall = box(2, 3, 2);
const inMiddle = tall.places.map(({ position: [, y] }) => y === 0);
testSmallPuzzle({
  type: "223",
  moves: new Map(
    ["U", "U2", "U'", "D", "D2", "D'", "R2", "F2"].map((m) => [
      m,
      tall.apply(m),
    ]),
  ),
  looks: [
    at(inMiddle.flatMap((is, i) => (is ? [] : [i]))),
    at(inMiddle.flatMap((is, i) => (is ? [i] : []))),
  ],
  lengths: [14],
  perDistance: [
    ...[1, 8, 35, 157, 678, 2527, 7442, 17088],
    ...[31568, 44704, 47216, 49792, 29024, 11104, 576],
  ],
});
