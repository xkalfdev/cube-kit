/** Writes moves of the 4x4x4 down, with Uw, Rw and Fw as the only wide moves and nothing redundant. */
import { compose, type Perm } from "../groups";
import {
  axisOf,
  BLOCK_NAMES,
  blockOf,
  CENTRES,
  faceAt,
  getMoves,
  placeOn,
} from "./cube";

/** A move by its number, or a rotation of the whole cube. */
export type Step = number | Perm;

export function writeMoves(steps: readonly Step[]): string[] {
  const { about, rotations } = getMoves();
  /** How the cube is held by now, as rotations aren't written: the moves are renamed instead. */
  let held = rotations[0]!;
  /** Moves about one axis, as quarter turns of the blocks of that axis. They commute, so each comes up once. */
  const runs: { axis: number; quarterTurns: number[] }[] = [];
  for (const step of steps) {
    if (typeof step !== "number") {
      held = compose(held, step);
      continue;
    }
    const quarterTurns = (step % 3) + 1;
    const name = BLOCK_NAMES[blockOf(step)]!;
    const isWide = name.length > 1;
    let face = faceAt(held[placeOn(name.charAt(0), CENTRES)]!);
    if (isWide && face >= 3) {
      // Dw is Uw and a rotation about D.
      held = compose(about[face]![quarterTurns - 1]!, held);
      face -= 3;
    }
    const axis = axisOf(face);
    if (runs.at(-1)?.axis !== axis)
      runs.push({ axis, quarterTurns: [0, 0, 0] });
    const run = runs.at(-1)!.quarterTurns;
    const block = isWide ? 2 : Math.floor(face / 3);
    run[block] = (run[block]! + quarterTurns) % 4;
    // Without this run, the next one may continue the one before.
    if (run.every((turns) => turns === 0)) runs.pop();
  }
  return runs.flatMap(({ axis, quarterTurns }) =>
    quarterTurns.flatMap((turns, i) =>
      turns === 0
        ? []
        : BLOCK_NAMES[3 * i + axis]! + ["", "2", "'"][turns - 1]!,
    ),
  );
}
