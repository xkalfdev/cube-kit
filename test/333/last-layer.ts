/**
 * Works on last layers in the format of case diagrams. Which sticker goes where is read off the simulator, so
 * that nothing here depends on how the package numbers, groups or draws the cases.
 */
import { apply, colourAt, SOLVED, type Cube } from "./simulator";

type Position = [x: number, y: number, z: number];

/** Where each sticker of a diagram is on a cube, and the face it is on. */
const PLACES: readonly (readonly [Position, face: string])[] = [
  ...[-1, 0, 1].flatMap((z) =>
    [-1, 0, 1].map((x) => [[x, 1, z] as Position, "U"] as const),
  ),
  // Left to right as seen when facing each side.
  ...[-1, 0, 1].map((x) => [[x, 1, 1] as Position, "F"] as const),
  ...[1, 0, -1].map((z) => [[1, 1, z] as Position, "R"] as const),
  ...[1, 0, -1].map((x) => [[x, 1, -1] as Position, "B"] as const),
  ...[-1, 0, 1].map((z) => [[-1, 1, z] as Position, "L"] as const),
];

/** A solved cube turned over sideways swaps U with D and R with L. */
export const TURNED_OVER: Record<string, string> = {
  ...{ U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" },
};

/** The U layer of a cube as a diagram shows it. */
export const viewOf = (cube: Cube): string =>
  PLACES.map(
    ([position, face]) => TURNED_OVER[colourAt(cube, position, face)],
  ).join("");

/** For each place in a diagram, the place its sticker was in before the moves, which must not leave the layer. */
function sources(moves: string): number[] {
  // Sticker identity: the piece it is on and its colour.
  const labels = (cube: Cube) =>
    PLACES.map(([position, face]) => {
      const { piece } = cube.find(
        (sticker) => String(sticker.position) === String(position),
      )!;
      return `${piece} ${colourAt(cube, position, face)}`;
    });
  const before = labels(SOLVED);
  return labels(apply(moves)).map((label) => before.indexOf(label));
}

/** The effect of a last-layer algorithm on a diagram, without simulating a whole cube each time. */
export function viewMove(moves: string): (view: string) => string {
  const from = sources(moves);
  return (view) => from.map((place) => view.charAt(place)).join("");
}

export const turnU = viewMove("U");

/** The pieces a diagram shows, each as the places of its stickers. */
const PIECES = [...new Set(PLACES.map(([position]) => String(position)))].map(
  (piece) =>
    PLACES.flatMap(([position], i) => (String(position) === piece ? [i] : [])),
);

/**
 * The diagram if U had been turned before everything else: every last-layer piece is replaced by the next one
 * round. A piece from below, as in TTLL, stays the same.
 */
export function nextPieces(view: string): string {
  const result = [...view];
  for (const places of PIECES)
    if (places.some((place) => view.charAt(place) === "D"))
      for (const place of places) {
        const side = "FLBR".indexOf(view.charAt(place));
        if (side >= 0) result[place] = "FLBR".charAt((side + 1) % 4);
      }
  return result.join("");
}

/** Every diagram that shows the same case, by turning U before and after it. */
export function sameCase(view: string): Set<string> {
  const views = new Set<string>();
  for (let before = 0; before < 4; before++) {
    for (let after = 0; after < 4; after++) {
      views.add(view);
      view = turnU(view);
    }
    view = nextPieces(view);
  }
  return views;
}

/** Everything that the given diagram moves can reach. */
export function reachable(
  start: string,
  moves: readonly ((view: string) => string)[],
): Set<string> {
  // Items added to a set while iterating over it are visited too.
  const views = new Set([start]);
  for (const view of views) for (const move of moves) views.add(move(view));
  return views;
}
