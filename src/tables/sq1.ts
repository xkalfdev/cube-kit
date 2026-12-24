/** Import this to make the first Square-1 scramble faster, for some 1.4 MB. */
import { packedSq1 } from "./macro" with { type: "macro" };
import { imported } from "./packed";

imported.sq1 = packedSq1();
