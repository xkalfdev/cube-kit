# cube-kit

To install dependencies:

```bash
bun install
```

To generate a scramble:

```ts
import { scramble } from "./src/index";

scramble("333"); // random-state scramble, at most 21 face turns
scramble("f2l", { neutrality: "full" }); // cross solved, on any of the six colours
scramble("pll", { cases: ["T", "Ja"] }); // only these cases, from random angles
scramble("333custom", {
  pieces: { permute: ["UF", "UB", "UR"], orient: ["URF", "UFL"] },
});
```

| Type                                                                    | Options besides `rng`                                                   |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `333`, `333fm`, `edges`, `corners`                                      | none                                                                    |
| `333custom`                                                             | `pieces` (required): which pieces to `permute` and `orient`             |
| `f2l`, `ll`, `ell`, `zzll`, `2gll`, `eoline`, `eocross`                 | `neutrality`: `"none"` (default), `"y"`, `"yz"` or `"full"`             |
| `sbrx`, `lse`, `mt3qb`, `mteole`, `mttdr`, `mt6cp`, `mtl5ep`, `mtcdrll` | `neutrality`, as above                                                  |
| `oll`, `pll`                                                            | `neutrality` and `cases`: the names to choose from, by their weights    |
| `zbll`, `ttll`                                                          | `neutrality` and `cases`, as above                                      |
| `zbllx2`                                                                | `neutrality`, `cases` for the U layer and `bottomCases` for the D layer |

The Roux types `sbrx` and `lse` offset the M slice at random, and the Mehta types `mt3qb` and `mteole` the middle layer. Their scrambles can therefore end with a rotation of the whole cube, such as `x'`.

`ollCases` and `pllCases` list each case's name, weight and diagram, for building a case picker. The PLL cases
also have arrows. They are in `scramblers.oll.cases` and `scramblers.pll.cases` too.

`zbllCases` and `ttllCases` do the same for ZBLL and TTLL. ZBLL cases are named after how the corners are twisted, with a number: `Sune`, `Anti-Sune`, `Pi`, `U`, `T` and `L` go from 1 to 72 and `H` from 1 to 40, as in `Sune 12`. Those with oriented corners have their PLL names. TTLL cases are `1` to `72`. The numbers are specific to this package; `ZbllCaseName` and `TtllCaseName` describe how they are assigned. In TTLL diagrams, the corner with a `U` sticker on top is the one that belongs in the slot below it, and the last-layer corner that isn't shown is in that slot.

The first call also builds the solver's tables, which takes a few hundred milliseconds.

To run the tests:

```bash
bun test
```

To type check:

```bash
bun check
```

Run `bun lint` to find problems in the code and `bun fmt` to format it.

This project was created using `bun init` in bun v1.5.0. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
