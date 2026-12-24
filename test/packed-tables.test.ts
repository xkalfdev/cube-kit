import { expect, test } from "bun:test";
import { pack, unpack } from "../src/tables/packed";
import { inFreshProcess } from "./helpers";

test.each([0, 1, 2, 3, 4, 100])(
  "a table of %d entries survives packing",
  (length) => {
    const table = Uint8Array.from({ length }, (_, i) => (i * 7) % 16);
    expect(unpack(pack(table))).toEqual(table);
  },
);

test("an entry that doesn't fit is refused", () => {
  expect(() => pack(Uint8Array.of(1, 16))).toThrow("fit in 4 bits");
});

test("imported tables are the ones that the solvers build", () => {
  const tablesAfter = (imports: string) =>
    inFreshProcess(`
      const load = (path) => import(${JSON.stringify(import.meta.resolve("../src/"))} + path);
      ${imports}
      const { hashes } = await load("../test/helpers.ts");
      const { imported } = await load("tables/packed.ts");
      const { getTables: get333 } = await load("333/tables.ts");
      const { getTables: get444 } = await load("444/tables.ts");
      const { buildSquares } = await load("sq1/squares.ts");
      return {
        imported: Object.keys(imported),
        tables: [get333(), get444(), buildSquares()].map((tables) => hashes(tables)),
      };
    `) as { imported: string[]; tables: unknown };
  const built = tablesAfter("");
  const imported = tablesAfter(
    'for (const name of ["333", "444", "sq1"]) await load("tables/" + name + ".ts");',
  );
  expect(built.imported).toEqual([]);
  expect(imported.imported.toSorted()).toEqual(["333", "444", "sq1"]);
  expect(imported.tables).toEqual(built.tables);
});
