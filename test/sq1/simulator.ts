/**
 * A Square-1 as wedges in space. Shares no code with the package.
 *
 * Angles are in degrees, counter-clockwise as seen from above, with the right at 0 and the front at 270. A piece
 * fills its layer from `start` to `start + width`.
 */
export const PIECES = [
  ...["UFL", "UBL", "UBR", "UFR"], // clockwise from above
  ...["DFR", "DBR", "DBL", "DFL"], // clockwise from below
  ...["UL", "UB", "UR", "UF"],
  ...["DR", "DB", "DL", "DF"],
] as const;

export interface Puzzle {
  /** For each of `PIECES`. */
  readonly places: readonly { readonly top: boolean; readonly start: number }[];
  /** Whether the right half of the middle layer is upside down. */
  readonly flipped: boolean;
}

const mod360 = (angle: number) => ((angle % 360) + 360) % 360;
export const isCorner = (piece: number) => PIECES[piece]!.length === 3;
const widthOf = (piece: number) => (isCorner(piece) ? 60 : 30);

const SIDES = { R: 0, B: 90, L: 180, F: 270 };
const CORNERS = { BR: 45, BL: 135, FL: 225, FR: 315 };
const CENTRES: Record<string, number> = { ...SIDES, ...CORNERS };

export const SOLVED: Puzzle = {
  places: PIECES.map((name, piece) => ({
    top: name.startsWith("U"),
    start: mod360(CENTRES[name.slice(1)]! - widthOf(piece) / 2),
  })),
  flipped: false,
};

/** The cut runs from between UFL and UF at the front to between UB and UBR at the back. */
const CUT = 255;

/** How far past the cut a piece starts, going counter-clockwise: less than 180 is the right half. */
const pastCut = (start: number) => mod360(start - CUT);

/** The pieces of the top and then of the bottom, each clockwise as seen when facing it, from the front of the cut. */
export const orderOf = ({ places }: Puzzle): number[] =>
  places
    .map(({ top, start }, piece) => ({
      piece,
      at: top
        ? mod360(CUT - start - widthOf(piece))
        : 360 + mod360(start - CUT),
    }))
    .sort((a, b) => a.at - b.at)
    .map(({ piece }) => piece);

export const canSlash = ({ places }: Puzzle): boolean =>
  places.every(
    ({ start }, piece) => (pastCut(start) % 180) + widthOf(piece) <= 180,
  );

/** Turns the right half by 180 degrees about the horizontal axis at right angles to the cut. */
export function slash(puzzle: Puzzle): Puzzle {
  if (!canSlash(puzzle)) throw new Error("A corner is in the way of /");
  const axis = CUT + 90;
  return {
    places: puzzle.places.map((place, piece) =>
      pastCut(place.start) < 180
        ? {
            top: !place.top,
            // Reflects the angles in the axis, so that the end becomes the start.
            start: mod360(2 * axis - place.start - widthOf(piece)),
          }
        : place,
    ),
    flipped: !puzzle.flipped,
  };
}

/** Turns the top and bottom, each clockwise as seen when facing it. */
export const turn = (
  { places, flipped }: Puzzle,
  x: number,
  y: number,
): Puzzle => ({
  places: places.map(({ top, start }) => ({
    top,
    start: mod360(top ? start - 30 * x : start + 30 * y),
  })),
  flipped,
});

export const apply = (scramble: string, puzzle = SOLVED): Puzzle =>
  scramble.split(" ").reduce((now, move) => {
    if (move === "/") return slash(now);
    const [, x, y] = /^\((-?\d+),(-?\d+)\)$/.exec(move)!;
    return turn(now, Number(x), Number(y));
  }, puzzle);

export const keyOf = ({ places, flipped }: Puzzle): string =>
  places.map(({ top, start }) => (top ? start : start + 360)).join() + flipped;

const AMOUNTS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

/** Every turn after which `/` is possible, except none at all. */
export function turnsFrom(puzzle: Puzzle): [x: number, y: number][] {
  const layer = (top: boolean) => {
    // A corner of the other layer can't be in the way if only this layer's are looked at.
    const corners = puzzle.places.filter(
      (place, piece) => place.top === top && isCorner(piece),
    );
    return AMOUNTS.filter((n) =>
      corners.every(
        ({ start }) => pastCut(start + (top ? -30 : 30) * n) % 180 <= 120,
      ),
    );
  };
  const ys = layer(false);
  return layer(true)
    .flatMap((x) => ys.map((y): [number, number] => [x, y]))
    .filter(([x, y]) => x !== 0 || y !== 0);
}

/** Every state at most `moves` moves away in which `/` is possible, a turn of both layers being one move. */
export function within(from: Puzzle, moves: number): Set<string> {
  const seen = new Set([keyOf(from)]);
  let frontier = [from];
  for (let i = 0; i < moves; i++) {
    const reached: Puzzle[] = [];
    for (const puzzle of frontier)
      for (const next of [
        slash(puzzle),
        ...turnsFrom(puzzle).map(([x, y]) => turn(puzzle, x, y)),
      ]) {
        const key = keyOf(next);
        if (seen.has(key)) continue;
        seen.add(key);
        reached.push(next);
      }
    frontier = reached;
  }
  return seen;
}
