import { describe, expect, test } from "bun:test";
import {
  eolsCases,
  f2lCases,
  scramble,
  scrambleEols,
  scrambleLsll2,
  scramblers,
  scrambleVls,
  scrambleWvls,
  scrambleZbls,
  vlsCases,
  wvlsCases,
} from "../src/index";
import { FACE_TURNS, hasRedundantTurn, seeded } from "./helpers";
import {
  F2L_ALGORITHMS,
  ORIENTED_F2L,
  VLS_ALGORITHMS,
  WV_ALGORITHMS,
} from "./last-slot-algorithms";
import {
  apply,
  colourAt,
  fingerprint,
  pieces,
  SOLVED,
  type Cube,
} from "./simulator";

const AUF = ["", "U", "U2", "U'"];
type Type = "lsll2" | "zbls" | "eols" | "wvls" | "vls";

type Vector = [x: number, y: number, z: number];
type Place = [position: Vector, face: string];

/** The nine stickers of each face in reading order, as seen when facing it. U has F nearest. */
const FACE_PLACES = Object.fromEntries(
  Object.entries({
    U: (row: number, column: number): Vector => [column, 1, row],
    F: (row: number, column: number): Vector => [column, -row, 1],
    R: (row: number, column: number): Vector => [1, -row, -column],
    B: (row: number, column: number): Vector => [-column, -row, -1],
    L: (row: number, column: number): Vector => [-1, -row, column],
  }).map(([face, at]) => [
    face,
    [-1, 0, 1].flatMap((row) =>
      [-1, 0, 1].map((column): Place => [at(row, column), face]),
    ),
  ]),
);
const THREE_FACES = [..."UFR"].flatMap((face) => FACE_PLACES[face]!);
const LAST_LAYER = [
  ...FACE_PLACES.U!,
  ...[..."FRBL"].flatMap((face) => FACE_PLACES[face]!.slice(0, 3)),
];

const CORNER_HOME = "1,-1,1";
const EDGE_HOME = "1,0,1";
const isPair = (piece: string) => piece === CORNER_HOME || piece === EDGE_HOME;

const stickerAt = (cube: Cube, [position, face]: Place) => {
  const outward = SOLVED.find(
    (s) => s.colour === face && String(s.position) === String(position),
  )!.normal;
  return cube.find(
    (s) =>
      String(s.position) === String(position) &&
      String(s.normal) === String(outward),
  )!;
};

/** Turning the cube over sideways puts the last layer, which is on U, on the colour D. */
const TURNED_OVER: Record<string, string> = {
  ...{ U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" },
};

/** What a diagram has to show of a cube: the stickers that `matters` picks, and grey for the others. */
const draw = (
  cube: Cube,
  places: Place[],
  matters: (sticker: Cube[number]) => boolean,
) =>
  places
    .map((place) => {
      const sticker = stickerAt(cube, place);
      return matters(sticker) ? TURNED_OVER[sticker.colour] : "G";
    })
    .join("");

/** Of the U-layer pieces only the pair matters; it, the centres and the solved pieces are shown. */
const drawF2l = (cube: Cube) =>
  draw(
    cube,
    THREE_FACES,
    ({ piece }) => isPair(piece) || !/,1,/.test(piece) || piece === "0,1,0",
  );
const drawLastSlot = (cube: Cube) =>
  draw(
    cube,
    LAST_LAYER,
    ({ piece, colour }) => isPair(piece) || colour === "U",
  );

/** Whether everything below the last layer is solved, leaving out the FR slot if `slot` is false. */
const isF2lSolved = (cube: Cube, slot = true): boolean =>
  cube
    .filter(({ position: [x, y, z] }) => y < 1 && (slot || x !== 1 || z !== 1))
    .every(
      ({ colour, position, normal }) =>
        colour ===
        SOLVED.find(
          (s) =>
            String(s.position) === String(position) &&
            String(s.normal) === String(normal),
        )!.colour,
    );

const isTopOriented = (cube: Cube) =>
  FACE_PLACES.U!.every((place) => colourAt(cube, ...place) === "U");

const areEdgesOriented = (cube: Cube) =>
  pieces(cube, "edge").every(({ orientation }) => orientation === 0);

/** The four ways to hold a cube by turning U. */
const turned = (cube: Cube) => AUF.map((turn) => apply(turn, cube));

/** The positions and colours of the pair, the same for every AUF. */
const pairKey = (cube: Cube): string =>
  turned(cube)
    .map((c) => fingerprint(c.filter(({ piece }) => isPair(piece))))
    .sort()[0]!;

const inverse = (algorithm: string) =>
  algorithm
    .split(" ")
    .reverse()
    .map((move) =>
      move.endsWith("'") ? move.slice(0, -1) : move.replace(/^[^2]*$/, "$&'"),
    )
    .join(" ")
    .replace(/^'$/, "");

/** The F2L case of each state of the pair, by the public algorithm that solves it. */
const f2lOf = new Map(
  Object.entries(F2L_ALGORITHMS).map(([name, algorithm]) => [
    pairKey(apply(inverse(algorithm))),
    name,
  ]),
);
const f2lName = (cube: Cube) => f2lOf.get(pairKey(cube))!;

/** Held so that `R U' R'` puts the pair in the slot, or undefined if there is no such angle. */
const heldForInsert = (cube: Cube) =>
  turned(cube).find((c) => isF2lSolved(apply("R U' R'", c)));

/**
 * The name of a VLS case, read off the stickers: where each corner's U sticker is, clockwise from the pair,
 * then the sides whose edge has its U sticker there.
 */
const vlsName = (cube: Cube): string => {
  const held = heldForInsert(cube)!;
  const corners: [Vector, string][] = [
    [[-1, 1, -1], "ULB"],
    [[1, 1, -1], "UBR"],
    [[1, 1, 1], "URF"],
  ];
  const edges: [Vector, string][] = [
    [[-1, 1, 0], "L"],
    [[0, 1, -1], "B"],
    [[1, 1, 0], "R"],
  ];
  const facing = corners.map(([position, faces]) =>
    [...faces].find((face) => colourAt(held, position, face) === "U"),
  );
  const flipped = edges.flatMap(([position, face]) =>
    colourAt(held, position, face) === "U" ? [face] : [],
  );
  return [facing.join(""), flipped.join("")].filter(Boolean).join("-");
};

const times = <T>(n: number, make: () => T): T[] =>
  Array.from({ length: n }, make);

const count = <T>(items: Iterable<T>): Map<T, number> => {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
};

/** Checks that something with probability `p` happened about as often as that. */
function expectFrequency(seen: number, samples: number, p: number) {
  const tolerance = 4 * Math.sqrt(samples * p * (1 - p));
  expect(Math.abs(seen - samples * p)).toBeLessThanOrEqual(tolerance);
}

/** The cube of a scramble, after checking everything that holds for all states of its type. */
function check(type: Type, moves: string): Cube {
  expect(moves).toMatch(FACE_TURNS);
  expect(moves.split(" ").length).toBeWithin(2, 22);
  expect(hasRedundantTurn(moves)).toBe(false);
  const cube = apply(moves);
  expect(isF2lSolved(cube, false)).toBe(true);
  expect(turned(SOLVED).map(fingerprint)).not.toContain(fingerprint(cube));
  if (type === "eols" || type === "wvls")
    expect(areEdgesOriented(cube)).toBe(true);
  if (type === "wvls" || type === "vls") {
    const held = heldForInsert(cube);
    expect(held).toBeDefined();
    // Joined: seen from outside, the edge continues both colours of the corner next to it.
    for (const face of ["U", "F"])
      expect(colourAt(held!, [-1, 1, 1], face)).toBe(
        colourAt(held!, [0, 1, 1], face),
      );
  }
  return cube;
}

describe("case data", () => {
  test("the F2L cases cover all 150 states of the pair once", () => {
    expect(f2lCases.map(({ name }) => name)).toEqual(
      expect.arrayContaining(Object.keys(F2L_ALGORITHMS)),
    );
    expect(f2lCases).toHaveLength(42);
    expect(f2lOf.size).toBe(42);
    const inSlot = f2lCases.filter(({ weight }) => weight === 1);
    expect(inSlot.map(({ name }) => name)).toEqual([
      ...(["37", "38", "39", "40", "41", "solved"] as const),
    ]);
    expect(f2lCases.reduce((sum, { weight }) => sum + weight, 0)).toBe(150);
    expect(new Set(f2lCases.map(({ diagram }) => diagram)).size).toBe(42);
  });

  test("eols has the 21 F2L cases with an oriented slot edge", () => {
    expect(eolsCases.map(({ name }) => name).sort()).toEqual(
      [...ORIENTED_F2L].sort(),
    );
    const oriented = Object.entries(F2L_ALGORITHMS).filter(
      ([, algorithm]) =>
        pieces(apply(inverse(algorithm)), "edge").find((e) => e.piece === 8)!
          .orientation === 0,
    );
    expect(oriented.map(([name]) => name).sort()).toEqual(
      [...ORIENTED_F2L].sort(),
    );
    expect(eolsCases.reduce((sum, { weight }) => sum + weight, 0)).toBe(75);
    for (const eols of eolsCases) expect(f2lCases).toContain(eols);
  });

  test("wvls has 27 cases and vls 216, starting with those of wvls", () => {
    expect(wvlsCases).toHaveLength(27);
    expect(wvlsCases.map(({ name }) => name).sort()).toEqual(
      Object.keys(WV_ALGORITHMS).sort() as never,
    );
    expect(vlsCases).toHaveLength(216);
    expect(new Set(vlsCases.map(({ name }) => name)).size).toBe(216);
    expect(new Set(vlsCases.map(({ diagram }) => diagram)).size).toBe(216);
    expect(vlsCases.slice(0, 27)).toEqual([...wvlsCases]);
    for (const { weight } of vlsCases) expect(weight).toBe(4);
  });

  test("the scramblers record lists the cases and the named functions", () => {
    expect(scramblers.lsll2).toEqual({
      scramble: scrambleLsll2,
      cases: f2lCases,
    });
    expect(scramblers.zbls).toEqual({
      scramble: scrambleZbls,
      cases: f2lCases,
    });
    expect(scramblers.eols).toEqual({
      scramble: scrambleEols,
      cases: eolsCases,
    });
    expect(scramblers.wvls).toEqual({
      scramble: scrambleWvls,
      cases: wvlsCases,
    });
    expect(scramblers.vls).toEqual({ scramble: scrambleVls, cases: vlsCases });
  });
});

describe("requesting a case", () => {
  /** Whether some AUF followed by the algorithm leaves a cube that `isDone`. */
  const works = (
    cube: Cube,
    algorithm: string,
    isDone: (cube: Cube) => boolean,
  ) => turned(cube).some((c) => isDone(apply(algorithm, c)));

  test.each(["lsll2", "zbls", "eols"] as const)(
    "%s gives the F2L case that its public algorithm solves, as in its diagram",
    (type) => {
      const rng = seeded(80);
      for (const { name, diagram } of scramblers[type].cases) {
        const options = { cases: [name as "1"], rng };
        for (const moves of times(4, () => scramble(type, options))) {
          const cube = check(type, moves);
          expect(works(cube, F2L_ALGORITHMS[name], (c) => isF2lSolved(c))).toBe(
            true,
          );
          expect(f2lName(cube)).toBe(name);
          expect(turned(cube).map(drawF2l)).toContain(diagram);
        }
      }
    },
  );

  test("wvls gives the case that its Winter Variation algorithm solves, as in its diagram", () => {
    const rng = seeded(81);
    for (const { name, diagram } of wvlsCases) {
      for (const moves of times(4, () =>
        scramble("wvls", { cases: [name], rng }),
      )) {
        const cube = check("wvls", moves);
        expect(vlsName(cube)).toBe(name);
        expect(drawLastSlot(heldForInsert(cube)!)).toBe(diagram);
        expect(
          works(
            cube,
            WV_ALGORITHMS[name],
            (c) => isF2lSolved(c) && isTopOriented(c),
          ),
        ).toBe(true);
      }
    }
  });

  test("vls gives the case named, as in its diagram", () => {
    const rng = seeded(82);
    for (const { name, diagram } of vlsCases) {
      const cube = check("vls", scramble("vls", { cases: [name], rng }));
      expect(vlsName(cube)).toBe(name);
      expect(drawLastSlot(heldForInsert(cube)!)).toBe(diagram);
      // Whole public algorithms, for a sample of every set of flipped edges.
      const algorithm = VLS_ALGORITHMS[name] ?? WV_ALGORITHMS[name as "UUU"];
      if (algorithm)
        expect(
          works(cube, algorithm, (c) => isF2lSolved(c) && isTopOriented(c)),
        ).toBe(true);
    }
  });
});

describe("choosing between cases", () => {
  test("lsll2 and zbls are two names for the same states", () => {
    for (const seed of [83, 84, 85, 86, 87])
      expect(scramble("zbls", { rng: seeded(seed) })).toBe(
        scramble("lsll2", { rng: seeded(seed) }),
      );
  });

  test("without cases, the F2L types follow the weights", () => {
    const rng = seeded(88);
    for (const [type, total] of [
      ["lsll2", 150],
      ["eols", 75],
    ] as const) {
      const names = count(
        times(400, () => f2lName(check(type, scramble(type, { rng })))),
      );
      expect(names.size).toBeGreaterThan(scramblers[type].cases.length * 0.8);
      const inSlot = scramblers[type].cases.filter((c) => c.weight === 1);
      const seen = inSlot.reduce((sum, c) => sum + (names.get(c.name) ?? 0), 0);
      expectFrequency(seen, 400, inSlot.length / total);
    }
  });

  test("a case with a piece in the U layer is 4 times as likely as one without", () => {
    const rng = seeded(89);
    const names = count(
      times(300, () =>
        f2lName(apply(scramble("lsll2", { cases: ["1", "solved"], rng }))),
      ),
    );
    expect([...names.keys()].sort()).toEqual(["1", "solved"]);
    expectFrequency(names.get("solved")!, 300, 1 / 5);
  });

  test("without cases, wvls and vls give all cases equally", () => {
    const rng = seeded(90);
    const wvls = count(
      times(270, () => vlsName(check("wvls", scramble("wvls", { rng })))),
    );
    expect(wvls.size).toBe(27);
    for (const seen of wvls.values()) expectFrequency(seen, 270, 1 / 27);
    const flips = count(
      times(240, () =>
        vlsName(check("vls", scramble("vls", { rng }))).slice(4),
      ),
    );
    expect(flips.size).toBe(8);
    for (const seen of flips.values()) expectFrequency(seen, 240, 1 / 8);
  });
});

describe("what the case leaves open is uniform", () => {
  /** Counts what `read` gives, and checks that all `size` outcomes come up equally. */
  const expectUniform = (
    cubes: Cube[],
    size: number,
    read: (cube: Cube) => unknown,
  ) => {
    const seen = count(cubes.map((cube) => String(read(cube))));
    expect(seen.size).toBe(size);
    for (const n of seen.values()) expectFrequency(n, cubes.length, 1 / size);
  };
  /** Which of the U pieces is where, from the position of the pair on. */
  const order = (cube: Cube, kind: "corner" | "edge") =>
    pieces(cube, kind)
      .map(({ piece }) => piece)
      .filter((piece) => piece < 4)
      .join("");
  const twists = (cube: Cube, kind: "corner" | "edge") =>
    pieces(cube, kind)
      .filter(({ piece }) => piece < 4)
      .map(({ orientation }) => orientation)
      .join("");
  const angle = (cube: Cube, piece: string) =>
    cube.find((s) => s.piece === piece)!.position;

  test("lsll2: angle, permutation and orientation of the last layer", () => {
    const rng = seeded(91);
    // The corner is in the U layer, and the edge is flipped in the slot.
    const cubes = times(500, () =>
      apply(scramble("lsll2", { cases: ["35"], rng })),
    );
    expectUniform(cubes, 4, (c) => angle(c, CORNER_HOME));
    expectUniform(cubes, 24, (c) => order(c, "corner"));
    expectUniform(cubes, 24, (c) => order(c, "edge"));
    expectUniform(cubes, 27, (c) => twists(c, "corner"));
    expectUniform(cubes, 8, (c) => twists(c, "edge"));
  });

  test("eols: corners fully random, edges permuted", () => {
    const rng = seeded(92);
    const cubes = times(400, () =>
      apply(scramble("eols", { cases: ["1"], rng })),
    );
    expectUniform(cubes, 4, (c) => angle(c, EDGE_HOME));
    expectUniform(cubes, 24, (c) => order(c, "corner"));
    expectUniform(cubes, 24, (c) => order(c, "edge"));
    expectUniform(cubes, 27, (c) => twists(c, "corner"));
  });

  test("vls: angle and permutation", () => {
    const rng = seeded(93);
    const cubes = times(400, () =>
      apply(scramble("vls", { cases: ["LUR-LB"], rng })),
    );
    expectUniform(cubes, 4, (c) => angle(c, EDGE_HOME));
    expectUniform(cubes, 24, (c) => order(c, "corner"));
    expectUniform(cubes, 24, (c) => order(c, "edge"));
  });
});

test("diagrams show the pair, on the colours of a cube turned over", () => {
  const diagramOf = (
    cases: readonly { name: string; diagram: string }[],
    wanted: string,
  ) => cases.find(({ name }) => name === wanted)!.diagram;
  // Written out by hand: U, F and R faces. F stays, the right side is L and the cross colour is U.
  expect(diagramOf(f2lCases, "solved")).toBe(
    "GGGGDGGGG" + "GGGFFFFFF" + "GGGLLLLLL",
  );
  // The corner is over the slot with the cross colour on F, and the edge beside it with F on top.
  expect(diagramOf(f2lCases, "1")).toBe(
    "GGGGDFGGF" + "GGUFFGFFG" + "LLGGLLGLL",
  );
  // U face, then the top rows of F, R, B and L.
  expect(diagramOf(wvlsCases, "UUU")).toBe(
    "DDDDDDFFD" + "LLG" + "GGG" + "GGG" + "GGU",
  );
  expect(diagramOf(vlsCases, "LBR-LBR")).toBe(
    "GGGGDGFFG" + "LLG" + "DDG" + "DDG" + "DDU",
  );
});

test("neutrality is accepted, and names are checked per type", () => {
  const rng = seeded(94);
  expect(scramble("vls", { cases: ["UUU"], neutrality: "full", rng })).toMatch(
    FACE_TURNS,
  );
  // @ts-expect-error there are 41 numbers
  expect(() => scramble("lsll2", { cases: ["42"] })).toThrow(/"42"/);
  // @ts-expect-error the slot edge is flipped
  expect(() => scramble("eols", { cases: ["2"] })).toThrow(/"2"/);
  // @ts-expect-error has flipped edges
  expect(() => scramble("wvls", { cases: ["UUU-L"] })).toThrow(/"UUU-L"/);
  // @ts-expect-error a UBR corner has no L side
  expect(() => scramble("vls", { cases: ["ULU"] })).toThrow(/"ULU"/);
});
