import { describe, expect, test } from "bun:test";
import { scramble } from "../../src/index";
import { expectUniform, seeded, tally } from "../helpers";
import {
  cornersAreCyclic,
  FACE_TURNS,
  hasRedundantTurn,
  placed,
  type Placed,
  type RandomPieces,
} from "./helpers";
import {
  apply,
  colourAt,
  fingerprint,
  PIECE_NAMES,
  SOLVED,
  type Cube,
} from "./simulator";

const U_CORNERS = ["URF", "UFL", "ULB", "UBR"];
const U_EDGES = ["UR", "UF", "UL", "UB"];
const MIDDLE_EDGES = ["FR", "FL", "BL", "BR"];
const M_EDGES = ["UF", "UB", "DF", "DB"];

const isSolved = (at: Placed, name: string) =>
  at[name]!.piece === name && at[name]!.orientation === 0;

interface State {
  /** The slice that is offset, if any. */
  slice?: "M" | "E";
  /** Pieces that must look solved as the scrambled cube is held, before the offset is undone. */
  block: readonly string[];
  /** What is random once the offset is undone. Everything else is solved. */
  random: readonly RandomPieces[];
  relation?: (at: Placed) => boolean;
}

const LEFT_BLOCK = ["DL", "FL", "BL", "DLF", "DBL"];
const RIGHT_BLOCK = ["DR", "FR", "BR", "DFR", "DRB"];
const THREE_QUARTERS = ["DF", "DL", "DB", "DLF", "DBL"];

const STATES = {
  sbrx: {
    slice: "M",
    block: LEFT_BLOCK,
    random: [
      { names: [...U_CORNERS, "DFR", "DRB"], orientations: 3 },
      { names: [...U_EDGES, "DR", "DF", "DB", "FR", "BR"], orientations: 2 },
    ],
  },
  lse: {
    slice: "M",
    block: [...LEFT_BLOCK, ...RIGHT_BLOCK],
    random: [
      { names: U_CORNERS, orientations: 1 },
      { names: ["UR", "UL", ...M_EDGES], orientations: 2 },
    ],
    relation: cornersAreCyclic,
  },
  mt3qb: {
    slice: "E",
    block: THREE_QUARTERS,
    random: [
      { names: [...U_CORNERS, "DFR", "DRB"], orientations: 3 },
      { names: [...U_EDGES, "DR", ...MIDDLE_EDGES], orientations: 2 },
    ],
  },
  mteole: {
    slice: "E",
    block: THREE_QUARTERS,
    random: [
      { names: [...U_CORNERS, "DFR", "DRB"], orientations: 3 },
      { names: [...U_EDGES, "DR", ...MIDDLE_EDGES], orientations: 2 },
    ],
    relation: (at) =>
      MIDDLE_EDGES.filter((name) => isSolved(at, name)).length === 3,
  },
  mttdr: {
    block: [...THREE_QUARTERS, ...MIDDLE_EDGES],
    random: [
      { names: [...U_CORNERS, "DFR", "DRB"], orientations: 3 },
      { names: [...U_EDGES, "DR"], orientations: 1 },
    ],
  },
  mt6cp: {
    block: [...THREE_QUARTERS, ...MIDDLE_EDGES],
    random: [
      { names: [...U_CORNERS, "DFR", "DRB"], orientations: 1 },
      { names: [...U_EDGES, "DR"], orientations: 1 },
    ],
  },
  mtl5ep: {
    block: [...PIECE_NAMES.corner, ...THREE_QUARTERS, ...MIDDLE_EDGES],
    random: [{ names: [...U_EDGES, "DR"], orientations: 1 }],
  },
  mtcdrll: {
    block: [...THREE_QUARTERS, "DFR", "DRB", ...MIDDLE_EDGES],
    random: [
      { names: U_CORNERS, orientations: 3 },
      { names: [...U_EDGES, "DR"], orientations: 1 },
    ],
  },
} satisfies Record<string, State>;

type StepType = keyof typeof STATES;
const TYPES = Object.keys(STATES) as StepType[];
const stateOf = (type: StepType): State => STATES[type];

const centresAreSolved = (cube: Cube) =>
  colourAt(cube, [0, 1, 0], "U") === "U" &&
  colourAt(cube, [0, 0, 1], "F") === "F";

/**
 * What the scrambled cube looks like as it is held, how many quarter turns its slice is offset by, and what it
 * looks like with the slice turned back. Undefined if it isn't a state of this type.
 */
function read(type: StepType, cube: Cube) {
  const { slice, block, random, relation } = stateOf(type);
  const held = placed(cube);
  if (!block.every((name) => isSolved(held, name))) return undefined;

  let offset = 0;
  while (!centresAreSolved(cube)) {
    if (!slice || ++offset === 4) return undefined;
    cube = apply(`${slice}'`, cube);
  }
  const at = placed(cube);
  const fits = Object.entries(at).every(([name, { piece, orientation }]) => {
    const group = random.find(({ names }) => names.includes(name));
    return group
      ? group.names.includes(piece) && orientation < group.orientations
      : isSolved(at, name);
  });
  return fits && (relation?.(at) ?? true) ? { at, offset } : undefined;
}

const stickerKey = ({ position, normal }: Cube[number]) =>
  `${position}/${normal}`;
const HOMES = new Map(SOLVED.map((sticker, i) => [stickerKey(sticker), i]));

/** `cube` with the stickers it would have if its scramble had been applied to `start` instead of `SOLVED`. */
const startingFrom = (start: Cube, cube: Cube): Cube =>
  start.map((sticker) => {
    // `apply` keeps the stickers in order, so this is where the sticker from that place ended up.
    const { position, normal } = cube[HOMES.get(stickerKey(sticker))!]!;
    return { ...sticker, position, normal };
  });

/** Scrambles `count` times, checking the state each time. */
function sample(type: StepType, count: number, seed: number) {
  const rng = seeded(seed);
  return Array.from({ length: count }, () => {
    const moves = scramble(type, { rng });
    const state = read(type, apply(moves));
    if (!state) throw new Error(`${moves} does not give a ${type} state`);
    return { moves, ...state };
  });
}

/** All 24 ways to hold a cube, with the turns back: first those of neutrality `y`, then the rest of `yz`. */
const tilts = ["", "z2", "z", "z'", "x", "x'"];
const undoTilt = ["", "z2", "z'", "z", "x'", "x"];
const rotations = tilts.flatMap((tilt, i) =>
  ["", "y", "y2", "y'"].map((y, j) => ({
    start: apply(`${tilt} ${y}`),
    back: `${["", "y'", "y2", "y"][j]} ${undoTilt[i]}`,
  })),
);

/** The rotations after which a cube is a state of this type, and how far its slice is offset. */
const fittingRotations = (type: StepType, moves: string) => {
  const cube = apply(moves);
  const fitting = rotations.flatMap(({ start, back }, r) => {
    const state = read(type, apply(back, startingFrom(start, cube)));
    return state ? [{ r, offset: state.offset }] : [];
  });
  if (fitting.length === 0)
    throw new Error(`${moves} is not a ${type} state on any colours`);
  return fitting;
};

describe.each(TYPES)("scramble('%s')", (type) => {
  const { slice, random } = stateOf(type);

  test("gives the promised state, with offsets and free pieces roughly uniform", () => {
    const samples = sample(type, 400, 30);

    const rotation = { M: / x[2']?$/, E: / y[2']?$/ };
    for (const { moves } of samples) {
      const turns = slice ? moves.replace(rotation[slice], "") : moves;
      expect(turns).toMatch(FACE_TURNS);
      expect(hasRedundantTurn(turns)).toBe(false);
      expect(turns.split(" ").length).toBeWithin(2, 22);
    }

    const offsets = new Map<string, number>();
    for (const { offset } of samples) tally(offsets, offset);
    expectUniform(offsets, slice ? 4 : 1);

    for (const { names, orientations } of random) {
      // In mteole three of the middle-layer edges are solved, so these aren't uniform; see below.
      const uniform = names.filter(
        (name) => type !== "mteole" || name.length === 3,
      );
      for (const name of uniform) {
        const here = new Map<string, number>();
        const turned = new Map<string, number>();
        for (const { at } of samples) {
          tally(here, at[name]!.piece);
          tally(turned, at[name]!.orientation);
        }
        expectUniform(here, names.length);
        expectUniform(turned, orientations);
      }
    }
  }, 60_000);

  test("on random colours, uses all 24 rotations equally and turns the offset with them", () => {
    const rng = seeded(31);
    const samples = 240;
    const hits = rotations.map(() => 0);
    const offsets = new Map<string, number>();
    for (let i = 0; i < samples; i++) {
      const moves = scramble(type, { rng, neutrality: "full" });
      const fitting = fittingRotations(type, moves);
      // Some states look right from several sides. Sharing them out keeps the totals comparable.
      for (const { r } of fitting) hits[r]! += 1 / fitting.length;
      tally(offsets, fitting[0]!.offset);
    }
    for (const count of hits) expect(count).toBeWithin(1, 25);
    expectUniform(offsets, slice ? 4 : 1);
  }, 60_000);
});

// A left block looks different after every rotation, unlike a cross or a last layer, so none can go unused.
test.each([
  ["y", 4],
  ["yz", 8],
] as const)(
  "sbrx with '%s' uses each of its %i rotations equally",
  (neutrality, used) => {
    const rng = seeded(35);
    const seen = new Map<string, number>();
    for (let i = 0; i < used * 25; i++) {
      const moves = scramble("sbrx", { rng, neutrality });
      // Now and then a second block is solved by chance, on colours that needn't be allowed.
      const allowed = fittingRotations("sbrx", moves).filter(
        ({ r }) => r < used,
      );
      expect(allowed).not.toBeEmpty();
      for (const { r } of allowed) tally(seen, r);
    }
    expectUniform(seen, used);
  },
);

test("mteole leaves each middle-layer position unsolved equally often, holding any free edge", () => {
  const unsolved = new Map<string, number>();
  const edges = new Map<string, number>();
  const joint = new Map<string, number>();
  for (const { at, offset } of sample("mteole", 800, 32)) {
    const slot = MIDDLE_EDGES.find((name) => !isSolved(at, name))!;
    const { piece, orientation } = at[slot]!;
    tally(unsolved, slot);
    tally(joint, `${slot} ${offset}`);
    tally(edges, `${piece === slot ? "own" : piece} ${orientation}`);
  }
  expectUniform(unsolved, 4);
  // Independent of the offset.
  expectUniform(joint, 16);
  // Four U edges, DR and its own, each either way up, but not its own the right way up.
  expectUniform(edges, 11);
}, 60_000);

test("lse turns the U corners by every AUF, whatever the offset", () => {
  const seen = new Map<string, number>();
  for (const { at, offset } of sample("lse", 600, 33))
    tally(seen, `${at.URF!.piece} ${offset}`);
  expectUniform(seen, 16);
}, 60_000);

test("mtl5ep reaches each of its 59 unsolved states equally often", () => {
  // Half of the 5! arrangements are legal, and one of those is solved.
  const seen = new Map<string, number>();
  for (const { moves } of sample("mtl5ep", 59 * 20, 34))
    tally(seen, fingerprint(apply(moves)));
  expect(seen).not.toContainKey(fingerprint(SOLVED));
  expectUniform(seen, 59);
}, 60_000);
