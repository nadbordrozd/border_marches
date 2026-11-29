/**
 * Things on the water (bead border_marches-bzc.201, docs/design/NAVAL.md
 * section 25): nothing on the sea may look as if it floats above the water
 * or stands on it. A sea sprite either sits IN the water or stands on a
 * rock with foam round it, like the Sirens' Rock, the Pearl Bed and the
 * Buoy, whose art carries its own foam band.
 *
 * This module is the pure pixel side: it paints a copy of a sprite on a
 * slightly larger canvas (see {@link seaBox}), at the art's own pixel size
 * (never scaled), in one of three ways:
 *
 * - **sink**: the sprite is cut at a wavy waterline `depth` px above its
 *   foot. Below it the sprite fades out, tinted by the water; a foam line
 *   runs across it where it meets the water, and a foam ring and a broken
 *   ripple ring lie round it (their back halves behind it, their front
 *   halves over it). For pickups half under water and the sea guardians.
 * - **collar**: a site whose art has no foam band of its own gets one, as
 *   the reef rocks have (reefs.ts): a frayed foam ellipse under its base, a
 *   frayed foam line over its lowest pixels, a broken ripple ring round it.
 * - **perch**: a creature that suits it sits on a rock of the reefs (the
 *   rock collared as above), its feet on the rock's top.
 * - **under**: a weed lying just under the surface (sea scenery): the
 *   whole sprite faint and tinted by the water, no foam.
 *
 * Everything is a function of the pixels and the numbers given, so a map
 * always draws the same. No shadow is drawn with any of them: a shadow on
 * the water is what made a sprite look as if it hovered.
 */

/** An RGBA image (row-major, 4 bytes a pixel). */
export interface Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export type SeaMode = "sink" | "collar" | "perch" | "under";

/** A rock a creature perches on (a reef rock, src/assets/reefs.ts). */
export interface SeaRock {
  readonly key: string;
  readonly w: number;
  readonly h: number;
  /** Rows below the rock's top where the creature's feet stand. */
  readonly seat: number;
}

/** How a sprite is drawn on the water: the input of {@link paintSea}. */
export interface SeaBake {
  /** The source image's key. */
  readonly base: string;
  readonly w: number;
  readonly h: number;
  readonly mode: SeaMode;
  /** The source pixel on its ground line under its middle (its foot). */
  readonly footX: number;
  readonly footY: number;
  /** Sink: the rows above the foot that are under water. */
  readonly depth: number;
  /** Perch: the rock under the creature. */
  readonly rock?: SeaRock;
  /**
   * Scenery: this share of the way to the water's colour (sea-scenery.ts),
   * so it stays calmer than the pickups.
   */
  readonly calm?: number;
}

/** Where the painted copy lies against its source. */
export interface SeaBoxGeometry {
  readonly w: number;
  readonly h: number;
  /** The source's top-left corner in the copy. */
  readonly ox: number;
  readonly oy: number;
  /** The copy's pixel in the middle of its waterline. */
  readonly waterX: number;
  readonly waterY: number;
}

export const SEA_PAINT = {
  /** Room round the source for the rings: sides, top, bottom. */
  pad: { side: 14, top: 2, bottom: 10 },
  /** Under the waterline the sprite fades out over this many rows ... */
  ghostRows: 9,
  /** ... from this much of its alpha ... */
  ghostAlpha: 0.42,
  /** ... its colour this far toward the water's. */
  ghostTint: 0.55,
  water: [38, 104, 140] as const,
  foam: [242, 252, 253] as const,
  foamAlpha: 0.95,
  ripple: [228, 248, 250] as const,
  rippleAlpha: 0.62,
  /** The foam ring is this much wider than the sprite at the waterline. */
  ringGrow: 4,
  /** The ripple ring lies this much outside the foam ring. */
  rippleGrow: { x: 6, y: 3 },
  /** Under: the alpha and the tint of a weed under the surface. */
  underAlpha: 0.55,
  underTint: 0.35,
} as const;

/** The size of the copy and where its source and waterline lie in it. */
export function seaBox(bake: SeaBake): SeaBoxGeometry {
  const { side, top, bottom } = SEA_PAINT.pad;
  if (bake.mode === "perch" && bake.rock !== undefined) {
    const rock = bake.rock;
    // The rock's top row: the creature's feet stand `seat` rows below it.
    const rockTop = bake.footY - rock.seat;
    const rockLeft = bake.footX - Math.floor(rock.w / 2);
    const x0 = Math.min(0, rockLeft);
    const x1 = Math.max(bake.w, rockLeft + rock.w);
    const y1 = Math.max(bake.h, rockTop + rock.h);
    const ox = side - x0;
    const oy = top;
    return {
      w: x1 - x0 + 2 * side,
      h: y1 + top + bottom,
      ox,
      oy,
      waterX: ox + bake.footX,
      waterY: oy + rockTop + rock.h - 1,
    };
  }
  const ox = side;
  const oy = top;
  return {
    w: bake.w + 2 * side,
    h: bake.h + top + bottom,
    ox,
    oy,
    waterX: ox + bake.footX,
    waterY: oy + bake.footY - (bake.mode === "sink" ? bake.depth : 0),
  };
}

/** A whole-number hash of three integers (a small avalanche mix). */
function hash(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The waterline's gentle wave: -1, 0 or +1 rows at column x. */
export function waveAt(x: number): number {
  return Math.round(Math.sin((x * 2 * Math.PI) / 15));
}

function blank(width: number, height: number): Raster {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

/** Blends one pixel over the copy ("source over"). */
function over(
  out: Raster,
  x: number,
  y: number,
  rgb: readonly [number, number, number],
  alpha: number,
): void {
  if (x < 0 || y < 0 || x >= out.width || y >= out.height || alpha <= 0) return;
  const o = (y * out.width + x) * 4;
  const a0 = (out.data[o + 3] ?? 0) / 255;
  const a = Math.min(1, alpha);
  const outA = a + a0 * (1 - a);
  for (let c = 0; c < 3; c += 1) {
    const under = out.data[o + c] ?? 0;
    out.data[o + c] = Math.round(
      ((rgb[c] ?? 0) * a + under * a0 * (1 - a)) / outA,
    );
  }
  out.data[o + 3] = Math.round(outA * 255);
}

const alphaAt = (src: Raster, x: number, y: number): number =>
  x < 0 || y < 0 || x >= src.width || y >= src.height
    ? 0
    : (src.data[(y * src.width + x) * 4 + 3] ?? 0);

/** Copies source pixels (all, or those `keep` takes) into the copy. */
function stamp(
  out: Raster,
  src: Raster,
  ox: number,
  oy: number,
  pixel: (
    x: number,
    y: number,
    rgba: readonly [number, number, number, number],
  ) => readonly [number, number, number, number] | null = (_x, _y, p) => p,
): void {
  for (let y = 0; y < src.height; y += 1)
    for (let x = 0; x < src.width; x += 1) {
      const i = (y * src.width + x) * 4;
      const a = src.data[i + 3] ?? 0;
      if (a === 0) continue;
      const p = pixel(x, y, [
        src.data[i] ?? 0,
        src.data[i + 1] ?? 0,
        src.data[i + 2] ?? 0,
        a,
      ]);
      if (p === null) continue;
      over(out, x + ox, y + oy, [p[0], p[1], p[2]], p[3] / 255);
    }
}

/** The columns of the copy a sprite covers between two rows (inclusive). */
function span(
  src: Raster,
  ox: number,
  oy: number,
  y0: number,
  y1: number,
): { left: number; right: number } | null {
  let left = Infinity;
  let right = -Infinity;
  for (
    let y = Math.max(0, y0 - oy);
    y <= Math.min(src.height - 1, y1 - oy);
    y += 1
  )
    for (let x = 0; x < src.width; x += 1)
      if (alphaAt(src, x, y) > 96) {
        left = Math.min(left, x + ox);
        right = Math.max(right, x + ox);
      }
  return left > right ? null : { left, right };
}

interface Ellipse {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

/**
 * Paints the pixels of an ellipse's band (`inner` to 1 of its radius,
 * frayed by `fray`) whose rows `rows` takes: the back half before a sprite,
 * the front half after it. `gaps` breaks a ripple ring into arcs.
 */
function ring(
  out: Raster,
  e: Ellipse,
  inner: number,
  colour: readonly [number, number, number],
  alpha: number,
  rows: (y: number) => boolean,
  options: { fray?: number; gaps?: number; salt?: number } = {},
): void {
  const { fray = 0, gaps = 0, salt = 0 } = options;
  const x0 = Math.floor(e.cx - e.rx - 2);
  const x1 = Math.ceil(e.cx + e.rx + 2);
  const y0 = Math.floor(e.cy - e.ry - 2);
  const y1 = Math.ceil(e.cy + e.ry + 2);
  for (let y = y0; y <= y1; y += 1) {
    if (!rows(y)) continue;
    for (let x = x0; x <= x1; x += 1) {
      const d = Math.hypot((x + 0.5 - e.cx) / e.rx, (y + 0.5 - e.cy) / e.ry);
      const jitter =
        fray === 0 ? 0 : ((hash(x, y, salt) % 100) / 100 - 0.5) * fray;
      if (d + jitter > 1 || d + jitter < inner) continue;
      if (
        gaps > 0 &&
        hash(Math.floor(x / 5), Math.floor(y / 3), salt + 7) % 100 < gaps
      )
        continue;
      over(out, x, y, colour, alpha);
    }
  }
}

/** A copy of `src` moved `share` of the way to the water's colour. */
function calmed(src: Raster, share: number): Raster {
  const data = new Uint8ClampedArray(src.data);
  for (let o = 0; o < data.length; o += 4)
    for (let c = 0; c < 3; c += 1) {
      const v = data[o + c] ?? 0;
      data[o + c] = v + ((SEA_PAINT.water[c] ?? 0) - v) * share;
    }
  return { width: src.width, height: src.height, data };
}

/**
 * The copy of `src` drawn on the water as `bake` says (`rock` the rock's
 * pixels for a perch), sized and placed as {@link seaBox}.
 */
export function paintSea(src: Raster, bake: SeaBake, rock?: Raster): Raster {
  const box = seaBox(bake);
  const P = SEA_PAINT;
  if (bake.calm !== undefined && bake.calm > 0) src = calmed(src, bake.calm);
  const out = blank(box.w, box.h);
  if (bake.mode === "under") {
    stamp(out, src, box.ox, box.oy, (_x, _y, p) => [
      p[0] + (P.water[0] - p[0]) * P.underTint,
      p[1] + (P.water[1] - p[1]) * P.underTint,
      p[2] + (P.water[2] - p[2]) * P.underTint,
      p[3] * P.underAlpha,
    ]);
    return out;
  }
  if (bake.mode === "sink") {
    const line = (x: number): number => box.waterY + waveAt(x);
    const at = span(src, box.ox, box.oy, box.waterY - 2, box.waterY + 1) ??
      span(src, box.ox, box.oy, 0, box.h) ?? {
        left: box.waterX - 4,
        right: box.waterX + 4,
      };
    const rx = (at.right - at.left + 1) / 2 + P.ringGrow;
    const foam: Ellipse = {
      cx: (at.left + at.right + 1) / 2,
      cy: box.waterY + 0.5,
      rx,
      ry: Math.max(3, Math.min(7, rx * 0.28)),
    };
    const ripple: Ellipse = {
      ...foam,
      rx: foam.rx + P.rippleGrow.x,
      ry: foam.ry + P.rippleGrow.y,
    };
    const back = (y: number): boolean => y < box.waterY;
    const front = (y: number): boolean => y >= box.waterY;
    ring(out, ripple, 0.84, P.ripple, P.rippleAlpha, back, {
      gaps: 50,
      salt: 3,
    });
    ring(out, foam, 0.66, P.foam, P.foamAlpha, back, { fray: 0.3, salt: 5 });
    stamp(out, src, box.ox, box.oy, (x, y, p) => {
      const below = y + box.oy - line(x + box.ox);
      if (below <= 0) return p;
      const k = P.ghostAlpha * (1 - (below - 1) / P.ghostRows);
      if (k <= 0) return null;
      const t = P.ghostTint;
      return [
        p[0] + (P.water[0] - p[0]) * t,
        p[1] + (P.water[1] - p[1]) * t,
        p[2] + (P.water[2] - p[2]) * t,
        p[3] * k,
      ];
    });
    // The foam where the sprite meets the water.
    for (let x = at.left; x <= at.right; x += 1) {
      const y = line(x);
      const sx = x - box.ox;
      const sy = y - box.oy;
      if (alphaAt(src, sx, sy) < 96 && alphaAt(src, sx, sy - 1) < 96) continue;
      over(out, x, y, P.foam, P.foamAlpha);
      if (hash(x, y, 11) % 100 < 55) over(out, x, y + 1, P.foam, 0.6);
      if (hash(x, y, 13) % 100 < 30) over(out, x, y - 1, P.foam, 0.7);
    }
    ring(out, foam, 0.66, P.foam, P.foamAlpha, front, { fray: 0.3, salt: 5 });
    ring(out, ripple, 0.84, P.ripple, P.rippleAlpha, front, {
      gaps: 50,
      salt: 3,
    });
    return out;
  }

  // Collar and perch: the base (the site, or the rock) stands in foam.
  let base = src;
  let bx = box.ox;
  let by = box.oy;
  if (bake.mode === "perch" && bake.rock !== undefined && rock !== undefined) {
    // The rock is the base; the creature is stamped over it at the end.
    bx = box.ox + bake.footX - Math.floor(bake.rock.w / 2);
    by = box.oy + bake.footY - bake.rock.seat;
    base = rock;
  }
  const bottom = by + base.height - 1;
  // The base: its lowest rows (a fifth of its height, at least 5).
  const low = Math.max(5, Math.round(base.height * 0.2));
  const at = span(base, bx, by, bottom - low, bottom) ?? {
    left: box.waterX - 4,
    right: box.waterX + 4,
  };
  const rx = (at.right - at.left + 1) / 2 + 3;
  const ry = Math.max(4, Math.min(10, rx * 0.17));
  const foam: Ellipse = {
    cx: (at.left + at.right + 1) / 2,
    cy: bottom + 1 - ry * 0.45,
    rx,
    ry,
  };
  const ripple: Ellipse = {
    ...foam,
    rx: foam.rx + P.rippleGrow.x,
    ry: foam.ry + P.rippleGrow.y,
  };
  const all = (): boolean => true;
  ring(out, ripple, 0.84, P.ripple, P.rippleAlpha, all, { gaps: 50, salt: 3 });
  ring(out, foam, 0, P.foam, P.foamAlpha, all, { fray: 0.3, salt: 5 });
  stamp(out, base, bx, by);
  // Foam over the base's lowest pixels, frayed: it meets the water.
  for (let x = 0; x < base.width; x += 1) {
    let lowest = -1;
    for (let y = base.height - 1; y >= 0; y -= 1)
      if (alphaAt(base, x, y) > 96) {
        lowest = y;
        break;
      }
    if (lowest < 0 || lowest < base.height - Math.max(8, low)) continue;
    const wx = x + bx;
    const wy = lowest + by;
    if (hash(wx, wy, 17) % 100 < 70) over(out, wx, wy, P.foam, P.foamAlpha);
    if (hash(wx, wy, 19) % 100 < 35) over(out, wx, wy - 1, P.foam, 0.6);
  }
  if (base !== src) stamp(out, src, box.ox, box.oy);
  return out;
}
