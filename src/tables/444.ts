/**
 * Import this to make the first 4x4x4 scramble faster, for some 0.5 MB. The solver needs the 3x3x3 tables too, but this
 * doesn't import them: the build would move them to a chunk, whose side effects bundlers drop.
 */
import { packed444 } from "./macro" with { type: "macro" };
import { imported } from "./packed";

imported["444"] = packed444();
