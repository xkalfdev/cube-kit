/** The blindfolded types: normal scrambles that also leave the cube held at random. Everything exported here is public. */
import { free, randomCube } from "./333/constraints";
import { ALL_CORNERS, ALL_EDGES } from "./333/cube";
import { drawCube } from "./333/draw";
import { generate, type Axis } from "./333/solver";
import { scramble444 } from "./444";
import { scramble555 } from "./big-cubes";
import { redraw, scrambler, type ScrambleOptions } from "./options";
import { randomInt, type Rng } from "./random";

const TURNS = ["", "2", "'"];
/** What brings each of the six faces to the top. */
const TILTS = ["", ...TURNS.map((turn) => `Rw${turn}`), "Fw", "Fw'"];
const SPINS = ["", ...TURNS.map((turn) => `Uw${turn}`)];
/** Together, these turn the cube to each of its 24 orientations. */
const ORIENTATIONS = TILTS.flatMap((tilt) =>
  SPINS.map((spin) => [tilt, spin].filter(Boolean)),
);

/**
 * Adds one of the 24 orientations (WCA Regulation 4b3a) to a scramble from `make`, as wide moves of all layers that
 * have to turn for the cube to be held differently. `count` is the number in their names.
 *
 * A wide move is a turn of the layers it leaves out, and a rotation. So it could cancel with the end of the scramble,
 * which therefore must not turn anything about the axis `avoid`. The orientation is drawn first, so they stay
 * equally likely however the scramble is found.
 */
const blindfolded = (
  count: "" | 3,
  make: (rng: Rng, avoid: Axis | undefined) => string,
) =>
  scrambler((rng) => {
    const wide = ORIENTATIONS[randomInt(rng, ORIENTATIONS.length)]!;
    const avoid = (["RL", "FB", "UD"] as const).find((axis) =>
      axis.includes(wide[0]?.charAt(0) ?? "none"),
    );
    return [make(rng, avoid), ...wide.map((move) => count + move)].join(" ");
  });

/**
 * Draws scrambles until one ends well, which takes about 1.5 tries on average. For the 4x4x4, a state's chance then depends
 * on how the solver happens to end, which has nothing to do with what the state looks like.
 */
const endingWell =
  (scramble: (options: ScrambleOptions) => string) =>
  (rng: Rng, avoid: Axis | undefined): string =>
    redraw((r) => {
      const moves = scramble({ rng: r });
      const last = moves.split(" ").at(-1)!;
      return avoid?.includes(last.charAt(0)) ? undefined : moves;
    }, rng);

/** `333bf`: `333` and then up to two wide moves, which leave the cube in any orientation. */
export const scramble333bf = blindfolded("", (rng, avoidLast) => {
  const everything = { corners: free(ALL_CORNERS), edges: free(ALL_EDGES) };
  const cube = drawCube((r) => randomCube(r, everything), rng);
  return generate(cube, { avoidLast }).join(" ");
});

/** `444bf`: `444` and then up to two moves of three layers, which leave the cube in any orientation. */
export const scramble444bf = blindfolded(3, endingWell(scramble444));

/** `555bf`: `555` and then up to two moves of three layers, which leave the cube in any orientation. */
export const scramble555bf = blindfolded(3, endingWell(scramble555));
