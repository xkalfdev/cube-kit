# cube-kit

Scrambles for the 3x3x3 cube: random ones, and ones that set up a chosen step or case for practice.

## Language

### Scrambles

**Scramble**:
A sequence of moves that takes a solved cube to a practice state.
_Avoid_: Algorithm, solution

**Scramble type**:
A named kind of scramble, such as `pll` or `333`, that says what may be random and what stays solved.
_Avoid_: Mode, event, category

**Practice state**:
The cube a scramble leads to, on which the solver practises.
_Avoid_: Position, target

**Neutrality**:
Which rotations of a practice state are equally likely, so that its solved pieces can be on other colours.
_Avoid_: Colour, orientation

### Moves

**Face turn**:
A turn of one outer layer by one, two or three quarter turns, such as `R2`.
_Avoid_: Rotation, twist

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
