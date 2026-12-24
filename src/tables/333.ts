/** Import this to make the first 3x3x3 scramble faster, for some 0.9 MB. */
import { packed333 } from "./macro" with { type: "macro" };
import { imported } from "./packed";

imported["333"] = packed333();
