/**
 * Two-phase solver, ported from min2phase by Chen Shuang (https://github.com/cs0x7f/min2phase), used under
 * the MIT licence; see LICENSE.
 *
 * Phase 1 brings the cube into <U, D, R2, L2, F2, B2>, phase 2 solves it from there. Like min2phase, it
 * tries every phase 1 length on all three axes, for both the cube and its inverse.
 */
import { invertCube, multiplyCubes, type Cube } from "./cube";
import { getTables, PHASE2_MOVES } from "./tables";

const MAX_LENGTH = 21;
/** Longer second phases are common but slow to find; another first phase is a better bet. */
const MAX_PHASE2_LENGTH = 10;

const FACES = "URFDLB";
const SUFFIXES = ["", "2", "'"];

export type Axis = "UD" | "RL" | "FB";
const AXES: readonly Axis[] = ["UD", "RL", "FB"];

export interface SolverOptions {
  /** The first move must not turn a face on this axis. */
  avoidFirst?: Axis;
  /** The last move must not turn a face on this axis. */
  avoidLast?: Axis;
}

/** The whole cube turned about the URF-DBL diagonal. */
const DIAGONAL: Cube = {
  corners: { perm: [0, 4, 5, 1, 3, 7, 6, 2], ori: [1, 2, 1, 2, 2, 1, 2, 1] },
  edges: {
    perm: [1, 8, 5, 9, 3, 11, 7, 10, 0, 4, 6, 2],
    ori: [1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1],
  },
};
/** The face that each face of a cube conjugated by `DIAGONAL` corresponds to on the original. */
const DIAGONAL_FACES = [2, 0, 1, 5, 3, 4];

/** Turning `face` straight after `last` repeats it, or is the redundant order of two opposite faces. */
const isRedundant = (face: number, last: number) =>
  face === last || face === last - 3;

/**
 * Finds face turns, at most 21, that take a solved cube to `target`: the inverse of a solution.
 */
export function generate(
  target: Cube,
  { avoidFirst, avoidLast }: SolverOptions = {},
): string[] {
  const t = getTables();

  // Generating a cube is solving its inverse, so of the two, only solutions of `target` need reversing.
  const views = [
    { cube: invertCube(target), reversed: false },
    { cube: target, reversed: true },
  ].flatMap(({ cube, reversed }) => {
    let faces = [0, 1, 2, 3, 4, 5];
    return AXES.map(() => {
      const view = {
        cube,
        faces,
        reversed,
        twist: t.twist.index(cube.corners),
        flip: t.flip.index(cube.edges),
        slice: t.slice.index(cube.edges),
      };
      cube = multiplyCubes(multiplyCubes(invertCube(DIAGONAL), cube), DIAGONAL);
      faces = DIAGONAL_FACES.map((face) => faces[face]!);
      return view;
    });
  });

  let view = views[0]!;
  let phase1Length = 0;
  const path: number[] = [];

  /** The path as moves on the original cube, or undefined if it breaks a restriction. */
  function finish(): string[] | undefined {
    const moves = path.map((move) => ({
      face: view.faces[Math.floor(move / 3)]!,
      turns: move % 3,
    }));
    const ordered = view.reversed
      ? moves.reverse().map(({ face, turns }) => ({ face, turns: 2 - turns }))
      : moves;
    const axisOf = (move?: { face: number }) => move && AXES[move.face % 3];
    if (avoidFirst && axisOf(ordered[0]) === avoidFirst) return undefined;
    if (avoidLast && axisOf(ordered.at(-1)) === avoidLast) return undefined;
    return ordered.map(
      ({ face, turns }) => FACES.charAt(face) + SUFFIXES[turns],
    );
  }

  function phase1Distance(twist: number, flip: number, slice: number): number {
    const twistClass = t.twistClassOf[twist]!;
    const flipClass = t.flipClassOf[flip]!;
    const ts = twistClass & 7;
    const fs = flipClass & 7;
    return Math.max(
      t.twistSlicePruning[
        (twistClass >> 3) * t.slice.size + t.slice.conjugates[slice * 8 + ts]!
      ]!,
      t.flipSlicePruning[
        (flipClass >> 3) * t.slice.size + t.slice.conjugates[slice * 8 + fs]!
      ]!,
      t.twistFlipPruning[
        (twistClass >> 3) * t.flip.size + t.flip.conjugates[flip * 8 + ts]!
      ]!,
    );
  }

  function phase2Distance(
    corners: number,
    edges: number,
    slice: number,
  ): number {
    const cornerClass = t.cornerPermClassOf[corners]!;
    const edgeClass = t.edgePermClassOf[edges]!;
    const cornerSet =
      t.cornerSetConjugates[t.cornerSetOf[corners]! * 16 + (edgeClass & 15)]!;
    return Math.max(
      t.cornerSlicePruning[
        (cornerClass >> 4) * 24 +
          t.slicePermConjugates[slice * 16 + (cornerClass & 15)]!
      ]!,
      t.edgeCornerSetPruning[(edgeClass >> 4) * 140 + cornerSet]!,
    );
  }

  /** Extends the path by exactly `left` moves that end in the phase 2 group, then tries phase 2. */
  function phase1(
    twist: number,
    flip: number,
    slice: number,
    left: number,
    lastFace: number,
  ): string[] | undefined {
    if (left === 0) return startPhase2(lastFace);
    for (let face = 0; face < 6; face++) {
      if (isRedundant(face, lastFace)) continue;
      for (let move = face * 3; move < face * 3 + 3; move++) {
        const nextTwist = t.twist.moves[twist * 18 + move]!;
        const nextFlip = t.flip.moves[flip * 18 + move]!;
        const nextSlice = t.slice.moves[slice * 18 + move]!;
        const distance = phase1Distance(nextTwist, nextFlip, nextSlice);
        // Turning the same face further changes the distance by at most one.
        if (distance > left) break;
        if (distance === left) continue;
        // Already in the group: a shorter phase 1 tried this, and there are too few moves left to detour.
        if (distance === 0 && left > 1 && left <= 5) continue;
        path.push(move);
        const found = phase1(nextTwist, nextFlip, nextSlice, left - 1, face);
        if (found) return found;
        path.pop();
      }
    }
    return undefined;
  }

  function startPhase2(lastFace: number): string[] | undefined {
    const cube = path.reduce(
      (result, move) => multiplyCubes(result, t.moveCubes[move]!),
      view.cube,
    );
    const corners = t.cornerPerm.index(cube.corners);
    const edges = t.edgePerm.index(cube.edges);
    const slice = t.slicePerm.index(cube.edges);
    const left = Math.min(MAX_PHASE2_LENGTH, MAX_LENGTH - phase1Length);
    return phase2Distance(corners, edges, slice) <= left
      ? phase2(corners, edges, slice, left, lastFace)
      : undefined;
  }

  /** Extends the path by at most `left` moves that solve the cube. */
  function phase2(
    corners: number,
    edges: number,
    slice: number,
    left: number,
    lastFace: number,
  ): string[] | undefined {
    if (corners === 0 && edges === 0 && slice === 0) return finish();
    for (let m = 0; m < PHASE2_MOVES.length; m++) {
      const move = PHASE2_MOVES[m]!;
      const face = Math.floor(move / 3);
      if (isRedundant(face, lastFace)) continue;
      const nextCorners = t.cornerPermMoves[corners * 10 + m]!;
      const nextEdges = t.edgePermMoves[edges * 10 + m]!;
      const nextSlice = t.slicePermMoves[slice * 10 + m]!;
      if (phase2Distance(nextCorners, nextEdges, nextSlice) >= left) continue;
      path.push(move);
      const found = phase2(nextCorners, nextEdges, nextSlice, left - 1, face);
      if (found) return found;
      path.pop();
    }
    return undefined;
  }

  for (phase1Length = 0; phase1Length <= MAX_LENGTH; phase1Length++) {
    for (view of views) {
      if (phase1Distance(view.twist, view.flip, view.slice) > phase1Length)
        continue;
      const found = phase1(view.twist, view.flip, view.slice, phase1Length, -1);
      if (found) return found;
    }
  }
  throw new Error(
    `No sequence of ${MAX_LENGTH} moves or fewer generates this cube`,
  );
}
