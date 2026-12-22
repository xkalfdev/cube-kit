# cube-kit

Scrambles for twisty puzzles: random ones, and for the 3x3x3 also ones that set up a chosen step or case for practice. Also images of what a scramble leads to.

## Language

### Scrambles

**Scramble**:
A sequence of moves that takes a solved puzzle to a practice state.
_Avoid_: Algorithm, solution

**Scramble type**:
A named kind of scramble, such as `pll`, `333` or `sq1`, that says what may be random and what stays solved.
_Avoid_: Mode, event, category

**Practice state**:
The puzzle a scramble leads to, on which the solver practises.
_Avoid_: Position, target

**Random state**:
A practice state drawn so that all allowed ones are equally likely, for which a scramble is then found.
_Avoid_: Random scramble

**Random moves**:
A scramble whose moves are drawn one by one, for puzzles too large to solve.
_Avoid_: Random state

**Neutrality**:
Which rotations of a practice state are equally likely, so that its solved pieces can be on other colours.
_Avoid_: Colour, orientation

### Moves

**Face turn**:
A turn of one outer layer by one, two or three quarter turns, such as `R2`.
_Avoid_: Rotation, twist

**Wide move**:
A turn of an outer layer together with the layers next to it, such as `Rw` or `3Rw`.
_Avoid_: Slice move, block turn

**Rotation**:
A turn of the whole cube, such as `x'`, which moves no piece relative to another.
_Avoid_: Face turn

**AUF**:
A turn of the U layer before or after a case, which doesn't change the case.
_Avoid_: U move

**Offset**:
A random turn of a middle slice at the end of a practice state, which leaves the centres out of line with the solved pieces.
_Avoid_: Slice move, misalignment

**Move group**:
Every state that a few given moves can reach. A small one is scrambled with only those moves; a large one may be scrambled with any.
_Avoid_: Subset, subgroup

### Pieces and cases

**Piece**:
A corner or an edge, named by the faces it belongs to, such as `URF`. Centres are not pieces.
_Avoid_: Cubie, sticker

**Sticker**:
One coloured side of a piece or centre.
_Avoid_: Facelet, tile

**Orientation**:
How a piece is twisted or flipped in its place, regardless of which place that is.
_Avoid_: Rotation

**Case**:
One situation of a step, the same from every angle and after any AUF.
_Avoid_: State, pattern

**Case set**:
All cases of a step, each with a weight, together with which of them needs nothing but AUF.
_Avoid_: Case list, subset

**Weight**:
How often a case comes up relative to the others in its set.
_Avoid_: Probability

**Last slot**:
The front right place for a corner and edge pair, when it is the only one that isn't solved yet.
_Avoid_: FR slot

### Images

**Image**:
A drawing of a puzzle as it is, and is held, after a scramble.
_Avoid_: Picture, preview, diagram

**Diagram**:
The colours of a case's stickers as text, with grey for those that don't matter.
_Avoid_: Image

**View**:
How an image shows the puzzle: as a net or in 3D.
_Avoid_: Mode, style

**Net**:
A view with all faces laid out flat, so that every sticker is visible.
_Avoid_: Flat view, 2D

**3D view**:
A view of the puzzle from one fixed angle, with only the stickers that face the viewer.
_Avoid_: Perspective, isometric view
