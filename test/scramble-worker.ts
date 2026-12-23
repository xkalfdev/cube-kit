/** Makes one share of the scrambles of `manyScrambles()`. */
import { scramble, type ScrambleType } from "../src/index";
import { seeded, times } from "./helpers";

declare const self: Worker;

self.onmessage = ({
  data: { type, count, seed },
}: MessageEvent<{ type: ScrambleType; count: number; seed: number }>) => {
  const rng = seeded(seed);
  self.postMessage(times(count, () => scramble(type, { rng } as never)));
};
