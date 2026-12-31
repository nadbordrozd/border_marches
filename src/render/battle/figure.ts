/**
 * The figure a stack is drawn as: which stage pixels its sprite paints, so
 * that a click on an enemy's body means the enemy and one beside its head
 * the hex behind (bead bzc.321.27). The masks are read once per picture.
 */

import { unitImage } from "./assets.ts";
import type { UnitImage } from "./assets.ts";
import type { Point } from "./geometry.ts";
import type { UnitView } from "./scene.ts";
import type { TagBox } from "./tags.ts";

/** A picture's painted pixels, facing right. */
export interface Mask {
  readonly w: number;
  readonly h: number;
  /** Row by row, true where the picture is painted ({@link GAP}s too). */
  readonly on: readonly boolean[];
  /** The painted box in the picture. */
  readonly box: TagBox;
}

/** A stack's figure on the stage. */
export interface Figure {
  readonly box: TagBox;
  covers(p: Point): boolean;
}

/** Pixels round the paint that count too: a thin spear is no hair's breadth. */
const SLACK = 2;
/** A gap in a row up to this wide belongs to it: between an arm and a head. */
const GAP = 10;
/** Fainter pixels than this (of 255) are not paint. */
const PAINTED = 64;

/** The mask of a picture's RGBA bytes; null when nothing is painted. */
export function maskOf(
  rgba: ArrayLike<number>,
  w: number,
  h: number,
): Mask | null {
  const on: boolean[] = [];
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++)
    for (let x = 0, last = w; x < w; x++) {
      const painted = (rgba[(y * w + x) * 4 + 3] ?? 0) >= PAINTED;
      on.push(painted);
      if (!painted) continue;
      if (last < x && x - last - 1 <= GAP)
        on.fill(true, y * w + last, y * w + x);
      last = x;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) return null;
  return { w, h, on, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

/** The mask standing with its picture's corner at (left, top). */
export function figureFrom(
  mask: Mask,
  left: number,
  top: number,
  flip: boolean,
): Figure {
  const { w, h, on, box } = mask;
  return {
    box: {
      x: left + (flip ? w - box.x - box.w : box.x),
      y: top + box.y,
      w: box.w,
      h: box.h,
    },
    covers(p) {
      const px = Math.floor(p.x - left);
      const x = flip ? w - 1 - px : px;
      const y = Math.floor(p.y - top);
      for (let dy = -SLACK; dy <= SLACK; dy++)
        for (let dx = -SLACK; dx <= SLACK; dx++) {
          const [cx, cy] = [x + dx, y + dy];
          if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
          if (on[cy * w + cx] === true) return true;
        }
      return false;
    },
  };
}

const masks = new WeakMap<HTMLImageElement, Mask | null>();

function maskOfImage(img: HTMLImageElement): Mask | null {
  const have = masks.get(img);
  if (have !== undefined) return have;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let mask: Mask | null = null;
  if (ctx !== null) {
    ctx.drawImage(img, 0, 0);
    const { width, height } = canvas;
    mask = maskOf(ctx.getImageData(0, 0, width, height).data, width, height);
  }
  masks.set(img, mask);
  return mask;
}

/** The figure of a stack as it stands, or null while its picture loads. */
export function figureOf(
  units: ReadonlyMap<string, UnitImage>,
  u: UnitView,
): Figure | null {
  const entry = unitImage(units, u.creatureId);
  const mask = entry === null ? null : maskOfImage(entry.img);
  if (entry === null || mask === null) return null;
  const flip = u.facing === "left";
  const at = spriteCorner(entry, u);
  return figureFrom(mask, at.left, at.top, flip);
}

/** Where the corner of a stack's picture is drawn, feet on its hex. */
export function spriteCorner(
  entry: UnitImage,
  u: UnitView,
): { left: number; top: number } {
  const f = entry.asset.feet;
  const footMid = (f.footLeft + f.footRight) / 2;
  const w = entry.img.naturalWidth;
  return {
    left: Math.round(u.x - (u.facing === "left" ? w - footMid : footMid)),
    top: Math.round(u.y - f.contactY - u.lift),
  };
}
