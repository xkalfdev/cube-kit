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

| Type                                                    | Options besides `rng`                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------- |
| `333`, `333fm`, `edges`, `corners`                      | none                                                                 |
| `333custom`                                             | `pieces` (required): which pieces to `permute` and `orient`          |
| `f2l`, `ll`, `ell`, `zzll`, `2gll`, `eoline`, `eocross` | `neutrality`: `"none"` (default), `"y"`, `"yz"` or `"full"`          |
| `oll`, `pll`                                            | `neutrality` and `cases`: the names to choose from, by their weights |

`ollCases` and `pllCases` list each case's name, weight and diagram, for building a case picker. The PLL cases
also have arrows. They are in `scramblers.oll.cases` and `scramblers.pll.cases` too.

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
