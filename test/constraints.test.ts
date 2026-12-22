import { describe, expect, test } from "bun:test";
import * as cubeKit from "../src/index";
import {
  scramble,
  scramblers,
  type PieceSelection,
  type ScrambleType,
} from "../src/index";
import {
  drawsFor,
  FACE_TURNS,
  hasRedundantTurn,
  scripted,
  seeded,
} from "./helpers";
import {
  apply,
  fingerprint,
  PIECE_NAMES,
  pieces,
  SOLVED,
  type Cube,
} from "./simulator";

const CORNERS = PIECE_NAMES.corner;
const EDGES = PIECE_NAMES.edge;
const U_CORNERS = CORNERS.slice(0, 4);
const U_EDGES = EDGES.slice(0, 4);
const MIDDLE_EDGES = EDGES.slice(8);

type Placed = Record<string, { piece: string; orientation: number }>;

/** What is in every position, by name. */
const placed = (cube: Cube): Placed =>
  Object.fromEntries(
    (["corner", "edge"] as const).flatMap((kind) =>
      pieces(cube, kind).map(({ piece, orientation }, i) => [
        PIECE_NAMES[kind][i]!,
        { piece: PIECE_NAMES[kind][piece]!, orientation },
      ]),
    ),
  );

/** Pieces that take each other's places, each with this many orientations. */
interface RandomPieces {
  names: readonly string[];
  orientations: number;
}

/** The U corners may only be turned as a whole, by AUF. */
function cornersAreCyclic(at: Placed): boolean {
  const order = U_CORNERS.map((name) =>
    (U_CORNERS as readonly string[]).indexOf(at[name]!.piece),
  );
  return order.every((piece, i) => piece === (order[0]! + i) % 4);
}

const oppositeEdgesArePaired = (at: Placed): boolean =>
  ["UR UL", "UL UR", "UF UB", "UB UF"].includes(
    `${at.UF!.piece} ${at.UB!.piece}`,
  );

/** The state each type promises: what is random, and any relation between those pieces. The rest is solved. */
const STATES = {
  "333fm": {
    random: [
      { names: CORNERS, orientations: 3 },
      { names: EDGES, orientations: 2 },
    ],
  },
  edges: { random: [{ names: EDGES, orientations: 2 }] },
  corners: { random: [{ names: CORNERS, orientations: 3 }] },
  f2l: {
    random: [
      { names: CORNERS, orientations: 3 },
      { names: [...U_EDGES, ...MIDDLE_EDGES], orientations: 2 },
    ],
  },
  ll: {
    random: [
      { names: U_CORNERS, orientations: 3 },
      { names: U_EDGES, orientations: 2 },
    ],
  },
  ell: {
    random: [
      { names: U_CORNERS, orientations: 1 },
      { names: U_EDGES, orientations: 2 },
    ],
    relation: cornersAreCyclic,
  },
  zzll: {
    random: [
      { names: U_CORNERS, orientations: 3 },
      { names: U_EDGES, orientations: 1 },
    ],
    relation: oppositeEdgesArePaired,
  },
  "2gll": {
    random: [
      { names: U_CORNERS, orientations: 3 },
      { names: U_EDGES, orientations: 1 },
    ],
    relation: cornersAreCyclic,
  },
  eoline: {
    random: [
      { names: CORNERS, orientations: 3 },
      {
        names: EDGES.filter((name) => name !== "DF" && name !== "DB"),
        orientations: 1,
      },
    ],
  },
  eocross: {
    random: [
      { names: CORNERS, orientations: 3 },
      { names: [...U_EDGES, ...MIDDLE_EDGES], orientations: 1 },
    ],
  },
} satisfies Partial<
  Record<
    ScrambleType,
    { random: RandomPieces[]; relation?: (at: Placed) => boolean }
  >
>;

type StateType = keyof typeof STATES;
const TYPES = Object.keys(STATES) as StateType[];

/** Whether everything that `type` promises holds. */
function matches(type: StateType, at: Placed): boolean {
  const state: { random: RandomPieces[]; relation?: (at: Placed) => boolean } =
    STATES[type];
  return (
    Object.entries(at).every(([position, { piece, orientation }]) => {
      const group = state.random.find(({ names }) => names.includes(position));
      return group
        ? group.names.includes(piece) && orientation < group.orientations
        : piece === position && orientation === 0;
    }) &&
    (state.relation?.(at) ?? true)
  );
}

/** Checks that every one of `outcomes` equally likely results turned up about equally often. */
function expectUniform(seen: Map<string, number>, outcomes: number) {
  const total = [...seen.values()].reduce((sum, count) => sum + count, 0);
  const p = 1 / outcomes;
  const tolerance = 5 * Math.sqrt(total * p * (1 - p));
  expect(seen.size).toBe(outcomes);
  for (const count of seen.values())
    expect(Math.abs(count - total * p)).toBeLessThanOrEqual(tolerance);
}

const tally = (seen: Map<string, number>, key: string) =>
  seen.set(key, (seen.get(key) ?? 0) + 1);

const SINGLE_TURNS = new Set(
  [..."URFDLB"].flatMap((face) =>
    ["", "2", "'"].map((suffix) => fingerprint(apply(face + suffix))),
  ),
);

describe.each(TYPES)("scramble('%s')", (type) => {
  test("gives the promised state, with every free piece roughly uniform", () => {
    const rng = seeded(10);
    const { random } = STATES[type];
    const positions = random.map(({ names }) =>
      names.map(() => new Map<string, number>()),
    );
    const orientations = random.map(({ names }) =>
      names.map(() => new Map<string, number>()),
    );
    for (let i = 0; i < 500; i++) {
      const moves = scramble(type, { rng });
      expect(moves).toMatch(FACE_TURNS);
      expect(hasRedundantTurn(moves)).toBe(false);
      const padding = type === "333fm" ? 6 : 0;
      expect(moves.split(" ").length).toBeWithin(2, 22 + padding);

      const cube = apply(moves);
      const at = placed(cube);
      if (!matches(type, at))
        throw new Error(`${moves} does not give a ${type} state`);
      expect(fingerprint(cube)).not.toBe(fingerprint(SOLVED));
      expect(SINGLE_TURNS).not.toContain(fingerprint(cube));
      random.forEach(({ names }, group) =>
        names.forEach((name, n) => {
          tally(positions[group]![n]!, at[name]!.piece);
          tally(orientations[group]![n]!, String(at[name]!.orientation));
        }),
      );
    }
    random.forEach((group, g) => {
      for (const seen of positions[g]!) expectUniform(seen, group.names.length);
      for (const seen of orientations[g]!)
        expectUniform(seen, group.orientations);
    });
  }, 60_000);
});

describe("scramble('333fm')", () => {
  test("starts and ends with R' U' F", () => {
    const rng = seeded(12);
    for (let i = 0; i < 100; i++)
      expect(scramble("333fm", { rng })).toMatch(/^R' U' F .+ R' U' F$/);
  });

  test("the padding is part of the random state, not added to it", () => {
    // Both types sample any cube, so from the same draws they should reach the same one.
    for (let seed = 0; seed < 20; seed++)
      expect(fingerprint(apply(scramble("333fm", { rng: seeded(seed) })))).toBe(
        fingerprint(apply(scramble("333", { rng: seeded(seed) }))),
      );
  });

  test("draws again when the whole sequence, padding included, would solve the cube", () => {
    const solved = drawsFor([...CORNERS.keys()], [...EDGES.keys()]);
    expect(scramble("333fm", { rng: scripted(solved, seeded(13)) })).toBe(
      scramble("333fm", { rng: seeded(13) }),
    );
  });
});

test("every legal state is equally likely when few match, whatever the parity", () => {
  // ell: 24 edge permutations, 8 flips, and 4 AUF of which half have the right parity. Of those 384, the
  // solved cube and the three turns of U are never given.
  const rng = seeded(14);
  const seen = new Map<string, number>();
  for (let i = 0; i < 6000; i++)
    tally(seen, fingerprint(apply(scramble("ell", { rng }))));
  expectUniform(seen, 380);
}, 60_000);

// Piece by piece these look uniform even if half of the arrangements are missing.
test.each([
  ["ll", 24, 24],
  ["ell", 4, 24],
  ["zzll", 24, 8],
  ["2gll", 4, 24],
] as const)(
  "%s arranges the U corners in all %i ways and the U edges in all %i",
  (type, cornerWays, edgeWays) => {
    const rng = seeded(20);
    const corners = new Map<string, number>();
    const edges = new Map<string, number>();
    for (let i = 0; i < 1000; i++) {
      const at = placed(apply(scramble(type, { rng })));
      tally(corners, U_CORNERS.map((name) => at[name]!.piece).join(" "));
      tally(edges, U_EDGES.map((name) => at[name]!.piece).join(" "));
    }
    expectUniform(corners, cornerWays);
    expectUniform(edges, edgeWays);
  },
);

describe("neutrality", () => {
  const inverse = (rotation: string) =>
    rotation
      .split(" ")
      .reverse()
      .map((move) =>
        /^$|2$/.test(move)
          ? move
          : move.endsWith("'")
            ? move.slice(0, -1)
            : `${move}'`,
      )
      .join(" ");
  const withY = (tilts: string[]) =>
    tilts.flatMap((tilt) => ["", "y", "y2", "y'"].map((y) => `${tilt} ${y}`));
  const ALLOWED = {
    none: [" "],
    y: withY([""]),
    yz: withY(["", "z2"]),
    full: withY(["", "z2", "z", "z'", "x", "x'"]),
  };

  // How many of the 24 rotations give a different set of states: the rest map the type's states to themselves.
  const views = {
    f2l: { none: 1, y: 1, yz: 2, full: 6 },
    ll: { none: 1, y: 1, yz: 2, full: 6 },
    ell: { none: 1, y: 1, yz: 2, full: 6 },
    zzll: { none: 1, y: 1, yz: 2, full: 6 },
    "2gll": { none: 1, y: 1, yz: 2, full: 6 },
    // Here a quarter turn also moves the line, or the axis that defines edge orientation.
    eoline: { none: 1, y: 2, yz: 4, full: 12 },
    eocross: { none: 1, y: 2, yz: 4, full: 12 },
  } as const;

  const cases = (Object.keys(views) as (keyof typeof views)[]).flatMap((type) =>
    (["none", "y", "yz", "full"] as const).map(
      (neutrality) => [type, neutrality] as const,
    ),
  );

  test.each(cases)(
    "%s with '%s' uses every allowed rotation equally and no others",
    (type, neutrality) => {
      const rng = seeded(15);
      const expected = 20;
      const samples = expected * views[type][neutrality];
      const allowed = ALLOWED[neutrality];
      const hits = new Map(allowed.map((rotation) => [rotation, 0]));
      for (let i = 0; i < samples; i++) {
        const moves = scramble(type, { rng, neutrality });
        const fitting = allowed.filter((rotation) =>
          matches(
            type,
            placed(apply(`${rotation} ${moves} ${inverse(rotation)}`)),
          ),
        );
        if (fitting.length === 0)
          throw new Error(`${moves} is not a ${type} state on allowed colours`);
        for (const rotation of fitting) tally(hits, rotation);
      }
      // Loose enough for so few samples, but an unused rotation gives 0 and one used twice as often gives 40.
      for (const count of hits.values())
        expect(count).toBeWithin(expected * 0.4, expected * 1.8);
    },
  );

  test("defaults to 'none'", () => {
    expect(scramble("f2l", { rng: seeded(16) })).toBe(
      scramble("f2l", { rng: seeded(16), neutrality: "none" }),
    );
  });

  test("an unknown value throws, listing the valid ones", () => {
    for (const bad of ["x", "toString", 4, null]) {
      expect(() =>
        // @ts-expect-error also rejected at compile time
        scramble("f2l", { neutrality: bad }),
      ).toThrow(/neutrality.*none, y, yz, full/);
    }
  });
});

describe("scramble('333custom')", () => {
  const selections: [states: number, pieces: PieceSelection][] = [
    // Only edges or only corners move, so only even permutations are legal.
    [11, { permute: ["UF", "UL", "DB", "FR"] }],
    [11, { permute: ["URF", "ULB", "DFR", "DRB"] }],
    // Both move, so the parities have to agree.
    [1, { permute: ["UF", "DB", "URF", "DBL"] }],
    [5, { permute: ["UF", "DB", "BL", "URF", "DBL"] }],
    [5, { permute: ["UF", "DB", "URF", "DBL", "UBR"] }],
    [8, { orient: ["URF", "DBL", "DRB"] }],
    [3, { orient: ["UF", "DB", "BR"] }],
    // Orientation goes with the piece, not with the position it was in.
    [5, { permute: ["UF", "DB", "BR"], orient: ["UF", "DB"] }],
    // Swapping two edges needs two corners to swap as well, so only the twists are possible.
    [2, { permute: ["UF", "DB"], orient: ["URF", "DBL"] }],
    // Naming a piece twice changes nothing.
    [2, { permute: ["UF", "DB", "BR", "UF"], orient: [] }],
  ];

  test.each(selections)(
    "reaches exactly the %i unsolved states of %j, equally often",
    (states, selection) => {
      const { permute = [], orient = [] } = selection;
      const isIn = (names: readonly string[], name: string) =>
        names.includes(name);
      const rng = seeded(17);
      const seen = new Map<string, number>();
      for (let i = 0; i < states * 40; i++) {
        const cube = apply(scramble("333custom", { rng, pieces: selection }));
        for (const [position, there] of Object.entries(placed(cube))) {
          if (there.piece !== position)
            expect(isIn(permute, position) && isIn(permute, there.piece)).toBe(
              true,
            );
          if (there.orientation !== 0)
            expect(isIn(orient, there.piece)).toBe(true);
        }
        tally(seen, fingerprint(cube));
      }
      expect(seen).not.toContainKey(fingerprint(SOLVED));
      expectUniform(seen, states);
    },
    60_000,
  );

  test("with everything selected, samples like 333", () => {
    const all = [...CORNERS, ...EDGES];
    const pieces = { permute: all, orient: all };
    expect(scramble("333custom", { rng: seeded(18), pieces })).toBe(
      scramble("333", { rng: seeded(18) }),
    );
  });

  test.each<PieceSelection>([
    {},
    { permute: [], orient: [] },
    { permute: ["UF"] },
    { permute: ["UF", "UF", "UF"] },
    { permute: ["UF", "UB"] },
    { permute: ["URF", "UFL"] },
    { permute: ["UF", "UB", "URF"] },
    { orient: ["UF"] },
    { orient: ["URF", "URF"] },
    { orient: ["UF", "URF"] },
    { permute: ["UF", "UB"], orient: ["UF", "URF"] },
  ])("throws for %j, which only allows the solved state", (pieces) => {
    expect(() => scramble("333custom", { pieces })).toThrow(
      /only allow the solved/,
    );
  });

  test("throws for a missing or malformed selection", () => {
    // @ts-expect-error `pieces` is required
    expect(() => scramble("333custom")).toThrow(/pieces/);
    // @ts-expect-error `pieces` is required
    expect(() => scramble("333custom", {})).toThrow(/pieces/);
    expect(() =>
      // @ts-expect-error not a piece name
      scramble("333custom", { pieces: { orient: ["UF", "FU"] } }),
    ).toThrow(/"FU".*UF/);
    expect(() =>
      // @ts-expect-error misspelt key
      scramble("333custom", { pieces: { permutes: ["UF", "UB"] } }),
    ).toThrow(/"permutes"/);
  });
});

describe("options", () => {
  test("neutrality is only accepted by types with a solved step to recolour", () => {
    const neutral = Object.keys(scramblers).filter((type) => {
      try {
        // Deliberately bypasses the types, which the next test checks.
        const options: object = { neutrality: "full", rng: seeded(19) };
        scramble(type as ScrambleType, options);
        return true;
      } catch (error) {
        const reason = String(error);
        expect(reason).toMatch(/neutrality|pieces|length/);
        return false;
      }
    });
    expect(neutral.sort()).toEqual(
      [
        ...["2gll", "ell", "eocross", "eoline", "f2l", "ll", "zzll"],
        ...["oll", "pll", "coll", "cll", "cmll"],
        ...["lsll2", "zbls", "eols", "wvls", "vls"],
        ...["sbrx", "lse", "mt3qb", "mteole"],
        ...["mttdr", "mt6cp", "mtl5ep", "mtcdrll"],
      ].sort(),
    );
  });

  test("options of other types are rejected, at compile time and at run time", () => {
    const pieces = { orient: ["UF", "UB"] } as const;
    // @ts-expect-error 333 looks the same on every colour
    expect(() => scramble("333", { neutrality: "y" })).toThrow(/"neutrality"/);
    expect(() =>
      // @ts-expect-error a custom selection names its pieces
      scramble("333custom", { pieces, neutrality: "y" }),
    ).toThrow(/"neutrality"/);
    // @ts-expect-error only 333custom has pieces
    expect(() => scramble("f2l", { pieces })).toThrow(/"pieces"/);
    // @ts-expect-error only 333custom has pieces
    expect(() => scramble("edges", { pieces })).toThrow(/"pieces"/);
  });

  test("a random source that never varies throws instead of hanging", () => {
    const pieces: PieceSelection = { orient: ["UF", "UB"] };
    expect(() => scramble("333custom", { pieces, rng: () => 0 })).toThrow(
      /rng/,
    );
  });
});

test("each type has a named function and an entry in the record", () => {
  const named = {
    "333": cubeKit.scramble333,
    "333fm": cubeKit.scramble333fm,
    "333custom": cubeKit.scramble333custom,
    edges: cubeKit.scrambleEdges,
    corners: cubeKit.scrambleCorners,
    f2l: cubeKit.scrambleF2l,
    ll: cubeKit.scrambleLl,
    ell: cubeKit.scrambleEll,
    zzll: cubeKit.scrambleZzll,
    "2gll": cubeKit.scramble2gll,
    eoline: cubeKit.scrambleEoline,
    eocross: cubeKit.scrambleEocross,
    sbrx: cubeKit.scrambleSbrx,
    lse: cubeKit.scrambleLse,
    mt3qb: cubeKit.scrambleMt3qb,
    mteole: cubeKit.scrambleMteole,
    mttdr: cubeKit.scrambleMttdr,
    mt6cp: cubeKit.scrambleMt6cp,
    mtl5ep: cubeKit.scrambleMtl5ep,
    mtcdrll: cubeKit.scrambleMtcdrll,
    oll: cubeKit.scrambleOll,
    pll: cubeKit.scramblePll,
    coll: cubeKit.scrambleColl,
    cll: cubeKit.scrambleCll,
    cmll: cubeKit.scrambleCmll,
    lsll2: cubeKit.scrambleLsll2,
    zbls: cubeKit.scrambleZbls,
    eols: cubeKit.scrambleEols,
    wvls: cubeKit.scrambleWvls,
    vls: cubeKit.scrambleVls,
    easyc: cubeKit.scrambleEasyc,
    easyxc: cubeKit.scrambleEasyxc,
  } satisfies Record<ScrambleType, unknown>;
  expect(Object.keys(scramblers).sort()).toEqual(Object.keys(named).sort());
  for (const type of Object.keys(scramblers) as ScrambleType[])
    expect(scramblers[type].scramble).toBe(named[type]);
});
