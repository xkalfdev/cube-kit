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
  [
    "8puzzle",
    [
      "D R2 D L2 U R U L D R2 D L2 U",
      "R2 D L2 D R U2 L D R2 U L2 D2 R2 U2 L D2 L U R",
      "D R2 D L2 U2 R D2 L U2 R2 D L2 U R2 D2 L2 U2 R",
    ],
  ],
  [
    "15puzzle",
    [
      "D2 R2 U L U L D2 R U R U R D2 L U2 L D R2 U L3 D R3 D L2 D R2 U2 L2 D2 R2 U3 L3 D R D2 L U2 R D2 R2 U3 L2 D3 R U3",
      "R2 D2 L U R U L D L U R D2 L U R3 U L2 D R D R U2 L2 D2 R2 U L3 D R D R U2 L D2 R2 U3 L2 D3 L U3 R D3 R2 U2 L3 D2 R",
      "D R U R D L D L U2 R2 D2 L U2 R D2 R U L2 D R2 U2 L3 D2 R2 U L2 D R3 U2 L3 D2 R3 D L U R D L3 U R2 U L D2 L U3 R D2 R D",
    ],
  ],
  [
    "gear",
    [
      "R2' F2 R5' F3 R3 U2 F5'",
      "U2' R U2 F3 U5' R2' F5'",
      "R4 F5 U3' F5 U5' R2' U3'",
    ],
  ],
  [
    "roux",
    [
      "M U2 M2 U M' U M U M' U M'",
      "M' U M' U2 M' U2 M' U M'",
      "M' U' M' U' M' U' M U M' U2 M'",
    ],
  ],
  [
    "2gen",
    [
      "U R U2 R U R' U R U2 R U' R' U2 R2 U R' U",
      "U2 R U' R2 U R2 U2 R U' R' U' R U' R' U R' U2",
      "R2 U' R2 U2 R2 U R' U2 R U2 R' U' R2 U R U2",
    ],
  ],
  [
    "222",
    [
      "R' F R2 U' F R2 F' R F' U F",
      "U F' U2 F R2 F' R U' F U2 R",
      "U R' U R' F2 U' F R' F2 U2 R",
    ],
  ],
] as const)("a seed keeps giving the same %s scrambles", (type, scrambles) => {
  const rng = seeded(1);
  for (const expected of scrambles)
    expect(scramble(type, { rng })).toBe(expected);
});

test.each([
  [
    "easyc",
    [
      "F D' F' R' B2 U' B U L2 D' F' U2 F2 D2 R U2 D2 L F2 R' L2",
      "R2 U F2 D' F2 L2 U' B2 L2 D R U B' F' U L U2 L' F2 L2",
      "U R2 F' B R D' B2 L' U L B' U D2 B2 U B2 U' R2 F2 D' R2",
    ],
  ],
  [
    "easyxc",
    [
      "B L' U' B2 R' L' B L D2 F' R2 F' D2 F D2 F2 L2 B2",
      "U' B2 F2 L2 D' B2 D2 L2 D2 R2 B' R' U B2 D' R' B' D F D",
      "U' B2 D' F' R U' D L' B' U' F2 U' B2 U' D' L2 U R2 F2",
    ],
  ],
] as const)("a seed keeps giving the same %s scrambles", (type, scrambles) => {
  const rng = seeded(1);
  for (const expected of scrambles)
    expect(scramble(type, { rng, length: 6 })).toBe(expected);
});
