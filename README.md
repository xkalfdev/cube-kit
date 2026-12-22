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

| Type                                                                    | Options besides `rng`                                                |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `333`, `333fm`, `edges`, `corners`                                      | none                                                                 |
| `333custom`                                                             | `pieces` (required): which pieces to `permute` and `orient`          |
| `f2l`, `ll`, `ell`, `zzll`, `2gll`, `eoline`, `eocross`                 | `neutrality`: `"none"` (default), `"y"`, `"yz"` or `"full"`          |
| `sbrx`, `lse`, `mt3qb`, `mteole`, `mttdr`, `mt6cp`, `mtl5ep`, `mtcdrll` | `neutrality`, as above                                               |
| `oll`, `pll`, `coll`, `cll`, `cmll`                                     | `neutrality` and `cases`: the names to choose from, by their weights |

The Roux types `sbrx`, `cmll` and `lse` offset the M slice at random, and the Mehta types `mt3qb` and `mteole` the middle layer. Their scrambles can therefore end with a rotation of the whole cube, such as `x'`.

`ollCases` and `pllCases` list each case's name, weight and diagram, for building a case picker. The PLL cases
also have arrows. They are in `scramblers.oll.cases` and `scramblers.pll.cases` too.

`collCases` and `cllCases` list the same 43 corner cases. Their diagrams differ in the edges: oriented for `coll`, grey for `cll` and `cmll`. The names are the group and a number:

- The groups are `S` (Sune), `AS` (Anti-Sune), `Pi`, `H`, `U`, `T` and `L`. Diagrams show them from the same angle as OLL 27, 26, 22, 21, 23, 24 and 25.
- The number says which corners are still swapped once all four are oriented in place, from that angle: `1` none, `2` diagonal, `3` the front two, `4` the right two, `5` the back two, `6` the left two. `H` looks the same from the back, so it stops at `H4`.
- The corners of `adjacent`, `diagonal` and `solved` are already oriented.

Number 1 is always the case that can be solved with only R and U. Algorithm sheets number the cases of a group in different ways, so go by the diagram when comparing.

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
