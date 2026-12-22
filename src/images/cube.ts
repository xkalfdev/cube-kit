/** Cubes with any number of layers. A sticker is 1 wide, so that a cube reaches from `-layers / 2` to `layers / 2`. */
import {
  turn,
  unfold,
  type NetFace,
  type Sticker,
  type Turn,
  type Vector,
} from "./solid";
import type { Shape } from "./svg";

/** Each face as the net shows it: the four sides in a row, U above F and D below it. */
const FACES = {
  U: { normal: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1], place: [1, 0] },
  R: { normal: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0], place: [2, 1] },
  F: { normal: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0], place: [1, 1] },
  D: { normal: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1], place: [1, 2] },
  L: { normal: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0], place: [0, 1] },
  B: { normal: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0], place: [3, 1] },
} as const;

export type CubeFace = keyof typeof FACES;
const FACE_NAMES = Object.keys(FACES) as CubeFace[];

/** The space between two faces of the net, as a part of their size. */
const GAP = 0.1;

const solved = (layers: number): Sticker<CubeFace>[] =>
  FACE_NAMES.flatMap((colour) => {
    const { normal, right, down } = FACES[colour];
    const at = (x: number, y: number): Vector => {
      const along = (axis: 0 | 1 | 2) =>
        (normal[axis] * layers) / 2 +
        right[axis] * (x - layers / 2) +
        down[axis] * (y - layers / 2);
      return [along(0), along(1), along(2)];
    };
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

/** The net of a cube after `moves`. */
export function cubeNet(
  layers: number,
  moves: readonly string[],
): Shape<CubeFace>[] {
  const stickers = moves
    .map((move) => {
      const parsed = parse(move, layers);
      if (!parsed)
        throw new Error(
          `Unknown move "${move}" for a cube with ${layers} layers. ${allowed(layers)}`,
        );
      return parsed;
    })
    .reduce<readonly Sticker<CubeFace>[]>(turn, solved(layers));
  const size = layers * (1 + GAP);
  const faces = FACE_NAMES.map((name): NetFace => {
    const { place, ...face } = FACES[name];
    return { ...face, middle: [place[0] * size, place[1] * size] };
  });
  return unfold(stickers, faces);
}
