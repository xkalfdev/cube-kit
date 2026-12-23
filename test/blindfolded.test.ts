import { beforeAll, describe, expect, test } from "bun:test";
import { scramble } from "../src/index";
import { box } from "./box-simulator";
import { count, expectUniform, isOdd, seeded } from "./helpers";
import { manyScrambles } from "./many-scrambles";

const AXES = ["UD", "RL", "FB"];
const axisOf = (move: string) =>
  AXES.find((axis) => axis.includes(move.replace(/^3/, "").charAt(0)));

/** Splits a scramble before the wide moves that turn the whole cube. */
function split(moves: string, wide: string): [body: string, end: string] {
  const [end = ""] =
    new RegExp(`( ${wide}[RF]w[2']?)?( ${wide}Uw[2']?)?$`).exec(moves) ?? [];
  return [moves.slice(0, moves.length - end.length), end.trim()];
}

const cube5 = box(5);
const middles = [..."URFDLB"].map((letter) =>
  cube5.places.findIndex(
    ({ face, position }) =>
      face === letter && position.filter((x) => x === 0).length === 2,
  ),
);
/** The colours that wide moves bring to the middles of the faces. */
const orientation = (end: string) => {
  const colours = cube5.colours(
    cube5.apply(end.replace(/(?<!3)([RFU]w)/g, "3$1")),
  );
  return middles.map((place) => colours[place]).join("");
};

for (const { type, size, wide, samples, body: normal } of [
  {
    type: "333bf",
    size: 3,
    wide: "",
    samples: 2400,
    body: /^[URFDLB][2']?( [URFDLB][2']?){1,20}$/,
  },
  {
    type: "444bf",
    size: 4,
    wide: "3",
    samples: 240,
    body: /^([URFDLB]|[URF]w)[2']?( ([URFDLB]|[URF]w)[2']?){30,54}$/,
  },
  {
    type: "555bf",
    size: 5,
    wide: "3",
    samples: 4800,
    body: /^[URFDLB]w?[2']?( [URFDLB]w?[2']?){59}$/,
  },
] as const) {
  describe(`scramble('${type}')`, () => {
    let parts: [body: string, end: string][];
    beforeAll(async () => {
      const scrambles = await manyScrambles(type, samples, 23);
      parts = scrambles.map((moves) => split(moves, wide));
    }, 120_000);

    test("is a normal scramble with at most two wide moves after it", () => {
      const { apply } = box(size);
      for (const [body, end] of parts) {
        expect(body).toMatch(normal);
        // Throws on a move that this cube doesn't have.
        apply(end);
      }
    });

    test("all 24 orientations are equally likely", () => {
      expectUniform(count(parts.map(([, end]) => orientation(end))), 24);
    });

    test("the wide moves don't cancel with the end of the scramble", () => {
      for (const [body, end] of parts)
        if (end)
          expect(axisOf(body.split(" ").at(-1)!)).not.toBe(
            axisOf(end.split(" ")[0]!),
          );
    });

    test("the same seed gives the same scramble, and different seeds differ", () => {
      const from = (seed: number) => scramble(type, { rng: seeded(seed) });
      expect(from(3)).toBe(from(3));
      expect(from(3)).not.toBe(from(4));
    });

    test("accepts only rng", () => {
      // @ts-expect-error the colours can't be chosen
      const call = () => scramble(type, { neutrality: "y" });
      expect(call).toThrow(/Unsupported option "neutrality"/);
    });
  });
}

test("the state of 333bf is random whatever the orientation", async () => {
  const { places, apply } = box(3);
  const corners = [
    ...places.keys().filter((i) => places[i]!.position.every((x) => x !== 0)),
  ];
  const scrambles = await manyScrambles("333bf", 4800, 24);
  const seen = scrambles.map((moves) => {
    const [, end] = split(moves, "");
    const state = apply(moves);
    // How the corner stickers lie, as seen from the middles of the faces.
    const upright = ["", "x", "x2", "x'", "z", "z'"]
      .flatMap((tilt) => ["", "y", "y2", "y'"].map((spin) => `${tilt} ${spin}`))
      .map((rotation) => apply(rotation, state))
      .find((held) =>
        held.every(
          (from, place) =>
            places[place]!.position.filter((x) => x === 0).length < 2 ||
            from === place,
        ),
      )!;
    return {
      end,
      at: upright.indexOf(corners[0]!),
      odd: isOdd(corners.map((place) => upright[place]!)),
    };
  });
  expectUniform(count(seen.map(({ at }) => at)), 24);
  expectUniform(count(seen.map(({ end, odd }) => `${end}/${odd}`)), 48);
}, 60_000);
