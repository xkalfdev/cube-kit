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
scramble("easyxc", { length: 5 }); // cross and one F2L pair solvable in at most 5 moves
scramble("333custom", {
  pieces: { permute: ["UF", "UB", "UR"], orient: ["URF", "UFL"] },
});
```

| Type                                                                    | Options besides `rng`                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `333`, `333fm`, `edges`, `corners`                                      | none                                                                                       |
| `333custom`                                                             | `pieces` (required): which pieces to `permute` and `orient`                                |
| `f2l`, `ll`, `ell`, `zzll`, `2gll`, `eoline`, `eocross`                 | `neutrality`: `"none"` (default), `"y"`, `"yz"` or `"full"`                                |
| `sbrx`, `lse`, `mt3qb`, `mteole`, `mttdr`, `mt6cp`, `mtl5ep`, `mtcdrll` | `neutrality`, as above                                                                     |
| `oll`, `pll`, `coll`, `cll`, `cmll`                                     | `neutrality` and `cases`: the names to choose from, by their weights                       |
| `lsll2`, `zbls`, `eols`, `wvls`, `vls`                                  | `neutrality` and `cases`, as above                                                         |
| `zbll`, `ttll`                                                          | `neutrality` and `cases`, as above                                                         |
| `zbllx2`                                                                | `neutrality`, `cases` for the U layer and `bottomCases` for the D layer                    |
| `easyc`, `easyxc`                                                       | `length` (required) and `neutrality`                                                       |
| `2gen`, `2genl`, `half`, `roux`                                         | none; the scramble uses only the moves of the group                                        |
| `3gen_F`, `3gen_L`, `RrU`, `333drud`                                    | none; the state is solvable with the moves of the group, but the scramble may use any face |

The Roux types `sbrx`, `cmll` and `lse` offset the M slice at random, and the Mehta types `mt3qb` and `mteole` the middle layer. Their scrambles can therefore end with a rotation of the whole cube, such as `x'`.

`ollCases` and `pllCases` list each case's name, weight and diagram, for building a case picker. The PLL cases
also have arrows. They are in `scramblers.oll.cases` and `scramblers.pll.cases` too.

`collCases` and `cllCases` list the same 43 corner cases. Their diagrams differ in the edges: oriented for `coll`, grey for `cll` and `cmll`. The names are the group and a number, such as `Sune 1`:

- The groups are `Sune`, `Anti-Sune`, `Pi`, `H`, `U`, `T` and `L`. Diagrams show them from the same angle as OLL 27, 26, 22, 21, 23, 24 and 25.
- The number says which corners are still swapped once all four are oriented in place, from that angle: `1` none, `2` diagonal, `3` the front two, `4` the right two, `5` the back two, `6` the left two. `H` looks the same from the back, so it stops at `H 4`.
- The corners of `adjacent`, `diagonal` and `solved` are already oriented.

Number 1 is always the case that can be solved with only R and U. Algorithm sheets number the cases of a group in different ways, so go by the diagram when comparing.

`zbllCases` and `ttllCases` do the same for ZBLL and TTLL. ZBLL cases are named after how the corners are twisted, with a number: `Sune`, `Anti-Sune`, `Pi`, `U`, `T` and `L` go from 1 to 72 and `H` from 1 to 40, as in `Sune 12`. Those with oriented corners have their PLL names. TTLL cases are `1` to `72`. The numbers are specific to this package; `ZbllCaseName` and `TtllCaseName` describe how they are assigned. In TTLL diagrams, the corner with a `U` sticker on top is the one that belongs in the slot below it, and the last-layer corner that isn't shown is in that slot.

The last-slot types have cases too:

- `f2lCases`, for `lsll2` and `zbls`: `"1"` to `"41"` as numbered by [SpeedCubeDB](https://www.speedcubedb.com/a/3x3/F2L), and `"solved"`. `eolsCases` has the 21 of them whose slot edge is oriented. Their diagrams are 27 stickers: the U, F and R faces, in reading order.
- `wvlsCases`: hold the pair at UF and UFL, ready for `R U' R'`. The letters are the faces where the corners ULB, UBR and URF show the last-layer colour, so `"UUU"` has all three oriented.
- `vlsCases`: the same names, followed by the sides of the flipped edges, if any. `"LUR-LB"` is `"LUR"` with UL and UB flipped.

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
