/** Cubes with any number of layers. A sticker is 1 wide, so that a cube reaches from `-layers / 2` to `layers / 2`. */
import type { Puzzle } from "./puzzle";
import { solid, type NetFace, type Sticker, type Turn } from "./solid";
import { add, scale, type Vector } from "../vectors";

/** Each face as the net shows it: the four sides in a row, U above F and D below it. */
export const FACES = {
  U: { normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1], place: [1, 0] },
  R: { normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0], place: [2, 1] },
  F: { normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0], place: [1, 1] },
  D: { normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1], place: [1, 2] },
  L: { normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0], place: [0, 1] },
  B: { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0], place: [3, 1] },
} as const;

export type CubeFace = keyof typeof FACES;
export const FACE_NAMES = Object.keys(FACES) as CubeFace[];

/** The space between two faces of the net, as a part of their size. */
const GAP = 0.1;

/** Those of official WCA scramble images. */
export const CUBE_COLOURS: Readonly<Record<CubeFace, string>> = {
  U: "#ffffff",
  R: "#ff0000",
  F: "#00ff00",
  D: "#ffff00",
  L: "#ff8000",
  B: "#0000ff",
};

/** The net of a cube with faces of this size. */
export const cubeNet = (size: number): NetFace[] =>
  FACE_NAMES.map((name) => {
    const { place, ...face } = FACES[name];
    const apart = size * (1 + GAP);
    return { ...face, middle: [place[0] * apart, place[1] * apart] };
  });

/** A point of a face of this size, by how far it is to the right of and below the middle. */
export function onFace(name: CubeFace, size: number, x: number, y: number) {
  const { normal, right, down } = FACES[name];
  return add(scale(normal, size / 2), scale(right, x), scale(down, y));
}

const solved = (layers: number): Sticker<CubeFace>[] =>
  FACE_NAMES.flatMap((colour) => {
    const at = (x: number, y: number): Vector =>
      onFace(colour, layers, x - layers / 2, y - layers / 2);
    return Array.from({ length: layers ** 2 }, (_, i) => {
      const [x, y] = [i % layers, Math.floor(i / layers)];
      return {
        colour,
        corners: [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)],
      };
    });
  });

/** The face that each rotation of the whole cube turns like, and `M`, the slice between L and R. */
const LIKE: Readonly<Record<string, CubeFace>> = {
  x: "R",
  y: "U",
  z: "F",
  M: "L",
};

/** Reads one move, or gives nothing if a cube with this many layers doesn't have it. */
function parse(move: string, layers: number): Turn | undefined {
  const [, count, name = "", wide, suffix] =
    /^([1-9]\d*(?=.w))?([URFDLBxyzM])(w)?([2'])?$/.exec(move) ?? [];
  const { normal: axis } = FACES[LIKE[name] ?? (name as CubeFace)] ?? {};
  if (!axis || (wide && name in LIKE)) return undefined;
  const by = suffix === "2" ? 1 / 2 : suffix === "'" ? 3 / 4 : 1 / 4;
  if (name === "M")
    return layers === 3
      ? { axis, by, includes: (height) => Math.abs(height) < 1 / 2 }
      : undefined;
  if (name in LIKE) return { axis, by, includes: () => true };
  const turning = wide ? Number(count ?? 2) : 1;
  // A wide move leaves at least one layer in place.
  if (wide && (turning < 2 || turning >= layers)) return undefined;
  return { axis, by, includes: (height) => height > layers / 2 - turning };
}

/** What to write instead of a move that this cube doesn't have. */
function allowed(layers: number): string {
  const others =
    layers === 2
      ? ""
      : layers === 3
        ? "wide moves such as Rw, the slice M "
        : `wide moves from Rw to ${layers - 1}Rw `;
  return `Use turns such as R, U2 or F', ${others}and the rotations x, y and z`;
}

export const cube = (layers: number): Puzzle<CubeFace, "net" | "3d"> =>
  solid({
    name: `${layers}x${layers}x${layers} cube`,
    colours: CUBE_COLOURS,
    stickers: () => solved(layers),
    net: () => ({ faces: cubeNet(layers) }),
    read: (move) => parse(move, layers),
    allowed: allowed(layers),
  });
