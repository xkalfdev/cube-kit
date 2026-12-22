/** What every puzzle needs to be drawn. */
import type { Drawing } from "./svg";

export interface Puzzle<Colour extends string, View extends string = string> {
  /** As in the label of the image. */
  readonly name: string;
  /** The default colours: those of official WCA scramble images. */
  readonly colours: Readonly<Record<Colour, string>>;
  /** Every way to show the puzzle after a scramble. They throw if that has a move that isn't possible. */
  readonly views: Readonly<Record<View, (scramble: string) => Drawing<Colour>>>;
}

/** Splits a scramble at white space and reads each move. `allowed` says what to use instead of an unknown one. */
export const readMoves = <Move>(
  scramble: string,
  read: (move: string) => Move | undefined,
  { name, allowed }: { name: string; allowed: string },
): Move[] =>
  scramble
    .split(/\s+/)
    .filter(Boolean)
    .map((move) => {
      const known = read(move);
      if (known === undefined)
        throw new Error(`Unknown move "${move}" for the ${name}. ${allowed}`);
      return known;
    });
