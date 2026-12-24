/** Runs while the package is built, so that the tables can't differ from what the solvers would build themselves. */
import { getTables as get333 } from "../333/tables";
import { getTables as get444 } from "../444/tables";
import { buildSquares } from "../sq1/squares";
import { pack, type PackedTables } from "./packed";

export function packed333(): PackedTables["333"] {
  const tables = get333();
  return {
    twistSlicePruning: pack(tables.twistSlicePruning),
    flipSlicePruning: pack(tables.flipSlicePruning),
    twistFlipPruning: pack(tables.twistFlipPruning),
    cornerSlicePruning: pack(tables.cornerSlicePruning),
    edgeCornerSetPruning: pack(tables.edgeCornerSetPruning),
  };
}

export const packed444 = (): PackedTables["444"] => ({
  phase1: pack(get444().phase1.pruning),
});

export const packedSq1 = (): PackedTables["sq1"] => ({
  squares: pack(buildSquares().pruning),
});
