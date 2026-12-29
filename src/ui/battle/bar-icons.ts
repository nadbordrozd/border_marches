/**
 * The action bar's own small pictures (bead border_marches-bzc.299): Wait,
 * Undo and the catapult have no content icon, and drew text glyphs that no
 * two fonts show alike. Drawn in code on the 32 px grid of the content
 * icons (docs/art/classes/icons.md): a dark outline, the light from the
 * bottom left, hard pixel edges.
 */

export type DrawnIcon = "wait" | "undo" | "catapult";

const INK = "#120d08";

/** A filled shape: its colour and its outline's points on the 32 px grid. */
type Shape = readonly [fill: string, points: string];

/** The dark silhouette of each picture, then its parts, back to front. */
const SHAPES: Readonly<Record<DrawnIcon, readonly Shape[]>> = {
  // An hourglass: gold caps, pale glass, the sand half run.
  wait: [
    [
      INK,
      "5,2 27,2 27,8 25,8 25,11 19,16 25,21 25,24 27,24 27,30 5,30 5,24 7,24 7,21 13,16 7,11 7,8 5,8",
    ],
    [
      "#a9c8d6",
      "9,8 23,8 23,10 17,15 17,17 23,22 23,24 9,24 9,22 15,17 15,15 9,10",
    ],
    ["#dff1f6", "9,8 12,8 12,11 15,14 15,15 9,10"],
    ["#dff1f6", "9,22 14,18 14,20 11,23 11,24 9,24"],
    [
      "#e8b23c",
      "12,10 21,10 17,14 17,21 21,23 21,24 11,24 11,23 15,21 15,14 12,11",
    ],
    ["#ffe08a", "11,23 14,21 15,21 15,24 11,24"],
    ["#c98f2a", "6,3 26,3 26,7 6,7"],
    ["#f6cf62", "6,3 24,3 24,5 6,5"],
    ["#c98f2a", "6,25 26,25 26,29 6,29"],
    ["#f6cf62", "6,25 24,25 24,27 6,27"],
  ],
  // An arrow that turns back on itself.
  undo: [
    [
      INK,
      "2,12 12,2 15,2 15,7 21,7 26,9 30,14 30,21 26,27 20,30 8,30 8,22 19,22 22,20 22,17 19,15 15,15 15,21 12,21 2,14",
    ],
    [
      "#e2a93a",
      "4,12 13,4 13,9 21,9 25,11 28,15 28,20 25,25 20,28 10,28 10,24 20,24 24,21 24,16 20,13 13,13 13,19 4,13",
    ],
    ["#ffe08a", "5,12 13,5 13,8 7,13"],
    ["#ffe08a", "13,9 21,9 24,11 20,11 13,11"],
    ["#b87b22", "10,26 20,26 25,22 28,17 28,20 25,25 20,28 10,28"],
  ],
  // The siege engine beside the field: wheels, frame, arm and stone.
  catapult: [
    [
      INK,
      "3,5 6,2 11,2 14,5 14,8 25,17 30,20 30,28 27,31 21,31 19,29 13,29 11,31 5,31 2,28 2,22 5,19 12,19 15,14 5,12 3,10",
    ],
    ["#8d8577", "5,5 7,4 10,4 12,6 12,9 10,11 7,11 5,9"],
    ["#b9b1a0", "5,6 7,4 9,4 9,6 7,8 5,8"],
    ["#a8743c", "10,11 13,9 26,19 24,21"],
    ["#d29a58", "10,11 11,10 25,20 24,21"],
    ["#7a4e26", "16,16 19,18 20,23 12,23"],
    ["#8f5e2f", "4,22 28,22 28,26 4,26"],
    ["#c08646", "4,22 28,22 28,24 4,24"],
    ["#6b4322", "4,24 7,23 10,23 12,25 12,28 10,30 6,30 4,28"],
    ["#b98348", "6,26 7,25 9,25 10,26 10,27 9,28 7,28 6,27"],
    ["#6b4322", "20,24 23,23 26,23 28,25 28,28 26,30 22,30 20,28"],
    ["#b98348", "22,26 23,25 25,25 26,26 26,27 25,28 23,28 22,27"],
  ],
};

const SVG_NS = "http://www.w3.org/2000/svg";

/** A drawn icon as an inline SVG, 32 CSS px square. */
export function drawnIcon(name: DrawnIcon): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("width", "32");
  svg.setAttribute("height", "32");
  svg.setAttribute("shape-rendering", "crispEdges");
  for (const [fill, points] of SHAPES[name]) {
    const shape = document.createElementNS(SVG_NS, "polygon");
    shape.setAttribute("fill", fill);
    shape.setAttribute("points", points);
    svg.append(shape);
  }
  return svg;
}
