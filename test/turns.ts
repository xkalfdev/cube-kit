/**
 * Simulators for puzzles that turn around the diagonals of a cube, which share nothing with the package. A sticker is
 * where its piece is and the way it faces, and turns are real rotations. Each move has the place that each place gets
 * its sticker from.
 */
import { DIRECTIONS, dot, turnClockwise, type Vector } from "./skewb-simulator";

export type Place = { readonly piece: Vector; readonly facing: Vector };
export type Puzzle = readonly number[];

export function movesOf(
  places: readonly Place[],
  axes: Readonly<Record<string, Vector>>,
  turns: (piece: Vector, axis: Vector) => boolean,
) {
  const keyOf = (piece: Vector, facing: Vector) =>
    [...piece, ...facing].map((n) => n + 0).join();
  const indexOf = new Map(
    places.map(({ piece, facing }, i) => [keyOf(piece, facing), i]),
  );
  return new Map(
    Object.entries(axes).flatMap(([name, axis]) => {
      const once = places.map((_, i) => i);
      places.forEach(({ piece, facing }, from) => {
        if (!turns(piece, axis)) return;
        const to = [turnClockwise(piece, axis), turnClockwise(facing, axis)];
        once[indexOf.get(keyOf(to[0]!, to[1]!))!] = from;
      });
      return [
        [name, once],
        [`${name}'`, once.map((from) => once[from]!)],
      ] as const;
    }),
  );
}
export const applyWith =
  (moves: ReadonlyMap<string, Puzzle>) =>
  (sequence: string): Puzzle =>
    sequence.split(" ").reduce<Puzzle>(
      (puzzle, move) => moves.get(move)!.map((from) => puzzle[from]!),
      [...moves.values()][0]!.map((_, i) => i),
    );

/** The stickers of a piece: one in each direction that it is in. */
export const stickersOf = (piece: Vector): Place[] =>
  DIRECTIONS.filter((facing) => dot(facing, piece) > 0).map((facing) => ({
    piece,
    facing,
  }));
