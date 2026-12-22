import { randomCube, type Constraints, type RandomPieces } from "./constraints";
import {
  MAX_CROSS_LENGTH,
  MAX_XCROSS_LENGTH,
  randomEasyCross,
  randomEasyXcross,
} from "./cross";
import {
  equalCubes,
  invertCube,
  multiplyCubes,
  SOLVED,
  type Cube,
} from "./cube";
import { cryptoRng, randomInt, type Rng } from "./random";
import { FACES, generate } from "./solver";
import { getTables } from "./tables";

/** Options every scramble type accepts. */
export interface ScrambleOptions {
  /** Random source returning a number in [0, 1). Defaults to `crypto.getRandomValues`. */
  rng?: Rng;
}

/**
 * Whether the cube is solved or one face turn away, which is too easy to be a scramble. This has to look at
 * the cube because the solver takes the first sequence it finds: for a U2 it can return ten moves.
 */
const isTrivial = (cube: Cube): boolean =>
  [SOLVED, ...getTables().moveCubes].some((easy) => equalCubes(easy, cube));

/** More than any working random source needs: the most restrictive types are trivial half of the time. */
const MAX_DRAWS = 1000;

/** A cube from `draw`, drawing again while it is trivial. */
function drawCube(draw: (rng: Rng) => Cube, rng: Rng): Cube {
  for (let i = 0; i < MAX_DRAWS; i++) {
    const cube = draw(rng);
    if (!isTrivial(cube)) return cube;
  }
  throw new Error(
    `Drew ${MAX_DRAWS} solved cubes in a row; is rng returning random numbers?`,
  );
}

/** Throws if a value is given under any key that isn't in `known`. */
function checkKeys(value: object, known: readonly string[]): void {
  const unknown = Object.entries(value).find(
    ([key, given]) => given !== undefined && !known.includes(key),
  );
  if (unknown)
    throw new Error(
      `Unsupported option "${unknown[0]}". Supported here: ${known.join(", ")}`,
    );
}

/** The four turns about the vertical axis, as the faces that U R F D L B become. */
const Y_TURNS = ["URFDLB", "UFLDBR", "ULBDRF", "UBRDFL"];

/** Renames the face at the start of each move as if the whole cube had been turned first. */
const recolour = (moves: readonly string[], rotation: string): string[] =>
  moves.map(
    (move) => rotation.charAt(FACES.indexOf(move.charAt(0))) + move.slice(1),
  );

/** Each tilt, preceded by each turn about the vertical axis. */
const withYTurns = (tilts: readonly string[]): string[] =>
  tilts.flatMap((tilt) =>
    Y_TURNS.map((turn) => recolour([...turn], tilt).join("")),
  );

const ROTATIONS = {
  none: ["URFDLB"],
  y: Y_TURNS,
  yz: withYTurns(["URFDLB", "DLFURB"]),
  full: withYTurns([
    "URFDLB",
    "DLFURB",
    "RDFLUB",
    "LUFRDB",
    "BRUFLD",
    "FRDBLU",
  ]),
} as const;

/**
 * Which rotations of the practice state are equally likely: only the standard one (`none`), the 4 about the
 * vertical axis (`y`), those and the same upside down (`yz`, 8), or all 24 (`full`).
 */
export type Neutrality = keyof typeof ROTATIONS;

/** Options of the types that practise a step, whose solved pieces could be on any colour. */
export interface NeutralOptions extends ScrambleOptions {
  /** Defaults to `none`: the cross colour on D. */
  neutrality?: Neutrality;
}

/** The scrambler of a type that isn't tied to a colour, or would look the same on every one. */
const fixedScrambler =
  (constraints: Constraints) =>
  (options: ScrambleOptions = {}): string => {
    checkKeys(options, ["rng"]);
    const { rng = cryptoRng } = options;
    return generate(drawCube((r) => randomCube(r, constraints), rng)).join(" ");
  };

/** The scrambler of a practice step, which can be put on random colours. */
const neutralScrambler =
  (draw: (rng: Rng) => Cube) =>
  (options: NeutralOptions = {}): string => {
    checkKeys(options, ["rng", "neutrality"]);
    const { rng = cryptoRng, neutrality = "none" } = options;
    if (!Object.hasOwn(ROTATIONS, neutrality))
      throw new Error(
        `Unknown neutrality "${neutrality}". Use one of: ${Object.keys(ROTATIONS).join(", ")}`,
      );
    const moves = generate(drawCube(draw, rng));
    const rotations = ROTATIONS[neutrality];
    return recolour(moves, rotations[randomInt(rng, rotations.length)]!).join(
      " ",
    );
  };

// Corners and edges are numbered as in `Orbit`: the U layer comes first.
const ALL_CORNERS = SOLVED.corners.perm;
const ALL_EDGES = SOLVED.edges.perm;
const U_LAYER = [0, 1, 2, 3];
const NON_CROSS_EDGES = [0, 1, 2, 3, 8, 9, 10, 11];
const NON_LINE_EDGES = [0, 1, 2, 3, 4, 6, 8, 9, 10, 11];

/** Random in both position and orientation. */
const free = (pieces: readonly number[]): RandomPieces => ({
  permute: pieces,
  orient: pieces,
});

const EVERYTHING: Constraints = {
  corners: free(ALL_CORNERS),
  edges: free(ALL_EDGES),
};

/** `333`: a uniformly random legal cube. */
export const scramble333 = fixedScrambler(EVERYTHING);

/** `edges`: all edges random, corners solved. */
export const scrambleEdges = fixedScrambler({ edges: free(ALL_EDGES) });

/** `corners`: all corners random, edges solved. */
export const scrambleCorners = fixedScrambler({ corners: free(ALL_CORNERS) });

/** `333fm`: a uniformly random legal cube, by a scramble that starts and ends with `R' U' F`. */
export function scramble333fm(options: ScrambleOptions = {}): string {
  checkKeys(options, ["rng"]);
  const { rng = cryptoRng } = options;
  const cube = drawCube((r) => randomCube(r, EVERYTHING), rng);
  // R', U' and F, by their move numbers.
  const padding = [5, 2, 6]
    .map((move) => getTables().moveCubes[move]!)
    .reduce((a, b) => multiplyCubes(a, b));
  const undo = invertCube(padding);
  const middle = generate(multiplyCubes(multiplyCubes(undo, cube), undo), {
    // Not only F and R themselves: in F B F' the outer turns would cancel too.
    avoidFirst: "FB",
    avoidLast: "RL",
  });
  return ["R' U' F", ...middle, "R' U' F"].join(" ");
}

const CORNER_NAMES = [
  ...(["URF", "UFL", "ULB", "UBR"] as const),
  ...(["DFR", "DLF", "DBL", "DRB"] as const),
];
const EDGE_NAMES = [
  ...(["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB"] as const),
  ...(["FR", "FL", "BL", "BR"] as const),
];

/** A corner or edge, named by the faces it belongs to. */
export type PieceName =
  (typeof CORNER_NAMES)[number] | (typeof EDGE_NAMES)[number];

/** The pieces `333custom` randomises. All others stay solved. */
export interface PieceSelection {
  /** Pieces that trade places at random: corners with corners, edges with edges. */
  permute?: readonly PieceName[];
  /** Pieces that are twisted or flipped at random, wherever they end up. */
  orient?: readonly PieceName[];
}

export interface CustomOptions extends ScrambleOptions {
  pieces: PieceSelection;
}

/**
 * `333custom`: only the selected pieces are random.
 *
 * @throws if the selection only allows the solved cube, such as a single flipped edge.
 */
export function scramble333custom(options: CustomOptions): string {
  // Callers without type checking, or that choose the type at run time, can leave these out.
  const { rng = cryptoRng, pieces }: Partial<CustomOptions> = options ?? {};
  checkKeys(options ?? {}, ["rng", "pieces"]);
  if (!pieces)
    throw new Error("333custom needs the option pieces: { permute, orient }");
  checkKeys(pieces, ["permute", "orient"]);

  const { permute = [], orient = [] } = pieces;
  const names: readonly string[] = [...CORNER_NAMES, ...EDGE_NAMES];
  const unknown = [...permute, ...orient].find((name) => !names.includes(name));
  if (unknown !== undefined)
    throw new Error(
      `Unknown piece "${unknown}". Known pieces: ${names.join(", ")}`,
    );

  const select = (kind: readonly PieceName[]) => {
    const numbersOf = (selected: readonly PieceName[]) =>
      kind.flatMap((name, i) => (selected.includes(name) ? [i] : []));
    return { permute: numbersOf(permute), orient: numbersOf(orient) };
  };
  const corners = select(CORNER_NAMES);
  const edges = select(EDGE_NAMES);
  const canChange =
    // Legal cubes never have a lone twist, flip or swap, but can have one swap of each kind.
    corners.orient.length > 1 ||
    edges.orient.length > 1 ||
    corners.permute.length > 2 ||
    edges.permute.length > 2 ||
    (corners.permute.length === 2 && edges.permute.length === 2);
  if (!canChange)
    throw new Error("These pieces only allow the solved cube; select more");

  return generate(drawCube((r) => randomCube(r, { corners, edges }), rng)).join(
    " ",
  );
}

/** `f2l`: cross solved, everything else random. */
export const scrambleF2l = neutralScrambler((rng) =>
  randomCube(rng, { corners: free(ALL_CORNERS), edges: free(NON_CROSS_EDGES) }),
);

/** `ll`: only the last layer is random. */
export const scrambleLl = neutralScrambler((rng) =>
  randomCube(rng, { corners: free(U_LAYER), edges: free(U_LAYER) }),
);

/** `ell`: only the last-layer edges are random, up to AUF. */
export const scrambleEll = neutralScrambler((rng) =>
  randomCube(rng, { edges: free(U_LAYER), auf: true }),
);

/** The edges UF and UB swapped. On its own this isn't a legal cube. */
const SWAPPED_UF_UB: Cube = {
  corners: SOLVED.corners,
  edges: {
    perm: [0, 3, 2, 1, 4, 5, 6, 7, 8, 9, 10, 11],
    ori: SOLVED.edges.ori,
  },
};

/** `zzll`: last-layer edges oriented, with each edge opposite the right one; last-layer corners random. */
export const scrambleZzll = neutralScrambler((rng) =>
  randomCube(rng, {
    start: randomInt(rng, 2) === 0 ? SOLVED : SWAPPED_UF_UB,
    corners: free(U_LAYER),
    auf: true,
  }),
);

/** `2gll`: last-layer edges oriented but permuted, corners permuted correctly but twisted, up to AUF. */
export const scramble2gll = neutralScrambler((rng) =>
  randomCube(rng, {
    corners: { orient: U_LAYER },
    edges: { permute: U_LAYER },
    auf: true,
  }),
);

/** `eoline`: all edges oriented, DF and DB solved, everything else random. */
export const scrambleEoline = neutralScrambler((rng) =>
  randomCube(rng, {
    corners: free(ALL_CORNERS),
    edges: { permute: NON_LINE_EDGES },
  }),
);

/** `eocross`: all edges oriented, cross solved, everything else random. */
export const scrambleEocross = neutralScrambler((rng) =>
  randomCube(rng, {
    corners: free(ALL_CORNERS),
    edges: { permute: NON_CROSS_EDGES },
  }),
);

export interface LengthOptions extends NeutralOptions {
  /** The most face turns the easy part may need. */
  length: number;
}

/** The scrambler of a step that can be solved in at most `length` moves, up to `max`. */
const easyScrambler =
  (max: number, draw: (rng: Rng, length: number) => Cube) =>
  (options: LengthOptions): string => {
    // Callers without type checking, or that choose the type at run time, can leave these out.
    const { length, ...rest }: Partial<LengthOptions> = options ?? {};
    checkKeys(rest, ["rng", "neutrality", "length"]);
    if (
      length === undefined ||
      !Number.isInteger(length) ||
      length < 0 ||
      length > max
    )
      throw new Error(
        `length must be a whole number from 0 to ${max}, got ${length}`,
      );
    return neutralScrambler((rng) => draw(rng, length))(rest);
  };

/** `easyc`: random, given that the cross can be solved in at most `length` moves (0 to 8). */
export const scrambleEasyc = easyScrambler(MAX_CROSS_LENGTH, randomEasyCross);

/** `easyxc`: random, given that the cross and any one F2L pair can be solved in at most `length` moves (0 to 10). */
export const scrambleEasyxc = easyScrambler(
  MAX_XCROSS_LENGTH,
  randomEasyXcross,
);

/** Every scramble type, keyed by name. */
export const scramblers = {
  "333": { scramble: scramble333 },
  "333fm": { scramble: scramble333fm },
  "333custom": { scramble: scramble333custom },
  edges: { scramble: scrambleEdges },
  corners: { scramble: scrambleCorners },
  f2l: { scramble: scrambleF2l },
  ll: { scramble: scrambleLl },
  ell: { scramble: scrambleEll },
  zzll: { scramble: scrambleZzll },
  "2gll": { scramble: scramble2gll },
  eoline: { scramble: scrambleEoline },
  eocross: { scramble: scrambleEocross },
  easyc: { scramble: scrambleEasyc },
  easyxc: { scramble: scrambleEasyxc },
} as const;

export type ScrambleType = keyof typeof scramblers;

/** The arguments of each type's scrambler. */
type Arguments = {
  [T in ScrambleType]: Parameters<(typeof scramblers)[T]["scramble"]>;
};

/** The options accepted by one scramble type. */
export type OptionsFor<T extends ScrambleType> = NonNullable<Arguments[T][0]>;

/**
 * Returns a scramble in WCA notation. Applying it to a solved cube gives the practice state.
 *
 * @throws if `type` is unknown or an option is invalid.
 */
export function scramble<T extends ScrambleType>(
  type: T,
  ...options: Arguments[T]
): string {
  if (!Object.hasOwn(scramblers, type)) {
    throw new Error(
      `Unknown scramble type "${type}". Known types: ${Object.keys(scramblers).join(", ")}`,
    );
  }
  // Typed per key, so that TypeScript can match the options to the scrambler.
  const byType: {
    readonly [K in ScrambleType]: {
      scramble(...options: Arguments[K]): string;
    };
  } = scramblers;
  return byType[type].scramble(...options);
}
