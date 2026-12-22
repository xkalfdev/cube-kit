/** The scramble types of the 3x3x3 but those of move groups. Everything exported here is public. */
import { pickCase } from "./cases";
import {
  oll,
  pll,
  coll,
  cll,
  cmll,
  lsll2,
  eols,
  wvls,
  vls,
  zbll,
  ttll,
  type CaseOptions,
} from "./case-types";
import { free, randomCube, type Constraints } from "./constraints";
import {
  MAX_CROSS_LENGTH,
  MAX_XCROSS_LENGTH,
  randomEasyCross,
  randomEasyXcross,
} from "./cross";
import {
  ALL_CORNERS,
  ALL_EDGES,
  CORNER_NAMES,
  EDGE_NAMES,
  MIDDLE_EDGES,
  multiplyCubes,
  NON_CROSS_EDGES,
  SOLVED,
  U_LAYER,
  type Cube,
  type PieceName,
} from "./cube";
import { drawCube } from "./draw";
import { neutralScrambler, type NeutralOptions } from "./neutrality";
import { checkKeys, scrambler, type ScrambleOptions } from "../options";
import { cryptoRng, randomInt, type Rng } from "../random";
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
import { generate } from "./solver";
import { solvedBy, U_TURNS } from "./turns";
import { turnOver, ZBLL, type ZbllCaseName } from "./zbll";

export type { CaseOptions } from "./case-types";
export type { PieceName } from "./cube";
export type { Neutrality, NeutralOptions } from "./neutrality";

/** The scrambler of a type that isn't tied to a colour, or would look the same on every one. */
const fixedScrambler = (constraints: Constraints) =>
  scrambler((rng) =>
    generate(drawCube((r) => randomCube(r, constraints), rng)).join(" "),
  );

/** All but DF and DB. */
const NON_LINE_EDGES = [...U_LAYER, 4, 6, ...MIDDLE_EDGES];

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
export const scramble333fm = scrambler((rng) => {
  const cube = drawCube((r) => randomCube(r, EVERYTHING), rng);
  const padding = "R' U' F";
  const undo = solvedBy(padding);
  const middle = generate(multiplyCubes(multiplyCubes(undo, cube), undo), {
    // Not only F and R themselves: in F B F' the outer turns would cancel too.
    avoidFirst: "FB",
    avoidLast: "RL",
  });
  return [padding, ...middle, padding].join(" ");
});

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
export const scrambleOll = oll.scramble;

/** `pll`: last layer oriented, permutation follows the case, up to AUF. */
export const scramblePll = pll.scramble;

/** `coll`: U corners follow the case, U edges oriented but permuted. */
export const scrambleColl = coll.scramble;

/** `cll`: U corners follow the case, U edges random. */
export const scrambleCll = cll.scramble;

/** `cmll`: Roux blocks solved, U corners follow the case, last six edges random, plus M offset. */
export const scrambleCmll = cmll.scramble;

/** `lsll2`: three slots solved, the last pair follows the case, last layer random. */
export const scrambleLsll2 = lsll2.scramble;

/** `zbls`: the same states as `lsll2`, named for practising ZBLS. */
export const scrambleZbls = scrambleLsll2;

/** `eols`: as `lsll2`, with all edges oriented. */
export const scrambleEols = eols.scramble;

/** `wvls`: all edges oriented, the last pair joined above its slot, the other U corners twisted by the case. */
export const scrambleWvls = wvls.scramble;

/** `vls`: as `wvls`, with the other U edges flipped by the case as well. */
export const scrambleVls = vls.scramble;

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
export const scrambleZbll = zbll.scramble;

export interface Zbllx2Options extends CaseOptions<ZbllCaseName> {
  /** The cases to choose from for the D layer. Has the same default as `cases`, which is for the U layer. */
  bottomCases?: readonly ZbllCaseName[];
}

/** `zbllx2`: independent ZBLL cases on U and D, each up to AUF, with the middle layer solved. */
export function scrambleZbllx2(options: Zbllx2Options = {}): string {
  checkKeys(options, ["rng", "neutrality", "cases", "bottomCases"]);
  const { cases, bottomCases, ...rest } = options;
  const { rng = cryptoRng } = rest;
  // Outside the draw, as in `caseScrambler`.
  const top = pickCase(rng, ZBLL, cases).cube;
  const bottom = pickCase(rng, ZBLL, bottomCases, "bottomCases").cube;
  const fromAnyAngle = (r: Rng, cube: Cube) =>
    [U_TURNS[randomInt(r, 4)]!, cube, U_TURNS[randomInt(r, 4)]!].reduce(
      multiplyCubes,
    );
  return neutralScrambler((r) =>
    multiplyCubes(fromAnyAngle(r, top), turnOver(fromAnyAngle(r, bottom))),
  )(rest);
}

/** `ttll`: everything oriented, DFR in the U layer and a U corner in its slot, permuted by the case. */
export const scrambleTtll = ttll.scramble;
