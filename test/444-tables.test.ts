import { expect, test } from "bun:test";
import { getTables } from "../src/444/tables";
import { hashes } from "./helpers";

// Any change here can change which scramble a seed gives.
test("the solver's tables keep their contents", () => {
  expect(hashes(getTables())).toEqual({
    "phase1.pruning": "735471 55dac3514e37d28b",
    "phase2.moves": "592020 e8f91f5b1be9c422",
    "phase2.pruning": "25740 250e3200ab4424fd",
    "axisCentres.indexOf": "256 a465a92cd7838a11",
    "axisCentres.axes.0.phase3": "1190 3131c08ca5141ff2",
    "axisCentres.axes.0.phase4": "910 8dc507d5a3222e7b",
    "axisCentres.axes.1.phase3": "1190 5c37b40a08eaf36d",
    "axisCentres.axes.1.phase4": "910 72341a096e8ba23d",
    "axisCentres.axes.2.phase3": "1190 47908c6612841173",
    "axisCentres.axes.2.phase4": "910 ecae32f1b022b282",
    sideOf: "48 630a033126d95001",
    "phase3.indexOf": "4096 03367a16eb716a14",
    "phase3.first": "8415 c3b1db6147aa7cb3",
    "phase3.second": "8415 5d976db378f705ff",
    "phase3.pruning": "17151750 c9f8019a4b54cd07",
    "phase4.outer": "524160 619eddede6ffd8ab",
    "phase4.middle": "624 97f4786646eacc94",
    "phase4.centres": "131040 8c2f958898787ab9",
    "phase4.edgePruning": "1935360 1dbf66eae3ae4256",
    "phase4.centrePruning": "483840 411dd102440909e9",
  });
});
