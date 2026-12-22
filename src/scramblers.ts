import { pickCase, U_TURNS, type CaseState } from "./cases";
import { free, randomCube, type Constraints } from "./constraints";
import { CLL_STATES, cllCases, COLL_STATES, collCases } from "./corner-cases";
import {
  MAX_CROSS_LENGTH,
  MAX_XCROSS_LENGTH,
  randomEasyCross,
  randomEasyXcross,
} from "./cross";
import { invertCube, multiplyCubes, SOLVED, type Cube } from "./cube";
import {
  scramble2gen,
  scramble2genl,
  scramble333drud,
  scramble3genF,
  scramble3genL,
  scrambleHalf,
  scrambleRoux,
  scrambleRrU,
} from "./move-groups";
import { checkKeys, drawCube, type ScrambleOptions } from "./options";
import { rotationLike, withOffset, type Draw } from "./offsets";
import { EOLS_STATES, eolsCases, F2L_STATES, f2lCases } from "./f2l";
import { OLL_STATES, ollCases } from "./oll";
import { PLL_STATES, pllCases } from "./pll";
import { cryptoRng, randomInt, type Rng } from "./random";
import {
  drawLse,
  drawMt3qb,
  drawMt6cp,
  drawMtcdrll,
  drawMteole,
  drawMtl5ep,
  drawMttdr,
  drawSbrx,
} from "./roux-mehta";
import { FACES, generate } from "./solver";
import { getTables } from "./tables";
import { TTLL_STATES, ttllCases } from "./ttll";
import { turnOver, ZBLL_STATES, zbllCases, type ZbllCaseName } from "./zbll";
import { VLS_STATES, vlsCases, WVLS_STATES, wvlsCases } from "./vls";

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

/**
 * The scrambler of a practice step, which can be put on random colours. With `aufOnly`, `draw` gives cubes
 * that are one U turn from solved, and they are scrambled the long way round.
 */
const neutralScrambler =
  (draw: Draw, { aufOnly = false } = {}) =>
  (options: NeutralOptions = {}): string => {
    checkKeys(options, ["rng", "neutrality"]);
    const { rng = cryptoRng, neutrality = "none" } = options;
    if (!Object.hasOwn(ROTATIONS, neutrality))
      throw new Error(
        `Unknown neutrality "${neutrality}". Use one of: ${Object.keys(ROTATIONS).join(", ")}`,
      );
    const cube = aufOnly ? draw(rng) : drawCube(draw, rng);
    if (!cube) throw new Error("An AUF-only draw always gives a cube");
    const moves = generate(cube, aufOnly ? { avoidFirst: "UD" } : {});
    const rotations = ROTATIONS[neutrality];
    const rotation = rotations[randomInt(rng, rotations.length)]!;
    const held = cube.rotateLike ? [cube.rotateLike] : [];
    return [
      ...recolour(moves, rotation),
      ...recolour(held, rotation).map(rotationLike),
    ].join(" ");
  };

/** Options of the types that practise chosen cases. */
export interface CaseOptions<Name extends string> extends NeutralOptions {
  /** The cases to choose from, by their weights. Defaults to all, except one that needs nothing but AUF. */
  cases?: readonly Name[];
}

/**
 * The scrambler of a type with cases: one of `states` from a random angle, with the pieces in `random` random
 * as well. `aufOnly` names the case that needs nothing but AUF, which only appears on request.
 * `slice` is offset at the end.
 */
const caseScrambler =
  <Name extends string>(
    states: readonly CaseState<Name>[],
    random: Constraints = {},
    aufOnly?: Name,
    slice?: "M",
  ) =>
  (options: CaseOptions<Name> = {}): string => {
    checkKeys(options, ["rng", "neutrality", "cases"]);
    const {
      cases = states.map(({ info }) => info.name).filter((n) => n !== aufOnly),
      ...rest
    } = options;
    // Outside `draw`, so that drawing again for a trivial cube doesn't favour the other cases.
    const { info, cube } = pickCase(rest.rng ?? cryptoRng, states, cases);
    if (info.name === aufOnly)
      return neutralScrambler((rng) => U_TURNS[1 + randomInt(rng, 3)]!, {
        aufOnly: true,
      })(rest);
    const draw = (rng: Rng): Cube =>
      randomCube(rng, {
        ...random,
        start: multiplyCubes(U_TURNS[randomInt(rng, 4)]!, cube),
        auf: true,
      });
    return neutralScrambler(slice ? withOffset(draw, slice) : draw)(rest);
  };

// Corners and edges are numbered as in `Orbit`: the U layer comes first.
const ALL_CORNERS = SOLVED.corners.perm;
const ALL_EDGES = SOLVED.edges.perm;
const U_LAYER = [0, 1, 2, 3];
const NON_CROSS_EDGES = [0, 1, 2, 3, 8, 9, 10, 11];
const NON_LINE_EDGES = [0, 1, 2, 3, 4, 6, 8, 9, 10, 11];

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
  if (!Array.isArray(permute) || !Array.isArray(orient))
    throw new Error("permute and orient must be lists of piece names");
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

/** `sbrx`: left 1x2x3 block solved, everything else random, plus M offset. */
export const scrambleSbrx = neutralScrambler(drawSbrx);

/** `lse`: Roux blocks solved, U corners solved up to AUF, last six edges random, plus M offset. */
export const scrambleLse = neutralScrambler(drawLse);

/** `mt3qb`: DF, DL, DB, DLF and DBL solved, everything else random, plus belt offset. */
export const scrambleMt3qb = neutralScrambler(drawMt3qb);

/** `mteole`: as `mt3qb`, with three of the four middle-layer edges solved too. */
export const scrambleMteole = neutralScrambler(drawMteole);

/** `mttdr`: as `mt3qb`, with the middle layer solved and all edges oriented; no offset. */
export const scrambleMttdr = neutralScrambler(drawMttdr);

/** `mt6cp`: as `mttdr`, with all corners oriented. */
export const scrambleMt6cp = neutralScrambler(drawMt6cp);

/** `mtl5ep`: DR and the U edges permuted, everything else solved. */
export const scrambleMtl5ep = neutralScrambler(drawMtl5ep);

/** `mtcdrll`: U corners random, DR and the U edges permuted, everything else solved. */
export const scrambleMtcdrll = neutralScrambler(drawMtcdrll);

/** `oll`: last-layer orientation follows the case, permutation random. */
export const scrambleOll = caseScrambler(OLL_STATES, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

/** `pll`: last layer oriented, permutation follows the case, up to AUF. */
export const scramblePll = caseScrambler(PLL_STATES, {}, "solved");

/** `coll`: U corners follow the case, U edges oriented but permuted. */
export const scrambleColl = caseScrambler(COLL_STATES, {
  edges: { permute: U_LAYER },
});

/** `cll`: U corners follow the case, U edges random. */
export const scrambleCll = caseScrambler(CLL_STATES, { edges: free(U_LAYER) });

/** `cmll`: Roux blocks solved, U corners follow the case, last six edges random, plus M offset. */
export const scrambleCmll = caseScrambler(
  CLL_STATES,
  { edges: free([...U_LAYER, 5, 7]) },
  undefined,
  "M",
);

/** `lsll2`: three slots solved, the last pair follows the case, last layer random. */
export const scrambleLsll2 = caseScrambler(F2L_STATES, {
  corners: free(U_LAYER),
  edges: free(U_LAYER),
});

/** `zbls`: the same states as `lsll2`, named for practising ZBLS. */
export const scrambleZbls = scrambleLsll2;

/** `eols`: as `lsll2`, with all edges oriented. */
export const scrambleEols = caseScrambler(EOLS_STATES, {
  corners: free(U_LAYER),
  edges: { permute: U_LAYER },
});

/** `wvls`: all edges oriented, the last pair joined above its slot, the other U corners twisted by the case. */
export const scrambleWvls = caseScrambler(WVLS_STATES, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

/** `vls`: as `wvls`, with the other U edges flipped by the case as well. */
export const scrambleVls = caseScrambler(VLS_STATES, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

export interface LengthOptions extends NeutralOptions {
  /** The most face turns the easy part may need. */
  length: number;
}

/** The scrambler of a step that can be solved in at most `length` moves, up to `max`. */
const easyScrambler =
  (max: number, draw: (rng: Rng, length: number) => Cube) =>
  (options: LengthOptions): string => {
    // Callers without type checking, or that choose the type at run time, can leave these out.
    checkKeys(options ?? {}, ["rng", "neutrality", "length"]);
    const { length, ...rest }: Partial<LengthOptions> = options ?? {};
    if (
      length === undefined ||
      !Number.isInteger(length) ||
      length < 0 ||
      length > max
    )
      throw new Error(
        `length must be a whole number from 0 to ${max}, got ${typeof length === "string" ? `"${length}"` : length}`,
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

/** `zbll`: last-layer edges oriented, the rest of the last layer follows the case, up to AUF. */
export const scrambleZbll = caseScrambler(ZBLL_STATES, {}, "solved");

export interface Zbllx2Options extends CaseOptions<ZbllCaseName> {
  /** The cases to choose from for the D layer. Has the same default as `cases`, which is for the U layer. */
  bottomCases?: readonly ZbllCaseName[];
}

/** `zbllx2`: independent ZBLL cases on U and D, each up to AUF, with the middle layer solved. */
export function scrambleZbllx2(options: Zbllx2Options = {}): string {
  checkKeys(options, ["rng", "neutrality", "cases", "bottomCases"]);
  const byDefault = zbllCases
    .map(({ name }) => name)
    .filter((name) => name !== "solved");
  const { cases = byDefault, bottomCases = byDefault, ...rest } = options;
  const { rng = cryptoRng } = rest;
  // Outside the draw, as in `caseScrambler`.
  const top = pickCase(rng, ZBLL_STATES, cases).cube;
  const bottom = pickCase(rng, ZBLL_STATES, bottomCases, "bottomCases").cube;
  const fromAnyAngle = (r: Rng, cube: Cube) =>
    [U_TURNS[randomInt(r, 4)]!, cube, U_TURNS[randomInt(r, 4)]!].reduce(
      multiplyCubes,
    );
  return neutralScrambler((r) =>
    multiplyCubes(fromAnyAngle(r, top), turnOver(fromAnyAngle(r, bottom))),
  )(rest);
}

/** `ttll`: everything oriented, DFR in the U layer and a U corner in its slot, permuted by the case. */
export const scrambleTtll = caseScrambler(TTLL_STATES);

/** Every scramble type, keyed by name. Types with cases list them. */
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
  sbrx: { scramble: scrambleSbrx },
  lse: { scramble: scrambleLse },
  mt3qb: { scramble: scrambleMt3qb },
  mteole: { scramble: scrambleMteole },
  mttdr: { scramble: scrambleMttdr },
  mt6cp: { scramble: scrambleMt6cp },
  mtl5ep: { scramble: scrambleMtl5ep },
  mtcdrll: { scramble: scrambleMtcdrll },
  oll: { scramble: scrambleOll, cases: ollCases },
  pll: { scramble: scramblePll, cases: pllCases },
  coll: { scramble: scrambleColl, cases: collCases },
  cll: { scramble: scrambleCll, cases: cllCases },
  cmll: { scramble: scrambleCmll, cases: cllCases },
  lsll2: { scramble: scrambleLsll2, cases: f2lCases },
  zbls: { scramble: scrambleZbls, cases: f2lCases },
  eols: { scramble: scrambleEols, cases: eolsCases },
  wvls: { scramble: scrambleWvls, cases: wvlsCases },
  vls: { scramble: scrambleVls, cases: vlsCases },
  easyc: { scramble: scrambleEasyc },
  easyxc: { scramble: scrambleEasyxc },
  "2gen": { scramble: scramble2gen },
  "2genl": { scramble: scramble2genl },
  half: { scramble: scrambleHalf },
  roux: { scramble: scrambleRoux },
  "3gen_F": { scramble: scramble3genF },
  "3gen_L": { scramble: scramble3genL },
  RrU: { scramble: scrambleRrU },
  "333drud": { scramble: scramble333drud },
  zbll: { scramble: scrambleZbll, cases: zbllCases },
  zbllx2: { scramble: scrambleZbllx2, cases: zbllCases },
  ttll: { scramble: scrambleTtll, cases: ttllCases },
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
 * `3gen_F`, `3gen_L`, `RrU` and `333drud` give a state that can be solved with the moves they are named
 * after, but the scramble itself may use any face.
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
