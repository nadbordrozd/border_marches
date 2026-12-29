/**
 * Canvases painted once and then drawn onto the stage in every frame. Kept
 * in main memory they cost a frame next to nothing; left on the graphics
 * card, each one drawn makes the browser hand over between canvases, about
 * 7 of the 10 ms of a still battle's frame (bead border_marches-bzc.314).
 */

/** The context of a canvas that is painted once and drawn often. */
export function stillContext(
  canvas: HTMLCanvasElement,
): CanvasRenderingContext2D | null {
  // The browser's own switch for a canvas kept in main memory.
  return canvas.getContext("2d", { willReadFrequently: true });
}

/** A finished picture, pixel for pixel, on such a canvas. */
export function stillCopy(picture: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = picture.width;
  copy.height = picture.height;
  const from = picture.getContext("2d");
  const to = stillContext(copy);
  if (from === null || to === null) return picture;
  // By its pixels: a drawn copy would still lean on the original.
  const { width, height } = picture;
  to.putImageData(from.getImageData(0, 0, width, height), 0, 0);
  return copy;
}
