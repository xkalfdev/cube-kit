/** The 8 and 15 puzzles. Everything exported here is public. */
import { lazyScrambler, redraw } from "./options";
import { randomInt } from "./random";

/**
 * Where the empty space is, and then each tile of interest. Cells count from the top left, row by row. A solved
 * puzzle has its empty space at the bottom right.
 */
type Cells = readonly number[];

/** A row of tiles that slides as one, by how far the empty space moves to the right or, if not, down. */
interface Slide {
  readonly isAcross: boolean;
  readonly by: number;
}

function slide(cells: Cells, { isAcross, by }: Slide, width: number): Cells {
  const step = Math.sign(by) * (isAcross ? 1 : width);
  const [from = 0, ...tiles] = cells;
  return [
    from + step * Math.abs(by),
    ...tiles.map((tile) => {
      const passed = (tile - from) / step;
      const slides =
        Number.isInteger(passed) && passed > 0 && passed <= Math.abs(by);
      return slides ? tile - step : tile;
    }),
  ];
}

/** Everything the empty space can do in a rectangle. */
function slidesFrom(empty: number, width: number, height: number): Slide[] {
  const [x, y] = [empty % width, Math.floor(empty / width)];
  const others = (at: number, size: number, isAcross: boolean) =>
    Array.from({ length: size }, (_, to) => ({ isAcross, by: to - at })).filter(
      ({ by }) => by !== 0,
    );
  return [...others(x, width, true), ...others(y, height, false)];
}

/** A part of the solution, which only uses what is right of and below the corner `x`, `y`. */
interface Stage {
  readonly x: number;
  readonly y: number;
  /** Where the tiles to solve belong, counting cells in this part only. */
  readonly homes: readonly number[];
}

/** How many slides each arrangement of a stage's tiles needs, for a puzzle of `size` by `size`. */
function measure({ x, y, homes }: Stage, size: number) {
  const [width, height] = [size - x, size - y];
  const count = width * height;
  const indexOf = (cells: Cells) =>
    cells.reduce((index, cell) => index * count + cell, 0);
  const distances = new Uint8Array(count ** (homes.length + 1)).fill(255);
  // The last part ends with the empty space in its corner. Before that, it may be next to the solved tiles anywhere.
  const isLast = homes.length > width;
  let reached = Array.from({ length: count }, (_, i) => i)
    .filter((cell) => (isLast ? cell === count - 1 : !homes.includes(cell)))
    .map((cell) => indexOf([cell, ...homes]));
  for (const index of reached) distances[index] = 0;
  /** For each place of the empty space and each slide, the place it goes to and then where a tile in each place goes. */
  const slides = Array.from({ length: count }, (_, empty) =>
    slidesFrom(empty, width, height).map((by) =>
      slide([empty, ...Array(count).keys()], by, width),
    ),
  );
  const cells = new Array<number>(homes.length + 1).fill(0);
  for (let distance = 1; reached.length > 0; distance++) {
    const next: number[] = [];
    for (const index of reached) {
      for (let i = cells.length - 1, rest = index; i >= 0; i--) {
        cells[i] = rest % count;
        rest = (rest - cells[i]!) / count;
      }
      for (const to of slides[cells[0]!]!) {
        let moved = to[0]!;
        for (let i = 1; i < cells.length; i++)
          moved = moved * count + to[cells[i]! + 1]!;
        if (distances[moved] !== 255) continue;
        distances[moved] = distance;
        next.push(moved);
      }
    }
    reached = next;
  }

  /** The place in this part of a cell of the whole puzzle. */
  const local = (cell: number) =>
    (cell % size) - x + (Math.floor(cell / size) - y) * width;
  const tiles = homes.map(
    (home) => (home % width) + x + (Math.floor(home / width) + y) * size,
  );

  /** Solves this part of a puzzle, given by where its empty space and all of its tiles are. Adds to `solution`. */
  return (puzzle: Cells, solution: Slide[]): Cells => {
    for (;;) {
      const cells = [puzzle[0]!, ...tiles.map((tile) => puzzle[tile + 1]!)].map(
        local,
      );
      const left = distances[indexOf(cells)]!;
      if (left === 0) return puzzle;
      const next = slidesFrom(cells[0]!, width, height).find(
        (by) => distances[indexOf(slide(cells, by, width))]! < left,
      )!;
      solution.push(next);
      puzzle = slide(puzzle, next, size);
    }
  };
}

/** Turns a solution around: the moves that lead to where it starts, as the ways that tiles slide. */
function write(solution: readonly Slide[]): string[] {
  const joined: Slide[] = [];
  for (const next of solution) {
    const last = joined.at(-1);
    // Where one stage ends and the next begins, slides can go on or go back.
    if (!last || last.isAcross !== next.isAcross) joined.push(next);
    else {
      joined.pop();
      const by = last.by + next.by;
      if (by !== 0) joined.push({ ...last, by });
    }
  }
  return joined.toReversed().map(({ isAcross, by }) => {
    // Tiles go the other way than the empty space, and a scramble the other way than a solution.
    const way = isAcross ? (by > 0 ? "R" : "L") : by > 0 ? "D" : "U";
    return Math.abs(by) === 1 ? way : `${way}${Math.abs(by)}`;
  });
}

const slidingPuzzle = (size: number, stages: readonly Stage[]) =>
  lazyScrambler(() => {
    const solvers = stages.map((stage) => measure(stage, size));
    const count = size ** 2;
    const solved = [
      count - 1,
      ...Array.from({ length: count - 1 }, (_, i) => i),
    ];
    const tooEasy = [
      solved,
      ...slidesFrom(count - 1, size, size).map((by) => slide(solved, by, size)),
    ].map(String);
    return (rng) => {
      const start = redraw((r) => {
        const cells = [...solved];
        let isOdd = false;
        for (let i = count - 1; i > 0; i--) {
          const j = randomInt(r, i + 1);
          [cells[i], cells[j]] = [cells[j]!, cells[i]!];
          if (i !== j) isOdd = !isOdd;
        }
        // Every slide by one cell swaps the empty space with a tile, and moves it by one step.
        const steps = (cells[0]! % size) + Math.floor(cells[0]! / size);
        const canBeSolved = isOdd === (steps % 2 === 1);
        return canBeSolved && !tooEasy.includes(String(cells))
          ? cells
          : undefined;
      }, rng);
      const solution: Slide[] = [];
      solvers.reduce<Cells>((cells, solve) => solve(cells, solution), start);
      return write(solution);
    };
  });

/** Six of the last eight tiles. The other two can't be swapped alone, so they follow. */
const LAST_TILES = [0, 1, 2, 3, 4, 5];

/** `8puzzle`: a random state of the 8 puzzle that needs at least 2 moves, in as few as possible. */
export const scramble8puzzle = slidingPuzzle(3, [
  { x: 0, y: 0, homes: LAST_TILES },
]);

/** `15puzzle`: a random state of the 15 puzzle that needs at least 2 moves. */
export const scramble15puzzle = slidingPuzzle(4, [
  { x: 0, y: 0, homes: [0, 1, 2, 3] },
  { x: 0, y: 1, homes: [0, 4, 8] },
  { x: 1, y: 1, homes: LAST_TILES },
]);
