import { expect, test } from "bun:test";
import { scramble } from "../src/index";
import { seeded } from "./helpers";

// The solver's tables decide which of the equally short solutions it finds, so a wrong entry shows here.
test.each([
  [
    "redi",
    [
      "F R L B L F R B' L F' b r b f' r' l' f l'",
      "B' L' B F R F R F' R' L' l' b f' r' F L l f' B'",
      "L' F' R' L' B' F' L B' R F l b' r' l' b l' b r' B'",
    ],
  ],
  [
    "kilominx",
    [
      "R' U2 F R' U R' U' F2 U2' R' U' BR2' BL' U' F U2' L' F' DBR2' DR2 DL L2' R U",
      "U' R2' U' F' U2' F2' R F2 U2' F' R2' U' BL' L2 BR2 U' BL2' F L F2' DBR' D2 DR2' DBR F2'",
      "U2' R U R F' R2' U' F2 U' R2 F' U2 BR2' U' BL2' BR BL2' L2' F' DBL B2 D' DBR D2' DBR2 R",
    ],
  ],
  [
    "mpyram",
    [
      "Uw' Lw Uw R' Lw' R' L' Uw Lw Uw' R' Lw U' Lw U Lw' Bw' Rw Lw' R' r b",
      "Uw R' Lw R Uw Lw' L Uw' Lw' R Uw' Lw U' Lw Uw Rw' B' U' Rw' U r b'",
      "R Uw' L' Uw L Uw R' Lw R Uw Lw R U Lw' L Rw Uw' Bw' L Rw' u' l' b'",
    ],
  ],
  [
    "fto",
    [
      "L R' L R' L U' R U R U L R U' R' L U L R L U' B' L B' U B R BR U BR' BL' U' R'",
      "L U R U L U R' L' R L U L U' R L U L' U L U' L R B' U' B' F' R BR' D' F BR",
      "L R' U' R L' U' L' R L R' U' L R' L R U' L' R' L' B' U' R L U L U' B' BL BR' BL' F' D' F",
    ],
  ],
] as const)("a seed keeps giving the same %s scrambles", (type, scrambles) => {
  const rng = seeded(1);
  for (const expected of scrambles)
    expect(scramble(type, { rng })).toBe(expected);
});
