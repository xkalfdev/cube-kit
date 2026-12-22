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
scramble("easyxc", { length: 5 }); // cross and one F2L pair solvable in at most 5 moves
scramble("333custom", {
  pieces: { permute: ["UF", "UB", "UR"], orient: ["URF", "UFL"] },
});
```

| Type                                                    | Options besides `rng`                                       |
| ------------------------------------------------------- | ----------------------------------------------------------- |
| `333`, `333fm`, `edges`, `corners`                      | none                                                        |
| `333custom`                                             | `pieces` (required): which pieces to `permute` and `orient` |
| `f2l`, `ll`, `ell`, `zzll`, `2gll`, `eoline`, `eocross` | `neutrality`: `"none"` (default), `"y"`, `"yz"` or `"full"` |
| `easyc`, `easyxc`                                       | `length` (required) and `neutrality`                        |

`length` is the most face turns that the cross (`easyc`, 0 to 8) or the cross and any one F2L pair (`easyxc`, 0 to 10) may need. With `neutrality`, that holds for the colour picked at random, not for all of them.

The first call also builds the solver's tables, which takes a few hundred milliseconds. The first `easyc` or `easyxc` scramble also builds a table of crosses, which takes about 60 ms and 1 MB.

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
