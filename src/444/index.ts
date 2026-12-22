/** The 4x4x4. Everything exported here is public. */
import { redraw, scrambler } from "../options";
import { isTooEasy, randomState } from "./cube";
import { scrambleTo } from "./solver";

/** `444`: a random state of the 4x4x4 that needs at least 2 moves, in face turns and Uw, Rw and Fw. */
export const scramble444 = scrambler((rng) => {
  const state = redraw((r) => {
    const drawn = randomState(r);
    return isTooEasy(drawn) ? undefined : drawn;
  }, rng);
  return scrambleTo(state).join(" ");
});
