/** The Megaminx. */
import type { Puzzle } from "./puzzle";
import {
  placeFace,
  solid,
  type NetFace,
  type Sticker,
  type Turn,
} from "./solid";
import { add, along, dodecahedron, dot, scale, type Vector } from "../vectors";
import type { Point } from "./svg";

/** From the middle of a face to its sides, and to the cuts along them. */
const APOTHEM = 2;
const CUT = 1;

/** From the middle of the puzzle to its faces, which are at an angle with a cosine of 1 / sqrt(5) to each other. */
const RADIUS = (APOTHEM * (Math.sqrt(5) + 1)) / 2;
/** How far a layer's cut is from the middle: where it meets the faces next to its own. */
const LAYER = (RADIUS + 2 * CUT) / Math.sqrt(5);

const COLOURS = {
  U: "#ffffff",
  F: "#006600",
  R: "#dd0000",
  BR: "#0000bb",
  BL: "#ffcc00",
  L: "#8811ff",
  D: "#999999",
  B: "#77ee00",
  DBL: "#ff8833",
  DL: "#88ddff",
  DR: "#ffffbb",
  DBR: "#ff99ff",
};
type Face = keyof typeof COLOURS;

/** The directions of the faces next to `normal`, in order around it. */
function neighbours(normal: Vector, all: readonly Vector[]): Vector[] {
  const next = all.filter((other) => {
    const cosine = dot(normal, other);
    return cosine > 0 && cosine < 0.9;
  });
  const ordered = [next[0]!];
  while (ordered.length < next.length)
    ordered.push(
      next.find(
        (other) => !ordered.includes(other) && dot(other, ordered.at(-1)!) > 0,
      )!,
    );
  return ordered;
}

/** Each face has a sticker in the middle, one at each side and one at each corner. */
function stickers(): Sticker<Face>[] {
  const normals = dodecahedron();
  return (Object.keys(COLOURS) as Face[]).flatMap((colour) => {
    const normal = normals[colour];
    /** Along the face, straight to each side. */
    const sides = neighbours(normal, Object.values(normals)).map((next) =>
      along(normal, next),
    );
    const side = (i: number) => sides[(i + 5) % 5]!;
    /** The point that is this far towards one side and towards the next. */
    const at = (i: number, first: number, second: number): Vector => {
      const cosine = Math.cos((2 * Math.PI) / 5);
      const weight = (own: number, other: number) =>
        (own - cosine * other) / (1 - cosine ** 2);
      return add(
        scale(normal, RADIUS),
        scale(side(i), weight(first, second)),
        scale(side(i + 1), weight(second, first)),
      );
    };
    return [
      { colour, corners: sides.map((_, i) => at(i, CUT, CUT)) },
      ...sides.flatMap((_, i) => [
        {
          colour,
          corners: [
            at(i - 1, CUT, CUT),
            at(i - 1, CUT, APOTHEM),
            at(i, APOTHEM, CUT),
            at(i, CUT, CUT),
          ],
        },
        {
          colour,
          corners: [
            at(i, CUT, CUT),
            at(i, APOTHEM, CUT),
            at(i, APOTHEM, APOTHEM),
            at(i, CUT, APOTHEM),
          ],
        },
      ]),
    ];
  });
}

/** Two flowers: U with F below it, and D with B above it. */
const PETALS = {
  U: ["F", "L", "BL", "BR", "R"],
  D: ["B", "DBL", "DL", "DR", "DBR"],
} as const;
/** Between the middles of two faces of a flower, with some space between them. */
const APART = 2 * APOTHEM * 1.04;
/** Where the middle of each flower is. D is upside down, so that its petals fit between those of U. */
const FLOWERS = [
  { at: [0, 0], down: 1 },
  { at: [5.93 * APOTHEM, 0.64 * APOTHEM], down: -1 },
] as const;

function faces(): NetFace[] {
  const normals = dodecahedron();
  return (["U", "D"] as const).flatMap((middle, flower) => {
    const { at, down } = FLOWERS[flower]!;
    return [
      placeFace(normals[middle], normals[PETALS[middle][0]], [0, down], at),
      ...PETALS[middle].map((petal, i) => {
        // Clockwise from the bottom, or from the top if upside down.
        const angle = (i * 2 * Math.PI) / 5;
        const out: Point = [-Math.sin(angle) * down, Math.cos(angle) * down];
        return placeFace(
          normals[petal],
          normals[middle],
          [-out[0], -out[1]],
          [at[0] + out[0] * APART, at[1] + out[1] * APART],
        );
      }),
    ];
  });
}

function read(move: string): Turn | undefined {
  const normals = dodecahedron();
  if (move === "U" || move === "U'")
    return {
      axis: normals.U,
      by: move === "U" ? 1 / 5 : 4 / 5,
      includes: (height) => height > LAYER,
    };
  const [, name, sign] = /^([RD])(\+\+|--)$/.exec(move) ?? [];
  if (!name) return undefined;
  return {
    // `R++` turns like the face opposite L.
    axis: normals[name === "R" ? "DBR" : "D"],
    by: sign === "++" ? 2 / 5 : 3 / 5,
    // Everything but the layer on the other side.
    includes: (height) => height > -LAYER,
  };
}

export const minx = (): Puzzle<Face, "net" | "3d"> =>
  solid({
    name: "Megaminx",
    colours: COLOURS,
    line: 0.06,
    ...{ stickers, read },
    allowed: "Use R++, R--, D++, D--, U and U'",
    net: () => ({
      faces: faces(),
      texts: [
        { text: "U", at: [0, 0] },
        { text: "F", at: [0, APART] },
      ],
    }),
  });
