/**
 * Pruning tables that an app has imported, so that solvers needn't build them. They take most of the time of a first
 * scramble in engines without a JIT, but are too large for every app to carry.
 */

/** A pruning table with 3 entries of 4 bits in every 2 characters. */
export interface Packed {
  readonly length: number;
  readonly text: string;
}

/** Each character holds 6 bits, counted from this one. */
const FIRST_CHARACTER = 48;

export function pack(table: Uint8Array): Packed {
  let text = "";
  for (let i = 0; i < table.length; i += 3) {
    let bits = 0;
    for (let j = i; j < i + 3; j++) {
      const entry = table[j] ?? 0;
      if (entry > 15) throw new Error("An entry doesn't fit in 4 bits");
      bits = bits * 16 + entry;
    }
    text += String.fromCharCode(
      FIRST_CHARACTER + (bits >> 6),
      FIRST_CHARACTER + (bits & 63),
    );
  }
  return { length: table.length, text };
}

export function unpack({ length, text }: Packed): Uint8Array {
  const table = new Uint8Array(length);
  // What goes past the end of the table is ignored.
  for (let i = 0, entry = 0; i < text.length; i += 2, entry += 3) {
    const bits =
      ((text.charCodeAt(i) - FIRST_CHARACTER) << 6) |
      (text.charCodeAt(i + 1) - FIRST_CHARACTER);
    table[entry] = bits >> 8;
    table[entry + 1] = (bits >> 4) & 15;
    table[entry + 2] = bits & 15;
  }
  return table;
}

/** The solvers that can use packed tables, with the names of those. */
export interface PackedTables {
  "333": Record<
    | "twistSlicePruning"
    | "flipSlicePruning"
    | "twistFlipPruning"
    | "cornerSlicePruning"
    | "edgeCornerSetPruning",
    Packed
  >;
  "444": Record<"phase1", Packed>;
  sq1: Record<"squares", Packed>;
}

/** What has been imported so far. */
export const imported: Partial<PackedTables> = {};
