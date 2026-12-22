/** Writes shapes as SVG. */

/** A polygon in the plane, with y pointing down. */
export interface Shape<Colour extends string> {
  readonly colour: Colour;
  readonly points: readonly (readonly [x: number, y: number])[];
}

const LINE_WIDTH = 0.1;

/** Three decimals are plenty for shapes about one unit in size. */
const round = (value: number): number => Math.round(value * 1000) / 1000 + 0;

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
/** Makes any text safe inside an attribute. */
const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (character) => ESCAPES[character]!);

/** An image of `shapes`, just large enough for them and their outlines. `label` says what it shows. */
export function svgOf<Colour extends string>(
  shapes: readonly Shape<Colour>[],
  colours: Readonly<Record<Colour, string>>,
  label: string,
): string {
  const points = shapes.flatMap((shape) => shape.points);
  const [left, right] = rangeOf(points.map(([x]) => x));
  const [top, bottom] = rangeOf(points.map(([, y]) => y));
  const viewBox = [left, top, right - left, bottom - top].map(round).join(" ");
  const polygons = shapes.map(
    ({ colour, points }) =>
      `<polygon points="${points.map((point) => point.map(round).join(",")).join(" ")}" fill="${escape(colours[colour])}"/>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${escape(label)}"><g stroke="#000" stroke-width="${LINE_WIDTH}" stroke-linejoin="round">${polygons.join("")}</g></svg>`;
}

const rangeOf = (values: number[]): [from: number, to: number] => [
  Math.min(...values) - LINE_WIDTH / 2,
  Math.max(...values) + LINE_WIDTH / 2,
];
