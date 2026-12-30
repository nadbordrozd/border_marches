/**
 * The battlefield's scenery (bead bzc.224, docs/design/BATTLE_SCENE.md):
 * a landscape backdrop across the top (sky bands, clouds, far horizon
 * pieces in two rows standing on a ragged meadow line just above row 0),
 * flat decals and trodden patches strewn on the ground, and non-blocking
 * scenery beside the field. Painted once per battle into one canvas that
 * reaches well past the stage on every side, so the screen can show the
 * same picture beyond the stage in a wide or tall window.
 *
 * Everything is placed by hashes of the battle seed (deterministic, no
 * state); the layout functions are pure and unit tested. A terrain with no
 * row in BATTLE_SCENERY (src/assets/battle-scenery.ts) paints none of
 * this: the field keeps its older look.
 */

import { hexIndex } from "../../core/battle/index.ts";
import type { Hex } from "../../core/battle/index.ts";
import { hashInts } from "../../core/rng.ts";
import type { BattleSceneryArt } from "../../assets/battle-scenery.ts";
import {
  FIELD_H,
  FIELD_W,
  FIELD_X,
  FIELD_Y,
  STAGE_H,
  STAGE_W,
  stageToHex,
} from "./geometry.ts";
import { heroBox } from "./heroes.ts";
import type { Box } from "./heroes.ts";
import { paintTownInside, paintTownLandmark, townClearBox } from "./town.ts";
import type { TownImages } from "./town.ts";

/** The foot of the far horizon's front row: just inside row 0's top edge. */
export const HORIZON_Y = FIELD_Y + 10;
/** The back row of the horizon stands this much higher (further away). */
export const HORIZON_BACK_RISE = 14;
/** How much of the sky colour the back row takes (aerial perspective). */
export const HORIZON_BACK_HAZE = 0.35;

/** The scenery canvas's extent, in stage pixels. */
export const SCENERY_LEFT = -640;
export const SCENERY_TOP = -260;
export const SCENERY_RIGHT = STAGE_W + 640;
export const SCENERY_BOTTOM = STAGE_H + 200;

/** The field's right edge (odd rows stick out half a hex). */
const FIELD_RIGHT = FIELD_X + FIELD_W;
const FIELD_BOTTOM = FIELD_Y + FIELD_H;

/** A placed piece: its index in its list and its anchor in stage pixels. */
export interface Spot {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** A 0..1 value from the seed and some labels. */
function unit(seed: number, ...labels: number[]): number {
  return (hashInts(seed, ...labels) >>> 0) / 4294967296;
}

/**
 * One row of horizon pieces laid left to right over [left, right): each
 * piece overlaps the one before it by 50 to 140 px, never repeats its left
 * neighbour (when there is a choice), and `x` is its left edge.
 */
export function horizonRow(
  seed: number,
  widths: readonly number[],
  left: number,
  right: number,
  salt: number,
): Spot[] {
  const out: Spot[] = [];
  if (widths.length === 0) return out;
  let x = left - Math.floor(unit(seed, salt, 0) * 240);
  let prev = -1;
  for (let k = 0; x < right && k < 64; k++) {
    let index = Math.floor(unit(seed, salt, k, 1) * widths.length);
    if (index === prev && widths.length > 1)
      index = (index + 1) % widths.length;
    out.push({ index, x, y: 0 });
    const w = widths[index] ?? 0;
    x += Math.max(40, w - 50 - Math.floor(unit(seed, salt, k, 2) * 90));
    prev = index;
  }
  return out;
}

/** An end of a horizon piece this low needs no slope of its own. */
export const END_LOW = 2;
/** How long an end's slope down to the plain is, per pixel of its height. */
const END_RUN = 2.2;

/**
 * How far each column of a horizon piece sinks so that both its ends run
 * down to the plain (bead bzc.321.6). Many pieces are crops of a wider
 * picture: a hill cut in half ended in a straight wall against the sky.
 * `heights` is each column's height above the piece's bottom row; the
 * columns near a high end sink in a smooth slope, those of the middle and
 * of an end that is already low stay as they are.
 */
export function endDrops(heights: readonly number[]): number[] {
  const w = heights.length;
  const drops = heights.map(() => 0);
  for (const right of [false, true]) {
    const at = (k: number): number => (right ? w - 1 - k : k);
    // The tallest of the last columns: a notch at the very edge hides none.
    const high = Math.max(...[0, 1, 2, 3].map((k) => heights[at(k)] ?? 0));
    if (high <= END_LOW) continue;
    const run = Math.min(Math.floor(w / 2), Math.ceil(high * END_RUN));
    for (let k = 0; k < run; k++) {
      const t = 1 - k / run;
      const x = at(k);
      drops[x] = Math.max(
        drops[x] ?? 0,
        Math.round(high * t * t * (3 - 2 * t)),
      );
    }
  }
  return drops;
}

/** Each column's height above the bottom row (its highest opaque pixel). */
function columnHeights(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const { data } = ctx.getImageData(0, 0, w, h);
  return Array.from({ length: w }, (_, x) => {
    for (let y = 0; y < h; y++)
      if ((data[(y * w + x) * 4 + 3] ?? 0) > 127) return h - y;
    return 0;
  });
}

/** A horizon piece whose ends run down to the plain ({@link endDrops}). */
export function slopedEnds(img: Img): Img {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (ctx === null) return img;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const drops = endDrops(columnHeights(ctx, c.width, c.height));
  drops.forEach((d, x) => {
    if (d === 0) return;
    ctx.clearRect(x, 0, 1, c.height);
    if (d < c.height)
      ctx.drawImage(img, x, 0, 1, c.height - d, x, d, 1, c.height - d);
  });
  return c;
}

/** Clouds over the sky band: `x` the centre, `y` the cloud's top. */
export function cloudSpots(seed: number, kinds: number): Spot[] {
  if (kinds === 0) return [];
  const out: Spot[] = [];
  const span = SCENERY_RIGHT - SCENERY_LEFT;
  const n = 6;
  for (let k = 0; k < n; k++) {
    const x = SCENERY_LEFT + ((k + 0.2 + unit(seed, 31, k) * 0.6) / n) * span;
    const y = HORIZON_Y - 150 - Math.floor(unit(seed, 32, k) * 90);
    out.push({ index: Math.floor(unit(seed, 33, k) * kinds), x, y });
  }
  return out;
}

/**
 * Flat decals in small clusters of one kind (flowers grow together): on
 * the field below the horizon and a little beyond its sides, never on an
 * obstacle's hex, at least 20 px apart. `x`, `y` are the decal's centre.
 */
export function decalSpots(
  seed: number,
  kinds: number,
  obstacles: ReadonlySet<number>,
): Spot[] {
  if (kinds === 0) return [];
  const out: Spot[] = [];
  const clusters = 11 + Math.floor(unit(seed, 40) * 5);
  for (let c = 0; c < clusters; c++) {
    const cx = FIELD_X - 140 + unit(seed, 41, c) * (FIELD_W + 280);
    const cy =
      HORIZON_Y + 24 + unit(seed, 42, c) * (FIELD_BOTTOM + 40 - HORIZON_Y - 24);
    const index = Math.floor(unit(seed, 43, c) * kinds);
    const n = 1 + Math.floor(unit(seed, 44, c) * 3);
    for (let k = 0; k < n; k++) {
      const x = Math.round(cx + (unit(seed, 45, c, k) - 0.5) * 56);
      const y = Math.round(cy + (unit(seed, 46, c, k) - 0.5) * 30);
      const h = stageToHex({ x, y });
      if (h !== null && obstacles.has(hexIndex(h))) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 20)) continue;
      out.push({ index, x, y });
    }
  }
  return out;
}

/**
 * Two to four trodden patches on the field, at least 150 px apart, never
 * centred on an obstacle's hex. `x`, `y` are the patch's centre.
 */
export function patchSpots(
  seed: number,
  kinds: number,
  obstacles: ReadonlySet<number>,
): Spot[] {
  if (kinds === 0) return [];
  const out: Spot[] = [];
  const want = 2 + Math.floor(unit(seed, 50) * 3);
  for (let k = 0; k < 24 && out.length < want; k++) {
    const x = Math.round(FIELD_X + 60 + unit(seed, 51, k) * (FIELD_W - 120));
    const y = Math.round(FIELD_Y + 70 + unit(seed, 52, k) * (FIELD_H - 110));
    const h = stageToHex({ x, y });
    if (h !== null && obstacles.has(hexIndex(h))) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 150)) continue;
    out.push({ index: Math.floor(unit(seed, 53, k) * kinds), x, y });
  }
  return out;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/** The box of an upright piece of size w x h standing at (x, y). */
export function standingBox(x: number, y: number, w: number, h: number): Box {
  return { x0: x - w / 2, y0: y - h, x1: x + w / 2, y1: y };
}

/**
 * True when an upright piece's box stays off the hex field: wholly left or
 * right of it, or wholly below it.
 */
export function offField(b: Box): boolean {
  return (
    b.x1 < FIELD_X - 2 || b.x0 > FIELD_RIGHT + 2 || b.y0 > FIELD_BOTTOM + 4
  );
}

/**
 * Non-blocking scenery beside the field: upright pieces standing on the
 * meadow left and right of the grid (from the horizon down) and below it,
 * never over a hex, the heroes or each other. `x` is the foot's centre and
 * `y` its bottom row; the list is sorted back to front.
 */
export function edgeSpots(
  seed: number,
  sizes: readonly { readonly w: number; readonly h: number }[],
  /** More boxes to keep clear of (a town battle's town, bead bzc.228). */
  clear: readonly Box[] = [],
): Spot[] {
  if (sizes.length === 0) return [];
  const out: { spot: Spot; box: Box }[] = [];
  const keep = [heroBox("attacker"), heroBox("defender"), ...clear];
  const tries = 400;
  const uses = new Map<number, number>();
  for (let k = 0; k < tries && out.length < 40; k++) {
    const index = Math.floor(unit(seed, 60, k) * sizes.length);
    // No look more than twice: a repeat reads as a stamp.
    if ((uses.get(index) ?? 0) >= 2) continue;
    const size = sizes[index] as { w: number; h: number };
    const side = unit(seed, 61, k);
    // Denser near the field, where every window sees it.
    const out1 = unit(seed, 62, k) ** 1.8;
    let x: number;
    let y: number;
    if (side < 0.42) {
      x = FIELD_X - out1 * (FIELD_X - SCENERY_LEFT - 40);
      y = HORIZON_Y + 6 + unit(seed, 63, k) * (FIELD_BOTTOM + 60 - HORIZON_Y);
    } else if (side < 0.84) {
      x = FIELD_RIGHT + out1 * (SCENERY_RIGHT - 40 - FIELD_RIGHT);
      y = HORIZON_Y + 6 + unit(seed, 63, k) * (FIELD_BOTTOM + 60 - HORIZON_Y);
    } else {
      x =
        SCENERY_LEFT +
        40 +
        unit(seed, 62, k) * (SCENERY_RIGHT - SCENERY_LEFT - 80);
      y = FIELD_BOTTOM + size.h + 10 + unit(seed, 63, k) * 120;
    }
    x = Math.round(x);
    y = Math.round(y);
    const box = standingBox(x, y, size.w, size.h);
    if (!offField(box)) continue;
    if (keep.some((b) => overlaps(b, box))) continue;
    const pad: Box = {
      x0: box.x0 - 6,
      y0: box.y0 + size.h * 0.5,
      x1: box.x1 + 6,
      y1: box.y1 + 6,
    };
    if (out.some((o) => overlaps(o.box, pad))) continue;
    out.push({ spot: { index, x, y }, box });
    uses.set(index, (uses.get(index) ?? 0) + 1);
  }
  return out.map((o) => o.spot).sort((a, b) => a.y - b.y);
}

type Img = CanvasImageSource & {
  readonly width: number;
  readonly height: number;
};

/** The loaded images of one terrain's scenery row, in its lists' order. */
export interface SceneryImages {
  readonly horizon: readonly Img[];
  readonly clouds: readonly Img[];
  readonly decals: readonly Img[];
  readonly patches: readonly Img[];
  readonly edges: readonly Img[];
}

/** The painted scenery: a canvas whose (0, 0) sits at stage (x, y). */
export interface PaintedScenery {
  readonly canvas: HTMLCanvasElement;
  readonly x: number;
  readonly y: number;
  /** The sky's top colour, for the view above the canvas. */
  readonly sky: string;
}

/** A copy of a piece with `amount` of a flat colour laid over it. */
export function hazed(
  img: Img,
  colour: string,
  amount: number,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  if (ctx === null) return c;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = amount;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * The sky: hard colour bands from the horizon up (the last band fills the
 * rest), each seam a two-row checker dither.
 */
function paintSky(
  ctx: CanvasRenderingContext2D,
  bands: readonly string[],
  horizon: number,
): void {
  const heights = [18, 20, 24, 30];
  const top = SCENERY_TOP;
  const order = [...bands].reverse();
  let y = horizon;
  const edges: { y: number; above: string; below: string }[] = [];
  for (let i = 0; i < order.length; i++) {
    const colour = order[i] as string;
    const last = i === order.length - 1;
    const h = last ? y - top : (heights[i] ?? 30);
    ctx.fillStyle = colour;
    ctx.fillRect(SCENERY_LEFT, y - h, SCENERY_RIGHT - SCENERY_LEFT, h);
    if (!last)
      edges.push({ y: y - h, above: order[i + 1] as string, below: colour });
    y -= h;
  }
  // Dither each seam: the band above reaches two rows down in a checker.
  for (const e of edges) {
    ctx.fillStyle = e.above;
    for (let r = 0; r < 2; r++)
      for (let x = SCENERY_LEFT + (r % 2); x < SCENERY_RIGHT; x += 2)
        ctx.fillRect(x, e.y + r, 1, 1);
  }
}

/**
 * Paints one battle's scenery from its terrain row: ground, trodden
 * patches, decals, sky, clouds, the horizon's two rows and their ragged
 * meadow foot, then the edge pieces. `ground` is the field's own ground
 * (the pattern the stage fills with), so the canvas joins the stage
 * seamlessly.
 */
export function paintScenery(
  row: BattleSceneryArt,
  images: SceneryImages,
  ground: CanvasImageSource,
  seed: number,
  obstacles: readonly Hex[],
  /** The defending town's look, on a town battle (bead bzc.228). */
  town?: TownImages,
): PaintedScenery {
  const canvas = document.createElement("canvas");
  canvas.width = SCENERY_RIGHT - SCENERY_LEFT;
  canvas.height = SCENERY_BOTTOM - SCENERY_TOP;
  const sky = row.sky[0] ?? "#8cc6ec";
  const out = { canvas, x: SCENERY_LEFT, y: SCENERY_TOP, sky };
  const ctx = canvas.getContext("2d");
  if (ctx === null) return out;
  ctx.imageSmoothingEnabled = false;
  // Stage coordinates from here on: the pattern lines up with the stage's.
  ctx.translate(-SCENERY_LEFT, -SCENERY_TOP);
  const pattern = ctx.createPattern(ground, "repeat");
  if (pattern !== null) {
    ctx.fillStyle = pattern;
    ctx.fillRect(SCENERY_LEFT, SCENERY_TOP, canvas.width, canvas.height);
  }
  const blocked = new Set(obstacles.map(hexIndex));
  // Trodden patches, a little see-through so the ground's grain shows.
  ctx.globalAlpha = 0.65;
  for (const p of patchSpots(seed, images.patches.length, blocked)) {
    const img = images.patches[p.index];
    if (img)
      ctx.drawImage(
        img,
        Math.round(p.x - img.width / 2),
        Math.round(p.y - img.height / 2),
      );
  }
  ctx.globalAlpha = 1;
  for (const d of decalSpots(seed, images.decals.length, blocked)) {
    const img = images.decals[d.index];
    if (img)
      ctx.drawImage(
        img,
        Math.round(d.x - img.width / 2),
        Math.round(d.y - img.height / 2),
      );
  }
  // The backdrop.
  paintSky(ctx, row.sky, HORIZON_Y - 2);
  // The far ground the horizon stands on (seen through gaps between pieces).
  ctx.fillStyle = row.far;
  ctx.fillRect(
    SCENERY_LEFT,
    HORIZON_Y - HORIZON_BACK_RISE - 2,
    SCENERY_RIGHT - SCENERY_LEFT,
    HORIZON_BACK_RISE + 2,
  );
  for (const c of cloudSpots(seed, images.clouds.length)) {
    const img = images.clouds[c.index];
    if (img) ctx.drawImage(img, Math.round(c.x - img.width / 2), c.y);
  }
  const horizon = images.horizon.map(slopedEnds);
  const widths = horizon.map((img) => img.width);
  const haze = row.sky[row.sky.length - 1] ?? sky;
  const back = horizon.map((img) => hazed(img, haze, HORIZON_BACK_HAZE));
  for (const s of horizonRow(seed, widths, SCENERY_LEFT, SCENERY_RIGHT, 1)) {
    const img = back[s.index];
    if (img)
      ctx.drawImage(img, s.x, HORIZON_Y - HORIZON_BACK_RISE - img.height);
  }
  for (const s of horizonRow(seed, widths, SCENERY_LEFT, SCENERY_RIGHT, 2)) {
    const img = horizon[s.index];
    if (img) ctx.drawImage(img, s.x, HORIZON_Y - img.height);
  }
  // A town battle's landmark stands on the horizon behind the defender.
  if (town !== undefined) paintTownLandmark(ctx, town, HORIZON_Y, haze);
  // The meadow's ragged foot over the horizon's bottom rows.
  if (pattern !== null) {
    ctx.fillStyle = pattern;
    let r = 3;
    for (let x = SCENERY_LEFT; x < SCENERY_RIGHT; x++) {
      const step = unit(seed, 70, x);
      if (step < 0.2) r = Math.max(0, r - 1);
      else if (step > 0.8) r = Math.min(6, r + 1);
      ctx.fillRect(x, HORIZON_Y - r, 1, r + 2);
    }
  }
  // Scenery beside the field, back to front.
  const sizes = images.edges.map((img) => ({ w: img.width, h: img.height }));
  const clear = town !== undefined ? [townClearBox()] : [];
  for (const e of edgeSpots(seed, sizes, clear)) {
    const img = images.edges[e.index];
    if (img)
      ctx.drawImage(img, Math.round(e.x - img.width / 2), e.y - img.height);
  }
  // A town battle's town beyond the defender's edge, in front of it all
  // (a siege's wall stands on the field: render/battle/siege.ts).
  if (town !== undefined) paintTownInside(ctx, town, seed, SCENERY_RIGHT);
  return out;
}

/**
 * Fills a view rectangle (stage pixels) beyond the stage: sky above the
 * scenery canvas, the canvas itself, and the ground's own pattern below
 * and beside it (`fill`, already set up by the caller).
 */
export function drawSceneryView(
  ctx: CanvasRenderingContext2D,
  scenery: PaintedScenery,
  fill: CanvasPattern | null,
  x0: number,
  y0: number,
  w: number,
  h: number,
): void {
  if (fill !== null) {
    ctx.fillStyle = fill;
    ctx.fillRect(x0, y0, w, h);
  }
  ctx.fillStyle = scenery.sky;
  ctx.fillRect(x0, y0, w, Math.max(0, scenery.y - y0));
  ctx.drawImage(scenery.canvas, scenery.x, scenery.y);
}
