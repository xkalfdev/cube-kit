import { describe, expect, test } from "bun:test";
import { drawScramble, scramble } from "../../src/index";
import { apply, DIALS } from "../clock/simulator";
import { seeded, times } from "../helpers";
import { circlesOf, shapesOf, steps, textsOf } from "./svg";

const FRONT = { dial: "#ccddee", hand: "#113366" };
const BACK = { dial: "#113366", hand: "#ccddee" };

/** What the image shows, side by side: each has the colours of its dials and their hours in reading order. */
function read(svg: string) {
  const circles = circlesOf(svg);
  const largest = Math.max(...circles.map(({ radius }) => radius));
  const dials = circles.filter(({ radius }) => radius === largest);
  const hands = shapesOf(svg).filter(({ x, y }) =>
    dials.some((d) => Math.hypot(d.x - x, d.y - y) < d.radius / 2),
  );
  const columns = steps(dials.map(({ x }) => x));
  expect(dials).toHaveLength(18);
  expect(columns).toHaveLength(6);
  expect(hands).toHaveLength(18);
  return [columns.slice(0, 3), columns.slice(3)].map((xs) => {
    const own = dials
      .filter(({ x }) => xs.some((column) => Math.abs(column - x) < 0.01))
      .toSorted((a, b) => (Math.abs(a.y - b.y) > 0.01 ? a.y - b.y : a.x - b.x));
    const hours = own.map((dial) => {
      const hand = hands.find(
        (h) => Math.hypot(dial.x - h.x, dial.y - h.y) < dial.radius / 2,
      )!;
      // The tip is the corner furthest away.
      const [x, y] = hand.corners
        .map(([x, y]) => [x - dial.x, y - dial.y] as const)
        .toSorted((a, b) => Math.hypot(...b) - Math.hypot(...a))[0]!;
      expect(Math.hypot(x, y)).toBeLessThan(dial.radius);
      const hour = (Math.atan2(x, -y) * 6) / Math.PI;
      expect(Math.abs(hour - Math.round(hour))).toBeLessThan(0.01);
      return (Math.round(hour) + 12) % 12;
    });
    return { fills: [...new Set(own.map(({ fill }) => fill))], hours, own };
  });
}

function expected(moves: string) {
  const state = moves ? apply(moves) : DIALS.map(() => 0);
  const turned =
    moves.split(" ").filter((move) => move === "y2").length % 2 === 1;
  const sides = turned
    ? (["back", "front"] as const)
    : (["front", "back"] as const);
  return sides.map((side) => ({
    fills: [side === "front" ? FRONT.dial : BACK.dial],
    // Seen from behind, left and right trade places.
    hours: [1, 0, -1].flatMap((y) =>
      (side === "front" ? [-1, 0, 1] : [1, 0, -1]).map(
        (x) =>
          state[
            DIALS.findIndex((d) => d.side === side && d.x === x && d.y === y)
          ]!,
      ),
    ),
  }));
}

const PINS = ["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"];

describe("clock", () => {
  test("every dial shows its hour, with the side in front first", () => {
    const rng = seeded(43);
    const moves = PINS.flatMap((pins) => [`${pins}1+`, `${pins}4-`]);
    for (const scrambled of [
      ...["", "y2", "UR3+ y2 y2 L2-"],
      ...moves,
      ...moves.map((move) => `DL2+ y2 ${move}`),
      ...times(40, () => scramble("clock", { rng })),
    ])
      expect(
        read(drawScramble("clock", scrambled)).map(({ fills, hours }) => ({
          fills,
          hours,
        })),
      ).toEqual(expected(scrambled));
  });

  test("says which side is in front", () => {
    const [first, second, ...others] = textsOf(
      drawScramble("clock", "UR1+ y2"),
    );
    expect([first!.text, second!.text, others]).toEqual(["front", "back", []]);
    expect(first!.x).toBeLessThan(second!.x);
  });

  test("the pins are down in front, and so up at the back", () => {
    const colours = { pinUp: "up", pinDown: "down" };
    const pins = circlesOf(drawScramble("clock", "UR1+ y2 U2-", { colours }))
      .filter(({ fill }) => fill === "up" || fill === "down")
      .toSorted((a, b) => a.x - b.x)
      .map(({ fill }) => fill);
    expect(pins).toEqual([...Array(4).fill("down"), ...Array(4).fill("up")]);
  });

  test("marks 12 o'clock on every dial", () => {
    const svg = drawScramble("clock", "UR1+");
    for (const { x, y, radius } of read(svg).flatMap(({ own }) => own)) {
      const marks = circlesOf(svg).filter(
        (mark) =>
          mark.radius < radius / 4 &&
          Math.hypot(mark.x - x, mark.y - y) < radius * 1.3,
      );
      expect(marks).toHaveLength(1);
      expect(marks[0]!.x).toBeCloseTo(x, 2);
      expect(marks[0]!.y).toBeLessThan(y);
    }
  });

  test("all its colours can be replaced", () => {
    for (const name of [
      "front",
      "frontDial",
      "frontHand",
      "back",
      "backDial",
      "backHand",
      "pinUp",
      "pinDown",
    ] as const)
      expect(
        drawScramble("clock", "", { colours: { [name]: "tomato" } }),
      ).toContain(`fill="tomato"`);
    // @ts-expect-error a cube's name
    expect(() => drawScramble("clock", "", { colours: { U: "red" } })).toThrow(
      /"U".*pinUp/,
    );
  });

  test("anything else throws an error naming it", () => {
    for (const move of ["UR", "UR7+", "UR3", "3+", "RU3+", "y", "x2", "all3+"])
      expect(() => drawScramble("clock", `UR1+ ${move}`)).toThrow(`"${move}"`);
  });
});
