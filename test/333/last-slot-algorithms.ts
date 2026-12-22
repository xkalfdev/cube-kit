import type {
  EolsCaseName,
  F2lCaseName,
  VlsCaseName,
  WvlsCaseName,
} from "../../src/index";

/**
 * An algorithm for each F2L case by its number in the public list at https://www.speedcubedb.com/a/3x3/F2L.
 * Each is a different one of the listed algorithms than the package uses.
 */
export const F2L_ALGORITHMS: Record<F2lCaseName, string> = {
  "1": "R' F R F'",
  "2": "F R' F' R",
  "3": "y' R' U' R y",
  "4": "y' Fw R Fw' y",
  "5": "U' R U R' U R' F R F'",
  "6": "U' Rw U' R' U R U Rw'",
  "7": "M' U' M U2 Rw U' Rw'",
  "8": "Rw' U2 R2 U R2 U Rw",
  "9": "F R U R' U' F' R U' R'",
  "10": "U2 R U' R' U' R U R'",
  "11": "F' U L' U2 L U2 F",
  "12": "R' U2 R2 U R2 U R",
  "13": "M' U' R U R' U2 R U' Rw'",
  "14": "U' R2 D R' U R D' R2",
  "15": "M U Rw U' Rw' U' M'",
  "16": "U M' U R U' Rw' U' R U R'",
  "17": "y2 L U2 L' U' L U L' y2",
  "18": "R' F R F' R U' R' U R U' R'",
  "19": "U R U2 R2 F R F'",
  "20": "U' R U' R2 F R F' R U' R'",
  "21": "R B U2 B' R'",
  "22": "F' L' U2 L F",
  "23": "U2 R2 U2 R' U' R U' R2",
  "24": "U F' L' U L F R U R'",
  "25": "R' F' R U R U' R' F",
  "26": "U R U' R' F R' F' R",
  "27": "y' Fw R' Fw' U Fw R' Fw' y",
  "28": "R U R' U' F R' F' R",
  "29": "R' F R F' U R U' R'",
  "30": "U' R U2 R' U2 R U R'",
  "31": "R U' R' U y' R' U R y",
  "32": "R2 U R2 U R2 U2 R2",
  "33": "y R' D R U' R' D' R y'",
  "34": "U R' D' R U' R' D R",
  "35": "U2 R U R' F R' F' R",
  "36": "U2 R' F R F' U2 R U R'",
  "37": "R' F R F' R U' R' U R U' R' U2 R U' R'",
  "38": "R2 U2 R' U' R U' R' U2 R'",
  "39": "R U2 R U R' U R U2 R2",
  "40": "Rw U' Rw' U2 Rw U Rw' R U R'",
  "41": "R U' R' Rw U' Rw' U2 Rw U Rw'",
  solved: "",
};

/**
 * The F2L cases whose slot edge is oriented, checked against the algorithms above.
 */
export const ORIENTED_F2L: readonly EolsCaseName[] = [
  ...(["1", "4", "5", "7", "10", "12", "14", "15", "17", "19", "21"] as const),
  ...(["23", "25", "27", "30", "32", "33", "34", "38", "39"] as const),
  "solved",
];

/**
 * Winter Variation algorithms from https://www.speedcubedb.com/a/3x3/WV, whose cases 1 to 27 are in this order.
 * Each inserts the pair and orients the last layer.
 */
export const WV_ALGORITHMS: Record<WvlsCaseName, string> = {
  UUU: "U L' U2 R U R' U2 L",
  UUF: "U R U' R'",
  UUR: "R' F R U R U' R' F'",
  URU: "U R2 D R' U' R D' R2",
  UBU: "U R U' R' U R' U' R U' R' U2 R",
  BUU: "R U' R' U2 R U' R' U2 R U R'",
  LUU: "U R U R' U' R U' R'",
  BRU: "U2 R U' R' U R U2 R'",
  LRU: "U2 F' R U2 R' U2 R' F R",
  BBU: "U R U R2 U' R2 U' R2 U2 R",
  LBU: "U2 R' U' R2 U' R2 U2 R",
  BUF: "R' F2 R F2 U L' U L",
  LUF: "U2 R U2 R2 U' R U' R' U2 R",
  BUR: "U2 R2 D R' U2 R D' R2",
  LUR: "L' U R U' R' L",
  URF: "U R' D' R U R' D R2 U2 R'",
  UBF: "R' F' R U2 R U2 R' F",
  URR: "U2 R U2 R'",
  UBR: "R' F2 R2 U' R' U' R U R' F2",
  BRF: "U R U' R' U' R U R' U R U2 R'",
  BRR: "U R U' R2 U2 R U R' U R",
  LRF: "U R U R D R' U2 R D' R2",
  LRR: "R2 U R' U R' U' R U R U2 R2",
  BBF: "U2 R U' R' U R U' R' U R U2 R'",
  BBR: "U2 R U2 R2 U2 R U R' U R",
  LBF: "U R U' R2 U' R U' R' U2 R",
  LBR: "U R U R' U' R U R' U' R U' R'",
};

/**
 * Two VLS algorithms for each set of flipped edges, from the lists linked at
 * https://www.speedcubedb.com/a/3x3/VLS. Each inserts the pair and orients the last layer.
 */
export const VLS_ALGORITHMS: Partial<Record<VlsCaseName, string>> = {
  "LUR-L": "R' F R F'",
  "UUF-L": "L R' F R F' L'",
  "BUU-B": "R' U' F U R U' F'",
  "UBR-B": "U F' U2 F R U' R'",
  "UBR-R": "U R B U' B' R'",
  "UUR-R": "U F' U F R U' R'",
  "LUU-LB": "R' U' F U R2 U' R' F'",
  "LBU-LB": "U R U R' U2 R' F R F'",
  "LBU-LR": "R' F R2 U R' U' F'",
  "LUF-LR": "U R U' R2 U' F' U F R",
  "URF-BR": "U2 F R' F' R2 U2 R'",
  "UBR-BR": "U R U' R2 F' U' F U R",
  "UBR-LBR": "U2 F' L' U2 L F R U2 R'",
  "LRR-LBR": "U2 F' U2 F R U' R2 F R F'",
};
