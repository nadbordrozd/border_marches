/**
 * The darkened look of stacks that cannot be chosen while a spell is aimed.
 * A canvas filter on the stage costs about 20 ms a stack in every frame
 * (bead border_marches-bzc.314), so each sprite is darkened once on a
 * canvas of its own size and that copy is drawn instead.
 *
 * A look is an image of its own (a sprite, its mirror image, its frost
 * tint, a sleeper's "z"), so a stack that turns or thaws asks for another
 * copy; the copies not drawn for longest are dropped.
 */

import { stillContext } from "../still.ts";

const BRIGHTNESS = 0.45;
const SATURATION = 0.55;
const FILTER = `brightness(${BRIGHTNESS}) saturate(${SATURATION})`;

/** Copies kept: more than one field shows (about 20 stacks, two looks). */
export const DIM_KEPT = 64;

type Source = CanvasImageSource & { width: number; height: number };

const copies = new Map<Source, HTMLCanvasElement>();

/** A darkened copy of an image, pixel for pixel (made once, then kept). */
export function dimmed(img: Source): HTMLCanvasElement {
  let copy = copies.get(img);
  if (copy === undefined) {
    copy = document.createElement("canvas");
    copy.width = img.width;
    copy.height = img.height;
    const ctx = stillContext(copy);
    if (ctx) {
      ctx.filter = FILTER;
      ctx.drawImage(img, 0, 0);
    }
  } else copies.delete(img);
  // Last drawn, last dropped.
  copies.set(img, copy);
  if (copies.size > DIM_KEPT)
    for (const oldest of copies.keys()) {
      copies.delete(oldest);
      break;
    }
  return copy;
}

/** The same look for a plain colour, as CSS `r, g, b` (0..255 each). */
export function dimRgb(r: number, g: number, b: number): string {
  // The grey weights of the CSS filter functions.
  const grey = 0.213 * r + 0.715 * g + 0.072 * b;
  return [r, g, b]
    .map((v) => Math.round(BRIGHTNESS * (grey + SATURATION * (v - grey))))
    .join(", ");
}
