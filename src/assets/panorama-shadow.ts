/**
 * The cast shadows of a town panorama (bead border_marches-bzc.274): the
 * low sun stands at the left, so every building throws a soft shadow to
 * the right over the ground, longer for a taller one, and darkens the
 * earth at its foot. Drawn on the land, under every building. Pure pixels,
 * so the town screen and the mock-up script share it.
 */
export interface ShadowCaster {
  /** The sprite's box in panorama pixels. */
  readonly left: number;
  readonly top: number;
  readonly w: number;
  readonly h: number;
}

/** How far right a shadow reaches, per pixel of height, and how far back. */
const REACH = 0.8;
const RISE = 0.16;
/** Height above which a tower throws no longer a shadow. */
const TALL = 84;
/** The darkest the ground gets (0 to 1), and how soft the edge is (px). */
const DEPTH = 0.58;
const SOFT = 2;

/**
 * The colour of a shadow where the layout names none (`shadow`): a warm dark
 * violet, never black.
 */
export type ShadowColour = readonly [number, number, number];
export const SHADOW_RGB: ShadowColour = [30, 20, 38];

/** Averages each value of a row or column with the `r` on either side. */
function blurLine(
  field: Float32Array,
  start: number,
  stride: number,
  count: number,
  r: number,
): void {
  const line = new Float32Array(count);
  for (let i = 0; i < count; i += 1) line[i] = field[start + i * stride] ?? 0;
  let sum = 0;
  for (let i = -r; i < count; i += 1) {
    sum += (line[i + r] ?? 0) - (line[i - r - 1] ?? 0);
    if (i >= 0) field[start + i * stride] = sum / (2 * r + 1);
  }
}

/** A box blur of radius r along rows, then columns. */
function blur(field: Float32Array, w: number, h: number, r: number): void {
  for (let y = 0; y < h; y += 1) blurLine(field, y * w, 1, w, r);
  for (let x = 0; x < w; x += 1) blurLine(field, x, w, h, r);
}

/**
 * The shadow of the whole town on a `w` x `h` land: one opacity a pixel,
 * 0 to 255. Shadows that meet do not add up.
 */
export function castShadows(
  w: number,
  h: number,
  casters: readonly ShadowCaster[],
): Uint8ClampedArray {
  const shade = new Float32Array(w * h);
  const mark = (x: number, y: number, dark: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    shade[i] = Math.max(shade[i] ?? 0, dark);
  };
  for (const c of casters) {
    // The footprint, a flat ellipse, swept along the ground to the right
    // and a little back; it narrows and fades towards the building's top.
    const rx = c.w * 0.5;
    const ry = Math.max(4, c.w * 0.15);
    const cx = c.left + c.w / 2 + 2;
    const cy = c.top + c.h - 1 - ry * 0.8;
    const reach = Math.min(TALL, c.h) * REACH;
    for (let step = 0; step <= reach; step += 1) {
      const t = step / reach;
      const [ax, ay] = [rx * (1 - 0.5 * t), ry * (1 - 0.35 * t)];
      const [x0, y0] = [cx + step, cy - step * RISE];
      const dark = 1 - 0.45 * t;
      for (let y = Math.ceil(y0 - ay); y <= y0 + ay; y += 1) {
        const half = ax * Math.sqrt(Math.max(0, 1 - ((y - y0) / ay) ** 2));
        for (let x = Math.ceil(x0 - half); x <= x0 + half; x += 1)
          mark(x, y, dark);
      }
    }
  }
  blur(shade, w, h, SOFT);
  blur(shade, w, h, 1);
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < out.length; i += 1)
    out[i] = Math.round((shade[i] ?? 0) * DEPTH * 255);
  return out;
}
