/**
 * Sticker-level simulator of cubes and boxes with any number of layers, used as a test oracle.
 *
 * It deliberately imports nothing from the package. Every sticker has the position of its piece and an outward
 * normal, and every move is a real rotation of the stickers in the turning layers.
 *
 * Axes: x points to R, y to U, z to F. The middle of the puzzle is at 0 and layers are 2 apart, so that
 * positions are whole numbers for even sizes too.
 */
type Vector = readonly [x: number, y: number, z: number];

const FACES: Record<string, Vector> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};
const ROTATIONS: Record<string, string> = { x: "R", y: "U", z: "F" };

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Rotates `v` 90 degrees clockwise as seen by someone looking at the face with outward normal `n`. */
const turnClockwise = (v: Vector, n: Vector): Vector => {
  const along = dot(v, n);
  // Rodrigues' formula at -90 degrees: v x n + n (n . v).
  return [
    v[1] * n[2] - v[2] * n[1] + n[0] * along,
    v[2] * n[0] - v[0] * n[2] + n[1] * along,
    v[0] * n[1] - v[1] * n[0] + n[2] * along,
  ];
};

/** A place on the surface where a sticker can be. */
export interface Place {
  readonly face: string;
  readonly position: Vector;
  readonly normal: Vector;
}

/** For each place, the index of the place where the sticker that is there now started. */
export type State = readonly number[];

/** A puzzle of `width` layers from L to R, `height` from D to U and `depth` from B to F. By default a cube. */
export function box(width: number, height = width, depth = width) {
  const size: Vector = [width, height, depth];
  const layersAlong = (normal: Vector) => Math.abs(dot(size, normal));
  const [xs, ys, zs] = size.map((layers) =>
    Array.from({ length: layers }, (_, i) => 2 * i - layers + 1),
  );
  const positions = xs!.flatMap((x) =>
    ys!.flatMap((y) => zs!.map((z): Vector => [x, y, z])),
  );
  const places = Object.entries(FACES).flatMap(([face, normal]) =>
    positions
      .filter((position) => dot(position, normal) === layersAlong(normal) - 1)
      .map((position): Place => ({ face, position, normal })),
  );
  // Joined into text, -0 is the same as 0.
  const keyOf = (position: Vector, normal: Vector) => `${position}/${normal}`;
  const indexOf = new Map(
    places.map(({ position, normal }, i) => [keyOf(position, normal), i]),
  );
  const solved: State = places.map((_, i) => i);

  /** Which face a move turns like, how many layers from that face in, and how far. */
  function parse(move: string) {
    const [, count, letter = "", wide, suffix] =
      /^([1-9]\d*(?=[URFDLB]w))?([URFDLBxyz])((?<=[URFDLB])w)?(2|')?$/.exec(
        move,
      ) ?? [];
    const normal = FACES[ROTATIONS[letter] ?? letter];
    if (!normal) throw new Error(`Simulator does not know the move "${move}"`);
    const all = layersAlong(normal);
    const layers = letter in ROTATIONS ? all : wide ? Number(count ?? 2) : 1;
    // Regulation 12a: a wide move turns more than one layer, but not all.
    if (wide && (layers < 2 || layers >= all))
      throw new Error(`"${move}" is no wide move with ${all} layers`);
    const quarterTurns = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;
    return { normal, layers, quarterTurns };
  }

  /** The state after `move` on a solved puzzle. */
  function turn(move: string): State {
    const { normal: axis, layers, quarterTurns } = parse(move);
    const innermost = layersAlong(axis) + 1 - 2 * layers;
    const rotate = (v: Vector) => {
      for (let i = 0; i < quarterTurns; i++) v = turnClockwise(v, axis);
      return v;
    };
    const after = [...solved];
    places.forEach(({ position, normal }, from) => {
      if (dot(position, axis) < innermost) return;
      const to = indexOf.get(keyOf(rotate(position), rotate(normal)));
      if (to === undefined)
        throw new Error(`"${move}" would change the shape of the puzzle`);
      after[to] = from;
    });
    return after;
  }
  const turns = new Map<string, State>();

  /** Applies a space-separated move sequence. Throws on anything that isn't a move of this puzzle. */
  function apply(moves: string, state: State = solved): State {
    for (const move of moves.split(" ").filter(Boolean)) {
      if (!turns.has(move)) turns.set(move, turn(move));
      state = turns.get(move)!.map((from) => state[from]!);
    }
    return state;
  }

  /** The colour in every place, as the letter of the face that has it when solved. */
  const colours = (state: State): string =>
    state.map((from) => places[from]!.face).join("");

  /** Whether every face has a single colour, however the puzzle is held. */
  function isSolved(state: State): boolean {
    const seen = new Set(
      state.map((from, to) => places[to]!.face + places[from]!.face),
    );
    return seen.size === Object.keys(FACES).length;
  }

  return { places, solved, apply, colours, isSolved };
}
