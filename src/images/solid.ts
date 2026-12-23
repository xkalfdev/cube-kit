/**
 * A puzzle with flat faces: its stickers as polygons in space, which moves rotate.
 *
 * Axes: x points to R, y to U, z to F. The middle of the puzzle is at 0.
 */
import { readMoves, type Puzzle } from "./puzzle";
import type { Drawing, Point } from "./svg";
import {
  add,
  along,
  cross,
  dot,
  rotate,
  scale,
  unit,
  type Vector,
} from "../vectors";

/** One sticker, wherever it is now. */
export interface Sticker<Face extends string> {
  /** The face it is on when solved, which gives its colour. */
  readonly colour: Face;
  readonly corners: readonly Vector[];
}

/** A move: the stickers in some layers turn about an axis through the middle of the puzzle. */
export interface Turn {
  /** Of length 1. The turn is clockwise as seen by someone looking at the face this points out of. */
  readonly axis: Vector;
  /** In parts of a full turn, such as 1/4. */
  readonly by: number;
  /** Which stickers turn, by how far along the axis their middle is. */
  readonly includes: (height: number) => boolean;
}

/** How something flat is shown: from which side, turned which way and where. */
export interface NetFace {
  /** Points out of the face. */
  readonly normal: Vector;
  /**
   * How far right and down a point is in the net is its dot product with these. If the net shows the face as it is, they
   * are the directions in space that point there, of length 1.
   */
  readonly right: Vector;
  readonly down: Vector;
  /** Where the middle of the face is in the net. */
  readonly middle: Point;
}

const middleOf = (corners: readonly Vector[]): Vector => {
  const mean = (axis: 0 | 1 | 2) =>
    corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
  return [mean(0), mean(1), mean(2)];
};

const turn = <Face extends string>(
  stickers: readonly Sticker<Face>[],
  { axis, by, includes }: Turn,
): readonly Sticker<Face>[] =>
  stickers.map((sticker) =>
    includes(dot(middleOf(sticker.corners), axis))
      ? {
          colour: sticker.colour,
          corners: sticker.corners.map((corner) =>
            rotate(corner, axis, by * 2 * Math.PI),
          ),
        }
      : sticker,
  );

/** A face in the net, turned so that what is `towards` something in space is in the direction `image` in the net. */
export function placeFace(
  normal: Vector,
  towards: Vector,
  image: Point,
  middle: Point,
): NetFace {
  const a = along(normal, towards);
  // A quarter turn from `a`, counter-clockwise as seen when facing the face.
  const b = cross(normal, a);
  const [x, y] = image;
  return {
    normal,
    right: add(scale(a, x), scale(b, y)),
    down: add(scale(a, y), scale(b, -x)),
    middle,
  };
}

/** The direction a sticker faces: away from the middle of the puzzle. */
function facing([a, b, c]: readonly Vector[]): Vector {
  const normal = cross(add(b!, scale(a!, -1)), add(c!, scale(a!, -1)));
  return unit(scale(normal, Math.sign(dot(normal, a!))));
}

/** A sticker as seen from the direction of `face`. */
const project = <Face extends string>(
  { colour, corners }: Sticker<Face>,
  { right, down, middle }: NetFace,
) => ({
  colour,
  points: corners.map((corner): Point => [
    middle[0] + dot(corner, right),
    middle[1] + dot(corner, down),
  ]),
});

/** Lays the faces out flat. */
const unfold = <Face extends string>(
  stickers: readonly Sticker<Face>[],
  faces: readonly NetFace[],
) =>
  stickers.map((sticker) => {
    const normal = facing(sticker.corners);
    const face = faces.reduce((best, other) =>
      dot(normal, other.normal) > dot(normal, best.normal) ? other : best,
    );
    return project(sticker, face);
  });

/** Shows a puzzle in 3D from halfway between F and R, and 30 degrees up. */
function look<Face extends string>(stickers: readonly Sticker<Face>[]) {
  const level = Math.sqrt(3 / 8);
  const viewer: Vector = [level, 1 / 2, level];
  const camera = placeFace(viewer, [0, 1, 0], [0, -1], [0, 0]);
  // Nothing sticks out, so what faces the viewer is never covered. The margin is for rounding.
  return stickers
    .filter(({ corners }) => dot(facing(corners), viewer) > 1e-6)
    .map((sticker) => project(sticker, camera));
}

/** A puzzle with flat faces and no dents, given by its solved stickers, its moves and its net. */
export const solid = <Face extends string>({
  stickers,
  read,
  allowed,
  net,
  line,
  ...puzzle
}: Pick<Puzzle<Face>, "name" | "colours"> & {
  stickers: () => readonly Sticker<Face>[];
  /** Reads one move, or gives nothing if the puzzle doesn't have it. */
  read: (move: string) => Turn | undefined;
  /** What to write instead of an unknown move. */
  allowed: string;
  /** How wide the outlines are. */
  line: number;
  /** Where the net shows each face, and what it says on them. */
  net: () => { faces: readonly NetFace[]; texts?: Drawing<Face>["texts"] };
}): Puzzle<Face, "net" | "3d"> => {
  const after = (scramble: string) =>
    readMoves(scramble, read, { name: puzzle.name, allowed }).reduce<
      readonly Sticker<Face>[]
    >(turn, stickers());
  return {
    ...puzzle,
    views: {
      net(scramble) {
        const { faces, texts } = net();
        return { line, shapes: unfold(after(scramble), faces), texts };
      },
      "3d": (scramble) => ({ line, shapes: look(after(scramble)) }),
    },
  };
};
