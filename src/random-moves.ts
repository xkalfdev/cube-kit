/** Random moves for puzzles made of layers that turn about three axes: cubes of any size, and boxes. */
import { randomInt, type Rng } from "./random";

/** The turns of one block of layers, by name, such as `Rw`, `Rw2` and `Rw'`. */
type Block = readonly string[];

/**
 * The blocks that turn about one axis. Each must divide the layers at a different cut: two blocks on either
 * side of the same cut, such as `3Rw` and `3Lw` on a 6x6x6, do the same up to a rotation of the whole puzzle.
 */
export type Axis = readonly Block[];

/**
 * All blocks along an axis of `layers` layers, with all their turns: one for each cut between two layers, on
 * its smaller side. If the middle is a cut, its block is on the side of `near`. With `onlyHalf`, there are only half
 * turns, for layers that aren't square.
 */
export function axisOf(
  near: string,
  far: string,
  layers: number,
  onlyHalf = false,
): Axis {
  const blocks = (face: string, widest: number) =>
    Array.from({ length: widest }, (_, i): Block => {
      const name = [face, `${face}w`][i] ?? `${i + 1}${face}w`;
      return onlyHalf ? [`${name}2`] : [name, `${name}2`, `${name}'`];
    });
  return [
    ...blocks(near, Math.floor(layers / 2)),
    ...blocks(far, Math.floor((layers - 1) / 2)),
  ];
}

/**
 * Draws `length` moves, none of which can be cancelled or merged.
 *
 * The rule: a block that has turned can't turn again until a move about another axis. Moves about one axis
 * commute, and nothing else does. As their blocks all have different cuts, no such run of moves has a
 * shorter equivalent, not even up to a rotation.
 *
 * Each move is drawn uniformly from those the rule allows. That leaves both `R L` and `L R` possible, although
 * they do the same: allowing only one order would make some moves rarer than others.
 */
export function randomMoves(
  axes: readonly Axis[],
  length: number,
  rng: Rng,
): string[] {
  const moves = axes.flatMap((axis) =>
    axis.flatMap((block) => block.map((name) => ({ name, block, axis }))),
  );
  /** The latest moves, as far back as they are all about one axis. */
  let run: typeof moves = [];
  return Array.from({ length }, () => {
    const allowed = moves.filter(
      ({ block }) => !run.some((turned) => turned.block === block),
    );
    const move = allowed[randomInt(rng, allowed.length)]!;
    run = run[0]?.axis === move.axis ? [...run, move] : [move];
    return move.name;
  });
}

/**
 * Turns some of the tips of a Pyraminx at random. A tip turns along with its corner, so only a move of its own can set
 * it apart, and only one can undo that.
 */
export const randomTips = (rng: Rng): string[] =>
  [..."ulrb"].flatMap((tip) => [[], [tip], [`${tip}'`]][randomInt(rng, 3)]!);
