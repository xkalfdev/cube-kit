/**
 * A Clock built from its gears. It knows nothing about which dials a move should turn: it follows the connections
 * from the wheel that is turned. Shares no code with the package.
 */

/** `x` runs from left to right and `y` from bottom to top, both as seen from the side that starts in front. */
interface Dial {
  side: "front" | "back";
  x: number;
  y: number;
}

const AXIS = [-1, 0, 1];
export const DIALS: Dial[] = (["front", "back"] as const).flatMap((side) =>
  AXIS.flatMap((y) => AXIS.map((x) => ({ side, x, y }))),
);

const isCorner = ({ x, y }: Dial) => x !== 0 && y !== 0;

/** A corner dial of the back always follows the one in front of it, so its position is not independent. */
export const INDEPENDENT = DIALS.flatMap((dial, i) =>
  dial.side === "back" && isCorner(dial) ? [] : [i],
);

/** The corners each name in Regulation 12g2 stands for, as [x, y] seen from the side in front. */
const PIN_NAMES: Record<string, [number, number][]> = {
  UR: [[1, 1]],
  DR: [[1, -1]],
  DL: [[-1, -1]],
  UL: [[-1, 1]],
  U: [
    [-1, 1],
    [1, 1],
  ],
  R: [
    [1, 1],
    [1, -1],
  ],
  D: [
    [-1, -1],
    [1, -1],
  ],
  L: [
    [-1, 1],
    [-1, -1],
  ],
  ALL: [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ],
};

const at = (x: number, y: number) => `${x},${y}`;

/**
 * Applies moves to a solved Clock and returns the hour of every dial in `DIALS`, clockwise as seen from its own
 * side. Pins can be set without turning, as in `UR DL 3+`, since 12g2 and 12g3 are separate steps.
 */
export function apply(scramble: string): number[] {
  const hours = DIALS.map(() => 0);
  let facing: Dial["side"] = "front";
  /** The pins that stick out of the side in front. All others stick out of the other side. */
  let up = new Set<string>();

  /** Whether turning one of two dials turns the other directly. */
  const joined = (a: Dial, b: Dial): boolean => {
    if (a.side !== b.side) return isCorner(a) && a.x === b.x && a.y === b.y;
    return [-1, 1].some((x) =>
      [-1, 1].some((y) => {
        const sticksOut = up.has(at(x, y)) === (a.side === facing);
        const touches = (dial: Dial) =>
          (dial.x === x || dial.x === 0) && (dial.y === y || dial.y === 0);
        return sticksOut && touches(a) && touches(b);
      }),
    );
  };

  for (const token of scramble.split(" ")) {
    if (token === "y2") {
      facing = facing === "front" ? "back" : "front";
      up = new Set();
      continue;
    }
    const [, pins, amount, sign] =
      /^(UR|DR|DL|UL|U|R|D|L|ALL)?(?:(\d+)([+-]))?$/.exec(token) ?? [];
    if (!pins && !amount) throw new Error(`Not a Clock move: "${token}"`);
    // Turned around, what is on the left is on the right as seen from the side that started in front.
    for (const [x, y] of pins ? (PIN_NAMES[pins] ?? []) : [])
      up.add(at(facing === "front" ? x : -x, y));
    if (!amount) continue;

    const wheel = DIALS.findIndex(
      (dial) => dial.side === facing && up.has(at(dial.x, dial.y)),
    );
    if (wheel < 0) throw new Error(`No pin is up for "${token}"`);
    const moving = new Set([wheel]);
    // A set also visits what is added to it on the way.
    for (const i of moving)
      DIALS.forEach((dial, j) => {
        if (joined(DIALS[i]!, dial)) moving.add(j);
      });
    const clockwise = Number(amount) * (sign === "+" ? 1 : -1);
    for (const i of moving) {
      const seen = DIALS[i]!.side === facing ? clockwise : -clockwise;
      hours[i] = (((hours[i]! + seen) % 12) + 12) % 12;
    }
    up = new Set();
  }
  return hours;
}
