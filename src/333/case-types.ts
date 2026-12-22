/** The scramble types with cases: each is a function together with the cases it can be asked for. */
import { pickCase, type Case, type CaseSet } from "./cases";
import { free, randomCube, type Constraints } from "./constraints";
import { CLL, COLL } from "./corner-cases";
import { LAST_SIX_EDGES, multiplyCubes, U_LAYER, type Cube } from "./cube";
import { EOLS, F2L } from "./f2l";
import { neutralScrambler, type NeutralOptions } from "./neutrality";
import { withOffset } from "./offsets";
import { OLL } from "./oll";
import { checkKeys } from "../options";
import { PLL } from "./pll";
import { cryptoRng, randomInt, type Rng } from "../random";
import { TTLL } from "./ttll";
import { U_TURNS } from "./turns";
import { VLS, WVLS } from "./vls";
import { ZBLL } from "./zbll";

/** Options of the types that practise chosen cases. */
export interface CaseOptions<Name extends string> extends NeutralOptions {
  /** The cases to choose from, by their weights. Defaults to all, except one that needs nothing but AUF. */
  cases?: readonly Name[];
}

/**
 * A type with cases: one of `set` from a random angle, with the pieces in `random` random as well. `slice` is
 * offset at the end. The result is the type's entry in `scramblers`.
 */
const caseScrambler = <Info extends Case>(
  set: CaseSet<Info>,
  random: Constraints = {},
  slice?: "M",
) => ({
  scramble: (options: CaseOptions<Info["name"]> = {}): string => {
    checkKeys(options, ["rng", "neutrality", "cases"]);
    const { cases, ...rest } = options;
    // Outside `draw`, so that drawing again for a trivial cube doesn't favour the other cases.
    const { info, cube } = pickCase(rest.rng ?? cryptoRng, set, cases);
    if (info.name === set.aufOnly)
      return neutralScrambler((rng) => U_TURNS[1 + randomInt(rng, 3)]!, {
        aufOnly: true,
      })(rest);
    const draw = (rng: Rng): Cube =>
      randomCube(rng, {
        ...random,
        start: multiplyCubes(U_TURNS[randomInt(rng, 4)]!, cube),
        auf: true,
      });
    return neutralScrambler(slice ? withOffset(draw, slice) : draw)(rest);
  },
  cases: set.cases,
});

export const oll = caseScrambler(OLL, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

export const pll = caseScrambler(PLL);

export const coll = caseScrambler(COLL, {
  edges: { permute: U_LAYER },
});

export const cll = caseScrambler(CLL, { edges: free(U_LAYER) });

export const cmll = caseScrambler(CLL, { edges: free(LAST_SIX_EDGES) }, "M");

export const lsll2 = caseScrambler(F2L, {
  corners: free(U_LAYER),
  edges: free(U_LAYER),
});

export const eols = caseScrambler(EOLS, {
  corners: free(U_LAYER),
  edges: { permute: U_LAYER },
});

export const wvls = caseScrambler(WVLS, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

export const vls = caseScrambler(VLS, {
  corners: { permute: U_LAYER },
  edges: { permute: U_LAYER },
});

export const zbll = caseScrambler(ZBLL);

export const ttll = caseScrambler(TTLL);
