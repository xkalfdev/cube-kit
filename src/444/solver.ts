/**
 * Finds a scramble for a state of the 4x4x4, by solving it in five phases and turning that around. Each phase needs
 * only the moves that keep what the ones before it have done:
 *
 * 1. All moves: the centres of one axis go to the faces R and L, in any order.
 * 2. All faces, Rw, Uw2, Fw2: the other centres go to the faces of their axes too. Also, the edges must be ready to be
 *    paired with half turns of the inner layers. This has many solutions, but only one in thousands of them has the
 *    edges right, so those are not searched for but picked out.
 * 3. U D R L, F2 B2, Uw2 Rw2 Fw2: four pairs of edge pieces go to the middle layer, and the centres on R and L to
 *    where half turns can solve them.
 * 4. U D, R2 L2 F2 B2, Uw2 Rw2 Fw2: all centres are solved and all edges paired, in a way that a 3x3x3 can have.
 * 5. The solver of the 3x3x3 does the rest.
 *
 * Any axis can play any part. The state is turned as needed between the phases 2 and 3, and a phase works with many
 * ways to finish the one before it, taking the shortest first. So the length of the phases together is short, and as
 * bad luck with one way doesn't matter, the time varies little.
 */
import { compose, invert } from "../groups";
import {
  CORNER_NAMES,
  EDGE_NAMES,
  parity,
  type Cube,
  type Orbit,
} from "../333/cube";
import { generate } from "../333/solver";
import { FACES, MOVE_NAMES } from "../333/turns";
import {
  blockOf,
  CENTRES,
  EDGES,
  faceAt,
  getMoves,
  inverseMove,
  isRedundant,
  KIND,
  NAMES,
  oddOnEdges,
  placeOn,
  type State,
} from "./cube";
import { writeMoves, type Step } from "./notation";
import {
  getTables,
  PHASE2_MOVES,
  PHASE3_LIMIT,
  PHASE3_MOVES,
  PHASE4_MOVES,
  rank,
  UNSEEN,
} from "./tables";

/** How many ways to finish phase 2 and phase 3 to look at. More give shorter scrambles, but take longer. */
const PHASE2_WAYS = 60;
const PHASE3_WAYS = 1000;

const after = (state: State, moves: readonly number[]): State =>
  moves.reduce<State>((s, move) => compose(s, getMoves().moves[move]!), state);

/** Which of `places` have a sticker from a face that `isWanted`, as a mask. */
const maskOf = (
  state: State,
  places: readonly number[],
  isWanted: (face: number) => boolean,
): number =>
  places.reduce(
    (mask, place, i) =>
      isWanted(faceAt(state[place]!)) ? mask | (1 << i) : mask,
    0,
  );

/** Which of the 8 centre places of an axis have the colour of `face`, by default that of the first place. */
function axisCentres(
  state: State,
  axis: number,
  face = faceAt(state[getTables().axisCentres.axes[axis]!.places[0]!]!),
): number {
  const { axes, indexOf } = getTables().axisCentres;
  return indexOf[maskOf(state, axes[axis]!.places, (f) => f === face)]!;
}

/** For each edge piece, the one that belongs next to it. */
const PARTNERS = NAMES.map(
  ([a, b]: string) =>
    EDGES + NAMES.findIndex((name) => name.startsWith(b! + a!)),
);
const partnerOf = (piece: number): number => PARTNERS[piece - EDGES]!;

/** For the piece in each of the places `firsts`, which of the places `seconds` has its partner; -1 if none has. */
const pairingOf = (
  state: State,
  [firsts, seconds]: readonly [readonly number[], readonly number[]],
): number[] =>
  firsts.map((place) => {
    const partner = partnerOf(state[place]!);
    return seconds.findIndex((second) => state[second] === partner);
  });

/** A way to finish phase 2. */
interface Phase2End {
  moves: readonly number[];
  state: State;
  /** The axis that has to be F/B in phase 3: its faces may only make half turns from here. */
  halfTurned: number;
}

function phases1And2(state: State, wanted: number): Phase2End[] {
  const {
    phase1,
    phase2,
    axisCentres: centresTable,
    sides,
    sideOf,
  } = getTables();
  const { moves } = getMoves();
  /** Where each move takes what is at a place. */
  const destinations = moves.map((_, move) =>
    Uint8Array.from(moves[inverseMove(move)]!),
  );
  const moveCount = PHASE2_MOVES.length;
  const found: Phase2End[] = [];
  const path: number[] = [];
  /** How many moves of the path are from phase 1, and where the two pieces of each edge are after those. */
  let phase1Length = 0;
  const pairs = new Uint8Array(KIND);
  const places = invert(state);
  const startPairs = EDGE_NAMES.flatMap((edge) => {
    const piece = placeOn(edge, EDGES);
    return [places[piece]!, places[partnerOf(piece)]!];
  });

  /**
   * Extends the path by exactly `left` moves that finish phase 1, then tries phase 2 with `left2`. `mask` has the
   * centre places with the colours that go to R and L, `otherMask` those with the colours of another axis.
   */
  function searchPhase1(
    mask: number,
    otherMask: number,
    odd: number,
    left: number,
    left2: number,
    last: number,
  ): void {
    if (left === 0) return startPhase2(otherMask, odd, left2, last);
    for (let move = 0; move < moves.length; move++) {
      const block = blockOf(move);
      if (isRedundant(block, last)) continue;
      const moved = phase1.move(mask, move);
      const distance = phase1.distance(moved);
      // Finished too early: that is a shorter phase 1.
      if (distance >= left || (distance === 0 && left > 1)) continue;
      path.push(move);
      searchPhase1(
        moved,
        phase1.move(otherMask, move),
        odd ^ oddOnEdges(move),
        left - 1,
        left2,
        block,
      );
      path.pop();
      if (found.length >= wanted) return;
    }
  }

  function startPhase2(
    otherMask: number,
    odd: number,
    left: number,
    last: number,
  ): void {
    const position = 2 * phase2.indexOf(otherMask) + odd;
    if (phase2.pruning[position]! > left) return;
    for (let i = 0; i < KIND; i++)
      pairs[i] = path.reduce(
        (place, move) => destinations[move]![place]!,
        startPairs[i]!,
      );
    phase1Length = path.length;
    searchPhase2(position, left, last);
  }

  function searchPhase2(position: number, left: number, last: number): void {
    if (left === 0) return check();
    for (let m = 0; m < moveCount; m++) {
      const move = PHASE2_MOVES[m]!;
      const block = blockOf(move);
      if (isRedundant(block, last)) continue;
      const moved = phase2.moves[position * moveCount + m]!;
      if (phase2.pruning[moved]! >= left) continue;
      path.push(move);
      searchPhase2(moved, left - 1, block);
      path.pop();
      if (found.length >= wanted) return;
    }
  }

  /** Adds the path to those found if it has the edges right, for any axis. This runs some 100,000 times. */
  function check(): void {
    /** The axes, as bits, for which the two pieces of every edge so far are on different sides. */
    let axes = 0b111;
    for (let i = 0; i < KIND; i += 2) {
      let a = pairs[i]!;
      let b = pairs[i + 1]!;
      for (let j = phase1Length; j < path.length; j++) {
        const to = destinations[path[j]!]!;
        a = to[a]!;
        b = to[b]!;
      }
      axes &= sideOf[a]! ^ sideOf[b]!;
      if (axes === 0) return;
    }
    const reached = after(state, path);
    sides.forEach((side, axis) => {
      if (
        (axes >> axis) & 1 &&
        centresTable.axes[axis]!.easy.includes(axisCentres(reached, axis)) &&
        // Half turns are even permutations of the edge pieces on either side.
        parity(pairingOf(reached, side)) === 0
      )
        found.push({ moves: [...path], state: reached, halfTurned: axis });
    });
  }

  const starts = [0, 1, 2].map((axis) =>
    maskOf(
      state,
      NAMES.map((_, i) => CENTRES + i),
      (face) => face % 3 === axis,
    ),
  );
  const odd = parity(state.slice(EDGES, CENTRES));
  for (let length = 0; ; length++)
    for (const [axis, mask] of starts.entries()) {
      const shortest = phase1.distance(mask);
      // With more spare moves than one, there are too many ways through phase 1 to be worth it.
      for (const first of shortest === 0 ? [0] : [shortest, shortest + 1]) {
        if (first > length) continue;
        const otherMask = starts[(axis + 1) % 3]!;
        searchPhase1(mask, otherMask, odd, first, length - first, -1);
        if (found.length >= wanted) return found;
      }
    }
}

/** A way to finish phase 3, with where it is in the tables of phase 4. */
interface Phase3End {
  steps: Step[];
  /** The moves among the steps. */
  length: number;
  lastBlock: number;
  state: State;
  outer: number;
  middle: number;
  centres: number;
  /** At least this many moves are left in phase 4. */
  distance: number;
}

/** Turns each way to finish phase 2 both ways that it can be held in phase 3. */
function holdForPhase3({ moves, state, halfTurned }: Phase2End) {
  const { sides, phase3 } = getTables();
  return [1, 2].map((offset) => {
    const up = (halfTurned + offset) % 3;
    const rotation = getMoves().rotations.find(
      (r) =>
        faceAt(r[placeOn("U", CENTRES)]!) === up &&
        faceAt(r[placeOn("F", CENTRES)]!) === halfTurned,
    )!;
    const held = compose(state, rotation);
    const pairing = pairingOf(held, sides[2]!);
    const centres = axisCentres(held, 1);
    // Any four edges can be the ones that go to the middle layer.
    const starts = phase3.masks.map((mask, first) => {
      const partners = pairing.reduce(
        (all, second, edge) => ((mask >> edge) & 1 ? all | (1 << second) : all),
        0,
      );
      const second = phase3.indexOf[partners]!;
      const distance = phase3.pruning[phase3.index(first, second, centres)]!;
      return { mask, first, second, distance };
    });
    return { moves, rotation, state: held, pairing, centres, starts };
  });
}

function phase3(ends: readonly Phase2End[], wanted: number): Phase3End[] {
  const {
    phase3: table,
    phase4,
    sides,
    axisCentres: centresTable,
  } = getTables();
  const { moves } = getMoves();
  const destinations = moves.map((_, move) => moves[inverseMove(move)]!);
  const moveCount = PHASE3_MOVES.length;
  const centreMoves = centresTable.axes[1]!.phase3;
  const [firsts, seconds] = sides[2]!;
  const outerSides = [firsts.slice(0, 8), seconds.slice(0, 8)] as const;
  const found: Phase3End[] = [];
  const path: number[] = [];

  const starts = ends.flatMap(holdForPhase3);
  type Start = (typeof starts)[number];

  function search(
    start: Start,
    mask: number,
    first: number,
    second: number,
    centres: number,
    left: number,
    last: number,
  ): void {
    if (left === 0) return finish(start, mask, last);
    for (let m = 0; m < moveCount; m++) {
      const move = PHASE3_MOVES[m]!;
      const block = blockOf(move);
      if (isRedundant(block, last)) continue;
      const nextFirst = table.first[first * moveCount + m]!;
      const nextSecond = table.second[second * moveCount + m]!;
      const nextCentres = centreMoves[centres * moveCount + m]!;
      const at = table.index(nextFirst, nextSecond, nextCentres);
      if (table.pruning[at]! >= left) continue;
      path.push(move);
      search(start, mask, nextFirst, nextSecond, nextCentres, left - 1, block);
      path.pop();
    }
  }

  function finish(start: Start, mask: number, lastBlock: number): void {
    // Half turns can only do some of the pairings in the middle layer. Most fail here, so this comes first.
    const middlePairing: number[] = [];
    start.pairing.forEach((partner, edge) => {
      if (!((mask >> edge) & 1)) return;
      const [a, b] = path.reduce(
        ([x, y], move) => [destinations[move]![x]!, destinations[move]![y]!],
        [firsts[edge]!, seconds[partner]!],
      );
      middlePairing[firsts.indexOf(a) - 8] = seconds.indexOf(b) - 8;
    });
    const middlePair = 2 * rank(middlePairing);
    if (phase4.edgePruning[middlePair] === UNSEEN) return;

    const state = after(start.state, path);
    // The colours to bring to U, R and F. The third follows from the others, as their order around a corner is fixed.
    const [up, right] = [0, 1].map((axis) =>
      faceAt(state[centresTable.axes[axis]!.places[0]!]!),
    ) as [number, number];
    const front = FACES.indexOf(
      NAMES[placeOn(FACES.charAt(up) + FACES.charAt(right), 0)]!.charAt(2),
    );
    // In phase 4, each turn of inner layers changes this, and nothing else does. A 3x3x3 needs it to be even, with
    // its centres where they belong; turning all of it by a quarter turn is odd.
    const odd =
      parity(cornersOf(state)) ^
      parity(edgesOf(state, firsts)) ^
      parity([up % 3, right % 3, front % 3]);

    const outer = rank(pairingOf(state, outerSides));
    const middle = middlePair + odd;
    const centres = phase4.centreIndex(
      axisCentres(state, 0, up),
      axisCentres(state, 1, right),
      axisCentres(state, 2, front),
    );
    found.push({
      steps: [...start.moves, start.rotation, ...path],
      length: start.moves.length + path.length,
      ...{ lastBlock, state, outer, middle, centres },
      distance: Math.max(
        phase4.edgePruning[outer * phase4.middleSize + middle]!,
        phase4.centrePruning[centres * phase4.middleSize + middle]!,
      ),
    });
  }

  const longest = Math.max(...starts.map((start) => start.moves.length));
  for (let length = 0; length <= longest + PHASE3_LIMIT; length++)
    for (const start of starts) {
      const left = length - start.moves.length;
      if (left < 0 || left > PHASE3_LIMIT) continue;
      for (const { mask, first, second, distance } of start.starts)
        if (distance <= left)
          search(start, mask, first, second, start.centres, left, -1);
      if (found.length >= wanted) return found;
    }
  return found;
}

/** The shortest way to finish phase 4 from any of `ends`. */
function phase4(ends: readonly Phase3End[]): { steps: Step[]; state: State } {
  const table = getTables().phase4;
  const moveCount = PHASE4_MOVES.length;
  const path: number[] = [];

  /** Extends the path by exactly `left` moves that finish the phase. */
  function search(
    outer: number,
    middle: number,
    centres: number,
    left: number,
    last: number,
  ): boolean {
    if (left === 0) return true;
    for (let m = 0; m < moveCount; m++) {
      const move = PHASE4_MOVES[m]!;
      const block = blockOf(move);
      if (isRedundant(block, last)) continue;
      const nextMiddle = table.middle[middle * moveCount + m]!;
      const nextOuter = table.outer[outer * moveCount + m]!;
      const edges = nextOuter * table.middleSize + nextMiddle;
      if (table.edgePruning[edges]! >= left) continue;
      const nextCentres = table.centres[centres * moveCount + m]!;
      const pattern = nextCentres * table.middleSize + nextMiddle;
      if (table.centrePruning[pattern]! >= left) continue;
      path.push(move);
      if (search(nextOuter, nextMiddle, nextCentres, left - 1, block))
        return true;
      path.pop();
    }
    return false;
  }

  for (let length = 0; ; length++)
    for (const end of ends) {
      const left = length - end.length;
      if (end.distance > left) continue;
      if (search(end.outer, end.middle, end.centres, left, end.lastBlock))
        return {
          steps: [...end.steps, ...path],
          state: after(end.state, path),
        };
    }
}

/** The corner in each place, whichever way it is twisted. */
const cornersOf = (state: State): number[] =>
  CORNER_NAMES.map((_, i) => Math.floor(state[3 * i]! / 3));

/** The edge that the piece in each of `places` is part of, numbered as in the 3x3x3. */
const edgesOf = (state: State, places: readonly number[]): number[] =>
  places.map((place) => {
    const piece = state[place]!;
    const isPart = (edge: string) =>
      [piece, partnerOf(piece)].some((p) => NAMES[p - EDGES]!.startsWith(edge));
    return EDGE_NAMES.findIndex(isPart);
  });

/** A state with its edges paired and its centres in place, as a 3x3x3. */
function asCube3(state: State): Cube {
  const corners: Orbit = {
    perm: cornersOf(state),
    // The first sticker of a corner is the one on U or D.
    ori: cornersOf(state).map((corner, i) => state.indexOf(3 * corner) - 3 * i),
  };
  const places = EDGE_NAMES.map((edge) => placeOn(edge, EDGES));
  const perm = edgesOf(state, places);
  const ori = places.map((place, i) =>
    NAMES[state[place]! - EDGES]!.startsWith(EDGE_NAMES[perm[i]!]!) ? 0 : 1,
  );
  return { corners, edges: { perm, ori } };
}

/** Moves that take a solved cube to `state`, up to a rotation. */
export function scrambleTo(state: State): string[] {
  let ends: Phase3End[] = [];
  // Once is enough, unless something very unlikely happens.
  for (let wanted = PHASE2_WAYS; ends.length === 0; wanted *= 2)
    ends = phase3(phases1And2(state, wanted), PHASE3_WAYS);
  const { steps, state: reduced } = phase4(ends);

  // The centres say how the reduced cube is held: as a 3x3x3 scrambled after this rotation.
  const held = getMoves().rotations.find((rotation) =>
    [0, 1, 2].every((face) => {
      const place = placeOn("URF"[face]!, CENTRES);
      return faceAt(rotation[place]!) === faceAt(reduced[place]!);
    }),
  )!;
  const cube3 = generate(asCube3(compose(invert(held), reduced)));
  return writeMoves([
    held,
    ...cube3.map((name) => MOVE_NAMES.indexOf(name)),
    ...[...steps]
      .reverse()
      .map((step) =>
        typeof step === "number" ? inverseMove(step) : invert(step),
      ),
  ]);
}
