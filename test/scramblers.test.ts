/** What holds for the scramble types of every puzzle. */
import { expect, test } from "bun:test";
import * as cubeKit from "../src/index";
import { scramble, scramblers, type ScrambleType } from "../src/index";
import { seeded } from "./helpers";

test("each type has a named function and an entry in the record", () => {
  const named = {
    "333": cubeKit.scramble333,
    "333fm": cubeKit.scramble333fm,
    "333custom": cubeKit.scramble333custom,
    edges: cubeKit.scrambleEdges,
    corners: cubeKit.scrambleCorners,
    f2l: cubeKit.scrambleF2l,
    ll: cubeKit.scrambleLl,
    ell: cubeKit.scrambleEll,
    zzll: cubeKit.scrambleZzll,
    "2gll": cubeKit.scramble2gll,
    eoline: cubeKit.scrambleEoline,
    eocross: cubeKit.scrambleEocross,
    sbrx: cubeKit.scrambleSbrx,
    lse: cubeKit.scrambleLse,
    mt3qb: cubeKit.scrambleMt3qb,
    mteole: cubeKit.scrambleMteole,
    mttdr: cubeKit.scrambleMttdr,
    mt6cp: cubeKit.scrambleMt6cp,
    mtl5ep: cubeKit.scrambleMtl5ep,
    mtcdrll: cubeKit.scrambleMtcdrll,
    oll: cubeKit.scrambleOll,
    pll: cubeKit.scramblePll,
    coll: cubeKit.scrambleColl,
    cll: cubeKit.scrambleCll,
    cmll: cubeKit.scrambleCmll,
    lsll2: cubeKit.scrambleLsll2,
    zbls: cubeKit.scrambleZbls,
    eols: cubeKit.scrambleEols,
    wvls: cubeKit.scrambleWvls,
    vls: cubeKit.scrambleVls,
    easyc: cubeKit.scrambleEasyc,
    easyxc: cubeKit.scrambleEasyxc,
    "2gen": cubeKit.scramble2gen,
    "2genl": cubeKit.scramble2genl,
    half: cubeKit.scrambleHalf,
    roux: cubeKit.scrambleRoux,
    "3gen_F": cubeKit.scramble3genF,
    "3gen_L": cubeKit.scramble3genL,
    RrU: cubeKit.scrambleRrU,
    "333drud": cubeKit.scramble333drud,
    zbll: cubeKit.scrambleZbll,
    zbllx2: cubeKit.scrambleZbllx2,
    ttll: cubeKit.scrambleTtll,
    "555": cubeKit.scramble555,
    "666": cubeKit.scramble666,
    "777": cubeKit.scramble777,
    "888": cubeKit.scramble888,
    "999": cubeKit.scramble999,
    "101010": cubeKit.scramble101010,
    "111111": cubeKit.scramble111111,
    "233": cubeKit.scramble233,
    "334": cubeKit.scramble334,
    "335": cubeKit.scramble335,
    "336": cubeKit.scramble336,
    "337": cubeKit.scramble337,
    "133": cubeKit.scramble133,
    "223": cubeKit.scramble223,
    "8puzzle": cubeKit.scramble8puzzle,
    "15puzzle": cubeKit.scramble15puzzle,
    ivy: cubeKit.scrambleIvy,
    dino: cubeKit.scrambleDino,
    redi: cubeKit.scrambleRedi,
    mpyram: cubeKit.scrambleMpyram,
    kilominx: cubeKit.scrambleKilominx,
    fto: cubeKit.scrambleFto,
    diamond: cubeKit.scrambleDiamond,
    gear: cubeKit.scrambleGear,
    "222": cubeKit.scramble222,
    clock: cubeKit.scrambleClock,
    minx: cubeKit.scrambleMinx,
    skewb: cubeKit.scrambleSkewb,
    pyram: cubeKit.scramblePyram,
    sq1: cubeKit.scrambleSq1,
    "444": cubeKit.scramble444,
    "333bf": cubeKit.scramble333bf,
    "444bf": cubeKit.scramble444bf,
    "555bf": cubeKit.scramble555bf,
  } satisfies Record<ScrambleType, unknown>;
  expect(Object.keys(scramblers).sort()).toEqual(Object.keys(named).sort());
  for (const type of Object.keys(scramblers) as ScrambleType[])
    expect(scramblers[type].scramble).toBe(named[type]);
});

test("an unknown type throws an error naming it and the known types", () => {
  // @ts-expect-error unknown types are also rejected at compile time
  expect(() => scramble("3x3")).toThrow(/"3x3".*333/);
  // Inherited object properties are not types either.
  expect(() => scramble("toString" as ScrambleType)).toThrow(/"toString"/);
});

test("neutrality is accepted by all types but those without a solved step to recolour", () => {
  const required: Partial<Record<ScrambleType, object>> = {
    "333custom": { pieces: { orient: ["UF", "UB"] } },
    easyc: { length: 4 },
    easyxc: { length: 6 },
  };
  const fixed = (Object.keys(scramblers) as ScrambleType[]).filter((type) => {
    try {
      // Deliberately bypasses the types, which the next test checks.
      const options: object = { neutrality: "full", rng: seeded(19) };
      scramble(type, { ...options, ...required[type] } as never);
      return false;
    } catch (error) {
      expect(String(error)).toContain('Unsupported option "neutrality"');
      return true;
    }
  });
  expect(fixed.sort()).toEqual(
    [
      ...(["333", "333fm", "333custom", "edges", "corners"] as const),
      ...(["2gen", "2genl", "half", "roux"] as const),
      ...(["3gen_F", "3gen_L", "RrU", "333drud"] as const),
      ...(["555", "666", "777"] as const),
      ...(["888", "999", "101010", "111111"] as const),
      ...(["233", "334", "335", "336", "337"] as const),
      ...(["333bf", "444bf", "555bf"] as const),
      ...(["133", "223"] as const),
      ...(["8puzzle", "15puzzle"] as const),
      ...(["ivy", "dino", "redi"] as const),
      ...(["mpyram"] as const),
      ...(["kilominx"] as const),
      ...(["fto", "diamond"] as const),
      ...(["gear"] as const),
      ...(["222"] as const),
      ...(["clock"] as const),
      ...(["minx"] as const),
      ...(["skewb"] as const),
      ...(["pyram"] as const),
      ...(["sq1"] as const),
      ...(["444"] as const),
    ].sort(),
  );
});

test("options that aren't an object throw a helpful error", () => {
  for (const type of Object.keys(scramblers) as ScrambleType[])
    for (const options of [null, 5, "T", []])
      expect(() => scramble(type, options as never)).toThrow(
        /must be an object|needs the option|whole number/,
      );
});
