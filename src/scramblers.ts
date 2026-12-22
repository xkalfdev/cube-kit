/** All scramble types of all puzzles. Everything exported here is public. */
import { scramble222 } from "./222";
import * as cube3 from "./333";
import * as caseTypes from "./333/case-types";
import { scramble444 } from "./444";
import * as bigCubes from "./big-cubes";
import * as blindfolded from "./blindfolded";
import { scrambleClock } from "./clock";
import { scrambleMinx } from "./minx";
import * as smallCuboids from "./small-cuboids";
import * as sliding from "./sliding";
import * as cornerTurning from "./corner-turning";
import { scrambleMpyram } from "./master-pyraminx";
import { scrambleKilominx } from "./kilominx";
import * as octahedra from "./octahedra";
import { scrambleGear } from "./gear";
import { scrambleSkewb } from "./skewb";
import { scramblePyram } from "./pyram";
import { scrambleSq1 } from "./sq1";

/** Every scramble type, keyed by name. Types with cases list them. */
export const scramblers = {
  "333": { scramble: cube3.scramble333 },
  "333fm": { scramble: cube3.scramble333fm },
  "333custom": { scramble: cube3.scramble333custom },
  edges: { scramble: cube3.scrambleEdges },
  corners: { scramble: cube3.scrambleCorners },
  f2l: { scramble: cube3.scrambleF2l },
  ll: { scramble: cube3.scrambleLl },
  ell: { scramble: cube3.scrambleEll },
  zzll: { scramble: cube3.scrambleZzll },
  "2gll": { scramble: cube3.scramble2gll },
  eoline: { scramble: cube3.scrambleEoline },
  eocross: { scramble: cube3.scrambleEocross },
  sbrx: { scramble: cube3.scrambleSbrx },
  lse: { scramble: cube3.scrambleLse },
  mt3qb: { scramble: cube3.scrambleMt3qb },
  mteole: { scramble: cube3.scrambleMteole },
  mttdr: { scramble: cube3.scrambleMttdr },
  mt6cp: { scramble: cube3.scrambleMt6cp },
  mtl5ep: { scramble: cube3.scrambleMtl5ep },
  mtcdrll: { scramble: cube3.scrambleMtcdrll },
  oll: caseTypes.oll,
  pll: caseTypes.pll,
  coll: caseTypes.coll,
  cll: caseTypes.cll,
  cmll: caseTypes.cmll,
  lsll2: caseTypes.lsll2,
  zbls: caseTypes.lsll2,
  eols: caseTypes.eols,
  wvls: caseTypes.wvls,
  vls: caseTypes.vls,
  easyc: { scramble: cube3.scrambleEasyc },
  easyxc: { scramble: cube3.scrambleEasyxc },
  "2gen": { scramble: cube3.scramble2gen },
  "2genl": { scramble: cube3.scramble2genl },
  half: { scramble: cube3.scrambleHalf },
  roux: { scramble: cube3.scrambleRoux },
  "3gen_F": { scramble: cube3.scramble3genF },
  "3gen_L": { scramble: cube3.scramble3genL },
  RrU: { scramble: cube3.scrambleRrU },
  "333drud": { scramble: cube3.scramble333drud },
  zbll: caseTypes.zbll,
  zbllx2: { scramble: cube3.scrambleZbllx2, cases: cube3.zbllCases },
  ttll: caseTypes.ttll,
  "555": { scramble: bigCubes.scramble555 },
  "666": { scramble: bigCubes.scramble666 },
  "777": { scramble: bigCubes.scramble777 },
  "888": { scramble: bigCubes.scramble888 },
  "999": { scramble: bigCubes.scramble999 },
  "101010": { scramble: bigCubes.scramble101010 },
  "111111": { scramble: bigCubes.scramble111111 },
  "233": { scramble: bigCubes.scramble233 },
  "334": { scramble: bigCubes.scramble334 },
  "335": { scramble: bigCubes.scramble335 },
  "336": { scramble: bigCubes.scramble336 },
  "337": { scramble: bigCubes.scramble337 },
  "133": { scramble: smallCuboids.scramble133 },
  "223": { scramble: smallCuboids.scramble223 },
  "8puzzle": { scramble: sliding.scramble8puzzle },
  "15puzzle": { scramble: sliding.scramble15puzzle },
  ivy: { scramble: cornerTurning.scrambleIvy },
  dino: { scramble: cornerTurning.scrambleDino },
  redi: { scramble: cornerTurning.scrambleRedi },
  mpyram: { scramble: scrambleMpyram },
  kilominx: { scramble: scrambleKilominx },
  fto: { scramble: octahedra.scrambleFto },
  diamond: { scramble: octahedra.scrambleDiamond },
  gear: { scramble: scrambleGear },
  "222": { scramble: scramble222 },
  clock: { scramble: scrambleClock },
  minx: { scramble: scrambleMinx },
  skewb: { scramble: scrambleSkewb },
  pyram: { scramble: scramblePyram },
  sq1: { scramble: scrambleSq1 },
  "444": { scramble: scramble444 },
  "333bf": { scramble: blindfolded.scramble333bf },
  "444bf": { scramble: blindfolded.scramble444bf },
  "555bf": { scramble: blindfolded.scramble555bf },
} as const;

export type ScrambleType = keyof typeof scramblers;

/** The arguments of each type's scrambler. */
type Arguments = {
  [T in ScrambleType]: Parameters<(typeof scramblers)[T]["scramble"]>;
};

/** The options accepted by one scramble type. */
export type OptionsFor<T extends ScrambleType> = NonNullable<Arguments[T][0]>;

/**
 * Returns a scramble in WCA notation. Applying it to a solved cube gives the practice state.
 *
 * `3gen_F`, `3gen_L`, `RrU` and `333drud` give a state that can be solved with the moves they are named
 * after, but the scramble itself may use any face.
 *
 * @throws if `type` is unknown or an option is invalid.
 */
export function scramble<T extends ScrambleType>(
  type: T,
  ...options: Arguments[T]
): string {
  if (!Object.hasOwn(scramblers, type)) {
    throw new Error(
      `Unknown scramble type "${type}". Known types: ${Object.keys(scramblers).join(", ")}`,
    );
  }
  // Typed per key, so that TypeScript can match the options to the scrambler.
  const byType: {
    readonly [K in ScrambleType]: {
      scramble(...options: Arguments[K]): string;
    };
  } = scramblers;
  return byType[type].scramble(...options);
}
