import { expect, test } from "bun:test";
import { getTables } from "../../src/333/tables";

/** Every typed array in `value`, by its path. */
function hashes(value: object, path = ""): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [key, child] of Object.entries(value)) {
    if (child instanceof Uint8Array || child instanceof Uint16Array) {
      const hash = new Bun.CryptoHasher("sha256").update(child).digest("hex");
      found[path + key] = `${child.length} ${hash.slice(0, 16)}`;
    } else if (typeof child === "object") {
      Object.assign(found, hashes(child, `${path}${key}.`));
    }
  }
  return found;
}

// Any change here can change which scramble a seed gives.
test("the solver's tables keep their contents", () => {
  expect(hashes(getTables())).toEqual({
    "twist.moves": "39366 939129a843f648c4",
    "twist.conjugates": "17496 5b987f306ed1ff48",
    "flip.moves": "36864 9039eab0160efe07",
    "flip.conjugates": "16384 95765975d826fa48",
    "slice.moves": "8910 7a7895e54f83851d",
    "slice.conjugates": "3960 1e9430a1ec1710fa",
    twistClassOf: "2187 28761fae991653b7",
    flipClassOf: "2048 e866530d2948956a",
    twistSlicePruning: "160380 f1a2e00a8ddb4af5",
    flipSlicePruning: "166320 f2ba4bbbf25955d3",
    twistFlipPruning: "663552 ab73666c846a460f",
    cornerPermMoves: "403200 72f06149e6406f61",
    edgePermMoves: "403200 10d0ba7d3e4ed66b",
    slicePermMoves: "240 f65cc01382c8ccab",
    slicePermConjugates: "384 1ed6fcfb5a384a70",
    cornerSetConjugates: "2240 ce35285dc4db5058",
    cornerSetOf: "40320 016f8f0f7eb140fb",
    cornerPermClassOf: "40320 613c6135f4b2ab22",
    edgePermClassOf: "40320 ae1b82bb17ff9803",
    cornerSlicePruning: "66432 6cbcc5819cb202c0",
    edgeCornerSetPruning: "387520 41331ca7b07dda1c",
  });
});
