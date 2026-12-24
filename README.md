# cube-kit

Typed twisty puzzle scrambles for JavaScript and TypeScript: scrambles for every WCA puzzle and for unofficial ones such as the Kilominx and the Face-Turning Octahedron, and 3x3x3 practice scrambles for the steps and cases of CFOP, ZB, Roux, ZZ and Mehta. There are 77 scramble types behind one function, with the 3x3x3 cases as plain data for building pickers and diagrams.

It has no dependencies and runs in Node 20 or later, Bun and modern browsers. The scrambles aren't certified for official competitions. It can also [draw](#images) the puzzles with official events as SVG.

## Install

```bash
bun add @xkalfdev/cube-kit
# or
npm install @xkalfdev/cube-kit
```

The package is ESM only and includes its type declarations.

## Quick start

```ts
import { scramble } from "@xkalfdev/cube-kit";

scramble("333"); // random-state scramble, at most 21 face turns
scramble("pyram"); // other puzzles go by their WCA event IDs, such as "444" and "sq1"
scramble("kilominx"); // and unofficial ones, too
scramble("f2l", { neutrality: "full" }); // cross solved, on any of the six colours
scramble("pll", { cases: ["T", "Ja"] }); // only these cases, from random angles
scramble("easyxc", { length: 5 }); // cross and one F2L pair solvable in at most 5 moves
```

`scramble(type, options)` returns a string in WCA notation. Applying it to a solved puzzle gives the state to practise. It is synchronous and needs no setup. Invalid types, options and cases throw an error that says what is allowed; in TypeScript they are compile errors too.

Each type also has its own function, such as `scramblePll(options)` or `scramble3genF(options)`. `scramblers` holds all types, for example to build a menu:

```ts
import { scramblers } from "@xkalfdev/cube-kit";

const menu = Object.entries(scramblers).map(([type, scrambler]) => ({
  type,
  cases: "cases" in scrambler ? scrambler.cases.map(({ name }) => name) : [],
}));
```

## Scramble types

### 3x3x3

The cross is on D, the last layer on U, and "last slot" is the front right one. Pieces that aren't mentioned are solved. The types with cases and those that practise the last layer include a random AUF, a turn of U, so that you see each case from every angle.

Every type accepts `rng`. The other options are [explained below](#options).

| Type        | What the scramble gives                                                                                               | Options                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `333`       | Any state, all equally likely                                                                                         |                                      |
| `333fm`     | As `333`, for fewest moves: starts and ends with `R' U' F`                                                            |                                      |
| `edges`     | All edges random, corners solved                                                                                      |                                      |
| `corners`   | All corners random, edges solved                                                                                      |                                      |
| `333custom` | Only the pieces you choose are random                                                                                 | `pieces` (required)                  |
| `easyc`     | Any state whose cross needs at most `length` moves                                                                    | `length` (required), `neutrality`    |
| `easyxc`    | Any state whose cross and one F2L pair need at most `length` moves                                                    | `length` (required), `neutrality`    |
| `f2l`       | Cross solved                                                                                                          | `neutrality`                         |
| `lsll2`     | Last slot and last layer; the pair follows the case                                                                   | `cases`, `neutrality`                |
| `zbls`      | The same states as `lsll2`, under the name of ZBLS                                                                    | `cases`, `neutrality`                |
| `eols`      | As `lsll2`, with all edges oriented                                                                                   | `cases`, `neutrality`                |
| `wvls`      | Winter Variation: edges oriented, the last pair joined and ready to insert; the case is how the U corners are twisted | `cases`, `neutrality`                |
| `vls`       | As `wvls`, but the case also says which U edges are flipped                                                           | `cases`, `neutrality`                |
| `ll`        | Last layer random                                                                                                     | `neutrality`                         |
| `oll`       | Last layer oriented by the case, permutation random                                                                   | `cases`, `neutrality`                |
| `pll`       | Last layer oriented, permuted by the case                                                                             | `cases`, `neutrality`                |
| `coll`      | U corners follow the case; U edges oriented, but permuted                                                             | `cases`, `neutrality`                |
| `cll`       | U corners follow the case; U edges random                                                                             | `cases`, `neutrality`                |
| `ell`       | U corners solved, U edges random                                                                                      | `neutrality`                         |
| `zbll`      | U edges oriented, the rest of the last layer follows the case                                                         | `cases`, `neutrality`                |
| `zbllx2`    | One ZBLL case on U and another on D                                                                                   | `cases`, `bottomCases`, `neutrality` |
| `zzll`      | U edges oriented and opposite the right ones, U corners random                                                        | `neutrality`                         |
| `2gll`      | U edges oriented, U corners only twisted                                                                              | `neutrality`                         |
| `ttll`      | All pieces oriented; the last slot's corner is in the last layer, and a U corner in the slot                          | `cases`, `neutrality`                |
| `sbrx`      | Roux second block: left 1x2x3 block solved                                                                            | `neutrality`                         |
| `cmll`      | Both Roux blocks solved, U corners follow the case, last six edges random                                             | `cases`, `neutrality`                |
| `lse`       | Roux last six edges: everything else solved, up to AUF                                                                | `neutrality`                         |
| `eoline`    | ZZ after the EOLine: all edges oriented, DF and DB solved                                                             | `neutrality`                         |
| `eocross`   | ZZ after the EOCross: all edges oriented, cross solved                                                                | `neutrality`                         |
| `mt3qb`     | Mehta 3QB: DF, DL, DB, DLF and DBL solved                                                                             | `neutrality`                         |
| `mteole`    | Mehta EOLE: as `mt3qb`, with three of the four middle-layer edges solved                                              | `neutrality`                         |
| `mttdr`     | Mehta TDR: as `mt3qb`, with the middle layer solved and all edges oriented                                            | `neutrality`                         |
| `mt6cp`     | Mehta 6CP: as `mttdr`, with all corners oriented                                                                      | `neutrality`                         |
| `mtl5ep`    | Mehta L5EP: only DR and the U edges permuted                                                                          | `neutrality`                         |
| `mtcdrll`   | Mehta CDRLL: U corners random, DR and the U edges permuted                                                            | `neutrality`                         |
| `2gen`      | Random state from R and U moves, using only those                                                                     |                                      |
| `2genl`     | Random state from L and U moves, using only those                                                                     |                                      |
| `half`      | Random state from half turns, using only those                                                                        |                                      |
| `roux`      | Random state from M and U moves, using only those                                                                     |                                      |
| `3gen_F`    | Random state that R, U and F moves can solve                                                                          |                                      |
| `3gen_L`    | Random state that R, U and L moves can solve                                                                          |                                      |
| `RrU`       | Random state that R, Rw and U moves can solve                                                                         |                                      |
| `333drud`   | Random state that U, D, R2, L2, F2 and B2 can solve                                                                   |                                      |

**Large move groups:** for `3gen_F`, `3gen_L`, `RrU` and `333drud`, the _state_ can be solved with the moves of the group, but the _scramble_ may turn any face.

**Rotations at the end:** in `sbrx`, `cmll` and `lse` the M slice is offset at random, and in `mt3qb` and `mteole` the middle layer is. Those scrambles, and those of `RrU`, can end with a rotation of the whole cube, such as `x'`. Do it too.

### Other puzzles

These types take only `rng`.

| Type    | What the scramble gives                                             | Notation                                                                                      |
| ------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `222`   | 2x2x2: any state at least 4 moves from solved, all equally likely   | Exactly 11 moves of U, R and F                                                                |
| `444`   | 4x4x4: any state at least 2 moves from solved, all equally likely   | `Rw`, `Uw` and `Fw` turn the two layers on that side; usually 44 to 48 moves                  |
| `555`   | 5x5x5: 60 random moves                                              | `Rw` turns the two layers on the right, and so on                                             |
| `666`   | 6x6x6: 80 random moves                                              | `Rw` turns two layers and `3Rw` three, and so on                                              |
| `777`   | 7x7x7: 100 random moves                                             | As for `666`                                                                                  |
| `333bf` | 3x3x3 blindfolded: as `333`, held in any of 24 ways, equally likely | At the end up to 2 wide moves such as `Rw Uw2`, which turn the whole cube but one layer       |
| `444bf` | 4x4x4 blindfolded: as `444`, held in any of 24 ways                 | As for `444`, then up to 2 moves such as `3Rw 3Uw2`                                           |
| `555bf` | 5x5x5 blindfolded: as `555`, held in any of 24 ways                 | As for `555`, then up to 2 moves such as `3Rw 3Uw2`                                           |
| `clock` | Clock: any state that needs at least 2 moves, all equally likely    | WCA, such as `UR3+ DR2- … ALL1+ y2 U4- … ALL6+`: 9 turns, `y2` and 5 turns. [Details](#clock) |
| `minx`  | Megaminx: 7 rows of 10 random moves, each closed by `U` or `U'`     | WCA: `R++`, `R--`, `D++`, `D--`, `U` and `U'`. [Details](#megaminx)                           |
| `skewb` | Skewb: any state at least 7 moves from solved, all equally likely   | WCA: exactly 11 moves of R, U, L and B. [Details](#skewb)                                     |
| `pyram` | Pyraminx: any state at least 6 moves from solved, equally likely    | WCA: 11 moves such as `U` or `L'`, then one for each turned tip. [Details](#pyraminx)         |
| `sq1`   | Square-1: any state that allows `/` and needs at least 11 moves     | WCA, such as `(1,0) / (-3,6) /`. [Details](#square-1)                                         |

These puzzles have no official events. Their types also take only `rng`, and have no [images](#images).

| Type                             | What the scramble gives                                                                    | Notation                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `888`, `999`, `101010`, `111111` | 8x8x8 to 11x11x11: 120 random moves                                                        | As for `666`, with wide moves up to half of the layers, such as `4Rw`                                  |
| `233`                            | 2x3x3, held flat: 25 random moves                                                          | `U`, `U2`, `U'`, and half turns of the sides: `R2`, `L2`, `F2`, `B2`                                   |
| `334`, `335`, `336`, `337`       | 3x3x4 to 3x3x7, held upright: 40 random moves                                              | Turns of U and D, also wide ones such as `Uw` or `3Dw`, and half turns of the sides                    |
| `133`                            | 1x3x3, held flat: any state at least 2 moves from solved, all equally likely               | 8 or 9 half turns: `R2`, `L2`, `F2`, `B2`                                                              |
| `223`                            | 2x2x3, held upright: any state at least 2 moves from solved, all equally likely            | Exactly 14 moves of U and D, and the half turns `R2` and `F2`                                          |
| `ivy`                            | Ivy Cube: any state at least 2 moves from solved, all equally likely                       | Exactly 8 moves of R, L, D and B. [Details](#ivy-cube-dino-cube-and-redi-cube)                         |
| `dino`                           | Dino Cube: any state at least 2 moves from solved, all equally likely                      | Exactly 11 moves around its 8 corners. [Details](#ivy-cube-dino-cube-and-redi-cube)                    |
| `redi`                           | Redi Cube: any state at least 2 moves from solved, all equally likely                      | At most 24 moves around its 8 corners, usually 15 to 20. [Details](#ivy-cube-dino-cube-and-redi-cube)  |
| `kilominx`                       | Kilominx: any state at least 2 moves from solved, all equally likely                       | Usually 22 to 26 face turns, such as `BL2'`. [Details](#kilominx)                                      |
| `mpyram`                         | Master Pyraminx: any state at least 2 moves from solved, tips included, all equally likely | Usually 18 to 22 moves such as `U` or `Lw'`, then one for each turned tip. [Details](#master-pyraminx) |
| `gear`                           | Gear Cube: any state at least 2 moves from solved, all equally likely                      | Exactly 7 moves such as `U3` or `R2'`. [Details](#gear-cube)                                           |
| `fto`                            | Face-Turning Octahedron: any state at least 2 moves from solved, all equally likely        | Usually 29 to 34 face turns, such as `BR'`. [Details](#face-turning-octahedron-and-diamond)            |
| `diamond`                        | Skewb Diamond: any state at least 2 moves from solved, all equally likely                  | Exactly 10 moves of U, R, F and L. [Details](#face-turning-octahedron-and-diamond)                     |
| `8puzzle`                        | 8 puzzle: any solvable state at least 2 moves from solved, all equally likely              | Such as `D2 R U`, at most 24 moves. [Details](#sliding-puzzles)                                        |
| `15puzzle`                       | 15 puzzle: as for `8puzzle`                                                                | At most 71 moves, usually 38 to 55. [Details](#sliding-puzzles)                                        |

#### Clock

Hold the puzzle with 12 o'clock on top and either side in front, with all pins down.

- `UR`, `DR`, `DL` and `UL` push up the pin in that corner, `U`, `R`, `D` and `L` the two on that side, and `ALL` all four.
- The number is how many hours to turn a wheel next to a pin that is up: clockwise for `+`, counter-clockwise for `-`. Then push all pins down again. `0+` means no turn, so you can skip that move. It is written so that every scramble has the same 14 turns.
- `y2` turns the puzzle around, with 12 o'clock still on top. Then push all pins down on the side that is now in front.

#### Megaminx

Hold the puzzle with one face on top (`U`) and one in front.

- `R++` turns everything but the left face's layer by 144 degrees, clockwise as seen from the right. `D++` turns everything but the top layer by 144 degrees, clockwise as seen from below. `R--` and `D--` go the other way. The three pieces where the top meets the left face stay in place in all four.
- `U` and `U'` turn the top layer by 72 degrees, clockwise and counter-clockwise. As in official scrambles, a row ends with `U` after `D++` and with `U'` after `D--`.
- The scramble is one line. To show its 7 rows, break it after each `U` or `U'`.

#### Skewb

Hold the puzzle so that you see three faces: one on top (white in official scrambles), one on the front left (green) and one on the front right.

- Each move turns half of the puzzle around one corner by 120 degrees, clockwise as seen from outside that corner. `R'` and so on go the other way.
- `U` turns the corner at the back of the top face, `R` the bottom corner on the far right, `L` the bottom corner on the far left, and `B` the bottom corner at the back, which you can't see. The corner nearest to you never moves.
- Other Skewb notations use the same letters for other corners.

#### Pyraminx

Hold the puzzle with one face flat at the bottom and one in front.

- `U`, `L`, `R` and `B` turn the two layers at the upper, left, right and back corner by 120 degrees, clockwise as seen from outside that corner. `U'` and so on go the other way. There are always exactly 11 of these moves.
- `u`, `l`, `r` and `b` turn only the tip there. They come last, one for each turned tip, so there are none to four. The minimum of 6 moves includes them.

#### Square-1

Hold the puzzle so that the front of the middle layer has its narrow part on the left. On a solved puzzle, the cut then runs between the pieces UFL and UF.

- `(X,Y)` turns the top layer by X times 30 degrees and the bottom layer by Y times 30 degrees, each clockwise as seen when facing it. X and Y are from -5 to 6; a negative number turns the other way.
- `/` turns the right half of the puzzle by 180 degrees. It is always possible when the scramble gets to it, and also at the end.
- All states that the table describes are equally likely. `(X,Y)` counts as one move and `/` as another. Most scrambles have 21 to 25 moves; they are short, but not always as short as possible.

#### Ivy Cube, Dino Cube and Redi Cube

Hold the puzzle with one face on top (U) and one in front (F). Each move turns a corner and what moves along with it by 120 degrees, clockwise as seen from outside that corner. `R'` and so on go the other way.

- **Dino Cube and Redi Cube:** the capital letters are the upper corners and the small ones the lower corners, going around the puzzle: `F` and `f` on the front right, `L` and `l` on the front left, `B` and `b` on the back left, `R` and `r` on the back right.
- **Ivy Cube:** only four corners turn. Hold it so that these are the upper back right (`R`), the upper front left (`L`), the lower front right (`D`) and the lower back left (`B`).
- A Dino Cube can also be solved as the mirror image of its usual colours. Its scrambles are at least 2 moves from either.

#### Kilominx

A Kilominx is a Megaminx with only corners. Hold it with one face on top (`U`) and one in front (`F`).

- Going around `U` clockwise from `F`, as seen from above, the upper faces are `F`, `L`, `BL`, `BR` and `R`. Each lower face is opposite an upper one: `D` of `U`, `B` of `F`, `DBR` of `L`, `DR` of `BL`, `DL` of `BR` and `DBL` of `R`.
- A move turns that face by 72 degrees, clockwise as seen when facing it, and with `2` by 144. `R'` and `R2'` go the other way.

#### Master Pyraminx

Hold the puzzle with one face flat at the bottom and one in front, as a Pyraminx.

- `U`, `L`, `R` and `B` turn the two layers at the upper, left, right and back corner by 120 degrees, clockwise as seen from outside that corner. `U'` and so on go the other way.
- `Uw`, `Lw`, `Rw` and `Bw` turn three layers: everything but the layer at the opposite face.
- `u`, `l`, `r` and `b` turn only the tip there. They come last, one for each turned tip.

#### Gear Cube

Hold the puzzle with one face on top (`U`) and one in front (`F`). The opposite faces, L, D and B, never turn.

- `U`, `R` and `F` turn that face by half a turn, clockwise as seen when facing it. The middle layer behind it goes along by a quarter turn.
- A number says how many half turns to make: `R3` is one and a half full turns of R. `R'` and `R3'` go the other way. All of that counts as one move.
- How the gears are turned is part of the state.

#### Face-Turning Octahedron and Diamond

Hold the puzzle with one face flat on top (`U`) and a corner of that face pointing at you. The faces `U`, `R`, `F` and `L` then meet at that corner, in clockwise order. The other faces are opposite these: `D` of `U`, `B` of `F`, `BL` of `R` and `BR` of `L`.

- A move turns that face by 120 degrees, clockwise as seen when facing it. `R'` and so on go the other way.
- **Face-Turning Octahedron (FTO):** a move turns the outer third of the puzzle. This takes longer than for other puzzles, so make its scrambles [in a worker](#the-first-call).
- **Diamond:** the [Skewb Diamond](https://www.jaapsch.net/puzzles/diamond.htm), whose cuts go through the middle, so that a move turns half of the puzzle.

#### Sliding puzzles

Start with the tiles in order, row by row, and the empty space at the bottom right.

- `U`, `R`, `D` and `L` say which way a tile slides into the empty space. A number says how many tiles do so, one after the other: `D2` is the same as `D D`, and counts as one move.
- The empty space can end up anywhere.
- `8puzzle` scrambles are as short as possible. Those of `15puzzle` aren't.

## Options

- **`neutrality`**: the colours the practice state can be on, all equally likely. `"none"` (default) keeps it where the table says, `"y"` also turns the cube about its vertical axis (4 ways), `"yz"` also turns it upside down (8), and `"full"` uses all 24 rotations.
- **`cases`**: the names of the cases to choose from. They are drawn by weight, so the mix is as in real solves. The default is every case, except that `pll`, `zbll` and `zbllx2` leave out `solved`, which needs nothing but AUF.
- **`bottomCases`**: `cases` for the D layer of `zbllx2`. There, `cases` is for the U layer.
- **`length`**: the most face turns that the cross (`easyc`, 0 to 8) or the cross and any one F2L pair (`easyxc`, 0 to 10) may need. With `neutrality`, that holds for the colour picked at random, not for all of them.
- **`pieces`**: for `333custom`. The pieces in `permute` trade places, and those in `orient` are twisted or flipped wherever they end up. A selection that only allows the solved cube throws.
- **`rng`**: your own [random source](#custom-random-source).

```ts
import { scramble } from "@xkalfdev/cube-kit";

scramble("333custom", {
  pieces: { permute: ["UF", "UB", "UR"], orient: ["URF", "UFL"] },
});
scramble("zbllx2", { cases: ["Sune 12", "H 3"], bottomCases: ["T 1"] });
scramble("cmll", { cases: ["S1", "AS1"], neutrality: "y" });
```

Corners are named `URF`, `UFL`, `ULB`, `UBR`, `DFR`, `DLF`, `DBL` and `DRB`, and edges `UR`, `UF`, `UL`, `UB`, `DR`, `DF`, `DL`, `DB`, `FR`, `FL`, `BL` and `BR`.

## Cases

Each list holds the cases of the types next to it. They are in `scramblers` too, as in `scramblers.pll.cases`.

| List                    | For                   | Names                                             |
| ----------------------- | --------------------- | ------------------------------------------------- |
| `f2lCases`              | `lsll2`, `zbls`       | `1` to `41`, and `solved`                         |
| `eolsCases`             | `eols`                | The 21 of `f2lCases` whose slot edge is oriented  |
| `wvlsCases`             | `wvls`                | 27, such as `UUU` and `LUR`                       |
| `vlsCases`              | `vls`                 | 216, such as `LUR` and `LUR-LB`                   |
| `ollCases`              | `oll`                 | `1` to `57`, and `oriented`                       |
| `pllCases`              | `pll`                 | The usual 21, such as `Aa` and `T`, and `solved`  |
| `collCases`, `cllCases` | `coll`; `cll`, `cmll` | `S1` to `L6`, `adjacent`, `diagonal` and `solved` |
| `zbllCases`             | `zbll`, `zbllx2`      | `Sune 1` to `L 72`, and the names of `pllCases`   |
| `ttllCases`             | `ttll`                | `1` to `72`                                       |

A case has:

- `name`: what you pass in `cases`. TypeScript knows all names, as `PllCaseName`, `ZbllCaseName` and so on.
- `weight`: how often it comes up relative to the others in its list.
- `diagram`: the colours of its stickers.
- `arrows`, only in `pllCases`: which pieces have to move.

### Case names

- **F2L** cases are numbered as on [SpeedCubeDB](https://www.speedcubedb.com/a/3x3/F2L), and **OLL** cases have their usual numbers.
- **COLL, CLL and CMLL** cases are named by how the corners are twisted, and a number.
  - `S` (Sune), `AS` (Anti-Sune), `Pi`, `H`, `U`, `T` and `L` are shown from the same angle as OLL 27, 26, 22, 21, 23, 24 and 25.
  - The number says which corners are still swapped once all four are oriented in place, from that angle: `1` none, `2` diagonal, `3` the front two, `4` the right two, `5` the back two, `6` the left two. `H` looks the same from the back, so it stops at `H4`.
  - Number 1 is always the case that R and U moves alone can solve.
  - The corners of `adjacent`, `diagonal` and `solved` are already oriented.
- **ZBLL** cases are named by the same twists, written out, and have numbers of their own: `Sune 1` to `Sune 72` and so on, and 1 to 40 for `H`. They don't follow the COLL numbers. If the corners are oriented, a case has its PLL name.
- **Winter Variation** cases: hold the pair at UF and UFL, ready for `R U' R'`. The letters are the faces where the corners ULB, UBR and URF show the last-layer colour, so `UUU` has all three oriented.
- **VLS** cases are named the same way, followed by the sides of the flipped edges, if any. `LUR-LB` is `LUR` with UL and UB flipped.

Sheets and trainers number COLL, ZBLL and TTLL cases in different ways. The numbers here are specific to this package, so go by the diagram when comparing. The comments on `ZbllCaseName` and `TtllCaseName` say how to work out a number.

### Diagrams

A diagram is a string with one letter per sticker. `U`, `R`, `F`, `D`, `L` and `B` are the colours of those faces on a solved cube, and `G` is grey, for stickers that don't matter.

The cube is seen with the cross colour underneath, so the last layer has colour `D`. With F in front, the right side is then `L`. A scramble without `neutrality` leaves the last layer on U instead: swap `U` with `D` and `R` with `L` to draw it in those colours.

Last-layer diagrams have 21 stickers: the top face in reading order, then the top row of each side, from left to right as seen when facing that side.

```text
         17 16 15          back
      18  0  1  2 14
left  19  3  4  5 13  right
      20  6  7  8 12
          9 10 11          front
```

The diagrams in `f2lCases` and `eolsCases` have 27 stickers: all nine of the top, front and right faces, in that order and each in reading order.

In `ttllCases`, the corner with a `U` sticker on top belongs in the slot below it. The last-layer corner that isn't shown is in that slot.

Each pair in `arrows` is `[from, to]`: the piece at sticker `from` belongs at sticker `to`. Two pieces that swap have a pair in each direction. This draws a last-layer diagram as SVG:

```ts
import { pllCases, type PllCase } from "@xkalfdev/cube-kit";

const COLOURS: Record<string, string> = {
  ...{ U: "white", R: "red", F: "green" },
  ...{ D: "yellow", L: "orange", B: "blue", G: "lightgrey" },
};

/** The column and row of each sticker, in the order of the diagram. */
const PLACES = [
  ...[1, 2, 3].flatMap((y) => [1, 2, 3].map((x) => ({ x, y }))), // top
  ...[1, 2, 3].map((x) => ({ x, y: 4 })), // front
  ...[3, 2, 1].map((y) => ({ x: 4, y })), // right
  ...[3, 2, 1].map((x) => ({ x, y: 0 })), // back
  ...[1, 2, 3].map((y) => ({ x: 0, y })), // left
];

function drawLastLayer(
  diagram: string,
  arrows: PllCase["arrows"] = [],
): string {
  const stickers = PLACES.map(
    ({ x, y }, i) =>
      `<rect x="${x}" y="${y}" width="1" height="1" fill="${COLOURS[diagram.charAt(i)]}" stroke="black" stroke-width="0.05" />`,
  );
  const lines = arrows.map(([from, to]) => {
    const [a, b] = [PLACES[from]!, PLACES[to]!];
    return `<line x1="${a.x + 0.5}" y1="${a.y + 0.5}" x2="${b.x + 0.5}" y2="${b.y + 0.5}" stroke="black" stroke-width="0.08" marker-end="url(#head)" />`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.1 -0.1 5.2 5.2">
    <marker id="head" viewBox="0 0 4 4" refX="4" refY="2" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 4 2 0 4z" /></marker>
    ${[...stickers, ...lines].join("\n    ")}
  </svg>`;
}

const svgs = pllCases.map(({ diagram, arrows }) =>
  drawLastLayer(diagram, arrows),
);
```

## Images

`drawScramble(type, moves, options)` draws the puzzle as it is after a scramble. It returns a string with one `<svg>` element:

```ts
import { drawScramble, scramble } from "@xkalfdev/cube-kit";

const moves = scramble("pll", { cases: ["T"] });
const svg = drawScramble("pll", moves);
// Yellow on top and green in front.
const yellowOnTop = drawScramble("pll", moves, {
  colours: { U: "yellow", D: "white", R: "orange", L: "red" },
});
const in3d = drawScramble("pll", moves, { view: "3d" });
```

It draws all [3x3x3](#3x3x3) types and those of the WCA puzzles, but not the unofficial ones. The type only decides which puzzle to draw, so `"333"` and `"pll"` give the same image for the same moves.

- **Moves** can come from anywhere, as long as they are in the notation of [that puzzle](#other-puzzles). Any white space separates them, so a Megaminx scramble can be in rows, and no moves at all give the solved puzzle. A move that is unknown, or a `/` that the Square-1 blocks, throws an error that names it, so you never get an image of another state.
- **Cubes** take face turns, wide moves that leave at least one layer in place, such as `Rw` or `3Rw`, and the rotations `x`, `y` and `z`. The 3x3x3 also has the slice `M`, which turns like L. Lowercase wide moves such as `r` are not accepted.
- **Size:** the image has a `viewBox` but no width or height, so it fills the space it gets. Set its size with CSS.
- **`view`**: `"net"`, the default, shows every sticker, as in the table below. `"3d"` shows the puzzle from the front right and above, always from the same angle. The Square-1 and the Clock have no 3D view.
- **`colours`**: other colours for some or all faces, named after the face that has them on a solved puzzle. Any CSS colour works. The text is escaped, so it can't add markup to your page.

The puzzle is drawn as it is held after the scramble, including any rotation at the end:

| Puzzle   | The net                                                                                                                                                                      | Names of the colours                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Cubes    | L, F, R and B in a row, with U above F and D below it                                                                                                                        | `U`, `R`, `F`, `D`, `L`, `B`                                       |
| Skewb    | U, F on the left and R on the right as seen from the corner between them; then L next to F, B next to R and D below F                                                        | As for cubes                                                       |
| Pyraminx | F in the middle, with L and R (the faces on the left and right) next to it and D below it                                                                                    | `F`, `R`, `L`, `D`                                                 |
| Megaminx | U and the faces around it, with F below it; then D and those around it, upside down with B above it                                                                          | `U`, `F`, `R`, `BR`, `BL`, `L`, `D`, `DR`, `DBR`, `B`, `DBL`, `DL` |
| Square-1 | The top with its front side at the bottom; then the bottom, seen from below with its front side at the top. Both have the front of the middle layer next to their front side | As for cubes                                                       |
| Clock    | The side in front, with its pins down; then the back, as seen from there                                                                                                     | `frontDial`, `backDial`, `hand`, `handOutline`, `pinUp`, `pinDown` |

In 3D, you see U, F and R of a cube or Skewb, F and R of a Pyraminx, and U, F, R, BR, DR and DBR of a Megaminx.

`frontDial` and `backDial` are named after the side that was in front before the scramble.

These are the default colours:

- **Cubes:** `U` `#ffffff`, `R` `#ff0000`, `F` `#00dd00`, `D` `#ffff00`, `L` `#ffaa00`, `B` `#0000ff`
- **Skewb:** `U` `#ffffff`, `R` `#ff0000`, `F` `#00ff00`, `D` `#ffff00`, `L` `#ff8800`, `B` `#0000ff`
- **Pyraminx:** `F` `#00ff00`, `R` `#0000ff`, `L` `#ff0000`, `D` `#ffff00`
- **Megaminx:** `U` `#ffffff`, `F` `#006600`, `R` `#dd0000`, `BR` `#0000bb`, `BL` `#ffcc00`, `L` `#8811ff`, `D` `#999999`, `DR` `#ffffbb`, `DBR` `#ff99ff`, `B` `#77ee00`, `DBL` `#ff8833`, `DL` `#88ddff`
- **Square-1:** `U` `#ffff00`, `R` `#00ff00`, `F` `#ff0000`, `D` `#ffffff`, `L` `#0000ff`, `B` `#ff8800`
- **Clock:** `frontDial` `#55ccff`, `backDial` `#3377bb`, `hand` `#ffff00`, `handOutline` `#ff0000`, `pinUp` `#ffff00`, `pinDown` `#885500`

To show an image on a page, add it to an element. That is safe with a scramble or colours from your users too:

```js
document.querySelector("#scramble").innerHTML = drawScramble("333", moves);
```

To save one as a file, in Node:

```js
import { writeFile } from "node:fs/promises";

await writeFile("scramble.svg", drawScramble("333", moves));
```

Drawing takes a few milliseconds and doesn't need the tables [below](#the-first-call). To draw a case instead of a scramble, see [Diagrams](#diagrams).

## The first call

Tables are built in memory on first use. On a recent laptop, the first call takes about 0.15 seconds and later ones a few milliseconds. `easyc` and `easyxc` build one more table, which adds about 20 ms. `2gen`, `2genl`, `half` and `roux` don't need the main tables, but each builds its own on its first call, in up to about 0.1 seconds. So do `222`, `pyram` and `skewb`. `sq1` builds its own tables too: its first call takes about 0.15 seconds and later ones usually a few milliseconds, but in rare cases a few tenths of a second.

`444` takes longer. Its first call takes about 0.35 seconds, including the main tables, and its own tables take up some 24 MB. Later calls take about 0.1 seconds on average, and rarely more than 0.3. Make its scrambles in a worker, as below, or the page will stop responding each time. `444bf` takes about 1.5 times as long.

The types of unofficial puzzles each build their own tables too, except those with random moves, which need none:

| Type                              | First call  | Later calls                                        |
| --------------------------------- | ----------- | -------------------------------------------------- |
| `888` to `111111`, `233` to `337` | A few ms    | Under 1 ms                                         |
| `133`, `diamond`                  | Up to 10 ms | Under 1 ms                                         |
| `223`, `ivy`                      | Under 0.1 s | Under 1 ms                                         |
| `dino`                            | Under 0.1 s | 3 ms on average, rarely 40 ms                      |
| `8puzzle`, `15puzzle`, `redi`     | 0.1 s       | Under 1 ms                                         |
| `gear`                            | 0.2 s       | Under 1 ms                                         |
| `kilominx`                        | 0.4 s       | 12 ms on average, rarely 0.1 s                     |
| `mpyram`                          | 0.4 s       | 6 ms on average, rarely 0.2 s                      |
| `fto`                             | 1 s         | 0.3 s on average, sometimes over 2 s: use a worker |

### Without a JIT

JavaScript engines without a JIT, such as Hermes in React Native, take several times as long for the first call. An app can import the largest tables instead of building them. Do that anywhere before the first scramble:

```ts
import "@xkalfdev/cube-kit/tables/333";
```

| Import       | Adds to the app | For                                                                  |
| ------------ | --------------- | -------------------------------------------------------------------- |
| `tables/333` | 0.9 MB          | `333`, all 3x3x3 practice types that need the main tables, and `444` |
| `tables/444` | 0.5 MB          | `444` and `444bf`, together with `tables/333`                        |
| `tables/sq1` | 1.4 MB          | `sq1`                                                                |

The scrambles stay the same. With a JIT, as in browsers, this saves less than 0.1 seconds and isn't worth the size.

### In a worker

In a web page, that first call can be noticeable. To keep the page responsive, make scrambles in a module worker:

```js
// worker.js
import { scramble } from "@xkalfdev/cube-kit";

onmessage = ({ data: [type, options] }) => {
  postMessage(scramble(type, options));
};
```

```js
// main.js
const worker = new Worker(new URL("./worker.js", import.meta.url), {
  type: "module",
});
worker.onmessage = ({ data }) => {
  document.body.textContent = data;
};
worker.postMessage(["pll", { cases: ["T", "Ja"] }]);
```

Bundlers such as Vite recognise this form and resolve the import. An `rng` can't be sent to a worker, as it is a function; create it in the worker.

## Custom random source

By default, randomness comes from `crypto.getRandomValues`. Pass `rng`, a function that returns numbers from 0 up to but not including 1 like `Math.random`, to use another source. With a seeded one, you get the same scrambles every time:

```ts
import { scramble } from "@xkalfdev/cube-kit";

/** Mulberry32, a small seeded generator. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const first = scramble("333", { rng: seeded(1) });
const second = scramble("333", { rng: seeded(1) });
if (first !== second) throw new Error("The same seed gives the same scramble");
```

A seed can give other scrambles in another version of this package.

## Licence

[MIT](./LICENSE). The solver is ported from [min2phase](https://github.com/cs0x7f/min2phase) by Chen Shuang, used under the MIT licence.

## Contributing

This project uses [Bun](https://bun.com) 1.5 or later.

```bash
bun install
bun run test
bun check # types
bun lint
bun fmt
```

To run from source, import `scramble` from `./src/index`. `bun run build` writes the package to `dist`, and `bun run check-package` packs it, installs it in an empty project and tries it there, including the TypeScript examples above.
