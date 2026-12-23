/** Writes shapes as SVG. */

export type Point = readonly [x: number, y: number];

/** A polygon or a circle in the plane, with y pointing down. */
export type Shape<Colour extends string> = {
  readonly colour: Colour;
  /** Black if left out. */
  readonly outline?: Colour | "none";
} & (
  | { readonly points: readonly Point[] }
  | { readonly middle: Point; readonly radius: number }
);

export interface Drawing<Colour extends string> {
  /** How wide the outlines are. */
  readonly line: number;
  /** Later ones cover earlier ones. */
  readonly shapes: readonly Shape<Colour>[];
  /** Short texts, by where their middles are. */
  readonly texts?: readonly { readonly text: string; readonly at: Point }[];
  /** Two opposite corners of a box that has room for every state, for puzzles that change their outline. */
  readonly box?: readonly [Point, Point];
}

/** Three decimals are plenty for shapes about one unit in size. */
const round = (value: number): number => Math.round(value * 1000) / 1000 + 0;

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
/** Makes any text safe as text or inside an attribute. */
const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (character) => ESCAPES[character]!);

/** With twice the room that the outline needs, or browsers cut some of a thin one off when they round the size. */
const rangeOf = (
  values: number[],
  line: number,
): [from: number, to: number] => [
  Math.min(...values) - line,
  Math.max(...values) + line,
];

/** The outermost points of a shape. */
const extentOf = (shape: Shape<string>): readonly Point[] => {
  if ("points" in shape) return shape.points;
  const [x, y] = shape.middle;
  return [
    [x - shape.radius, y - shape.radius],
    [x + shape.radius, y + shape.radius],
  ];
};

/** An image just large enough for the drawing and its outlines. `label` says what it shows. */
export function svgOf<Colour extends string>(
  { line, shapes, texts = [], box }: Drawing<Colour>,
  colours: Readonly<Record<Colour, string>>,
  label: string,
): string {
  const extent = box ?? shapes.flatMap(extentOf);
  const [left, right] = rangeOf(
    extent.map(([x]) => x),
    line,
  );
  const [top, bottom] = rangeOf(
    extent.map(([, y]) => y),
    line,
  );
  const viewBox = [left, top, right - left, bottom - top].map(round).join(" ");
  const drawn = shapes.map((shape) => {
    const { colour, outline } = shape;
    const stroke =
      outline &&
      ` stroke="${outline === "none" ? outline : escape(colours[outline])}"`;
    const fill = `fill="${escape(colours[colour])}"${stroke ?? ""}`;
    return "points" in shape
      ? `<polygon points="${shape.points.map((point) => point.map(round).join(",")).join(" ")}" ${fill}/>`
      : `<circle cx="${round(shape.middle[0])}" cy="${round(shape.middle[1])}" r="${round(shape.radius)}" ${fill}/>`;
  });
  const written = texts.map(
    ({ text, at: [x, y] }) =>
      `<text x="${round(x)}" y="${round(y)}">${escape(text)}</text>`,
  );
  const writing = `<g font-family="sans-serif" font-size="1.1" text-anchor="middle" dominant-baseline="central">${written.join("")}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${escape(label)}"><g stroke="#000" stroke-width="${line}" stroke-linejoin="round">${drawn.join("")}</g>${written.length > 0 ? writing : ""}</svg>`;
}
