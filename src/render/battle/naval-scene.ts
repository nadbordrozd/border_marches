/**
 * The naval battle's scene (bead bzc.229, docs/design/BATTLE_SCENE.md
 * section 6 (d)): what a sea layout shows around and behind its field, as
 * the terrain scene (scenery.ts) does for a land field. Across the top: the
 * sky, the open sea out to its horizon with far islands and a distant sail,
 * and along the top of each deck the ship's bulwark (a railed wall tiled
 * from the accepted bays) with shrouds and ratlines rising from it at the
 * deck's outer corner to a mast beyond the field. Beside and below the
 * field the decks and the water run on along the field's own zigzag, with
 * their rails, and upright deck clutter (barrels, rope, a chest, a net)
 * stands on the decks off the field; flat details (rope, puddles, tar,
 * straw, a hatch) lie on the deck, on the field too. A pier's land half
 * keeps its terrain's own scene (horizon, decals, side scenery), its far
 * hills sloping down to the sea at the shore.
 *
 * Painted once per battle into one canvas the size of the land scenery's
 * (SCENERY_*), so the screen shows it beyond the stage the same way. All
 * placement is hashes of the battle seed; the layout functions are pure.
 */

import { BATTLE_WIDTH, hexIndex } from "../../core/battle/index.ts";
import type { BattleSide, FieldZones, Hex } from "../../core/battle/index.ts";
import { fieldZones } from "../../core/battle/index.ts";
import { hashInts } from "../../core/rng.ts";
import type { BattleSceneryArt } from "../../assets/battle-scenery.ts";
import type { NavalSceneArt } from "../../assets/battle-pieces.ts";
import {
  FIELD_H,
  FIELD_W,
  FIELD_X,
  FIELD_Y,
  HEX_W,
  hexToStage,
} from "./geometry.ts";
import { heroBox } from "./heroes.ts";
import type { Box } from "./heroes.ts";
import {
  drawSceneEdges,
  paintNavalPixels,
  pixelKind,
  type NavalArt,
} from "./naval.ts";
import {
  HORIZON_Y,
  SCENERY_BOTTOM,
  SCENERY_LEFT,
  SCENERY_RIGHT,
  SCENERY_TOP,
  cloudSpots,
  offField,
  paintScenery,
  standingBox,
} from "./scenery.ts";
import type { PaintedScenery, SceneryImages, Spot } from "./scenery.ts";

/** The open sea's horizon line: islands and sails stand on it. */
export const SEA_HORIZON_Y = FIELD_Y - 56;
/** Where the far sea's bands give way to the field's own water. */
export const FAR_SEA_FOOT = FIELD_Y - 14;
/** The bulwark's foot: just inside row 0's top, behind the heroes' feet. */
export const BULWARK_FOOT = FIELD_Y + 4;
/** How much of the sky colour the far islands take. */
export const ISLAND_HAZE = 0.3;

const FIELD_RIGHT = FIELD_X + FIELD_W;
const FIELD_BOTTOM = FIELD_Y + FIELD_H;

function unit(seed: number, ...labels: number[]): number {
  return (hashInts(seed, ...labels) >>> 0) / 4294967296;
}

/**
 * One deck's stretch of bulwark: from `x0` to `x1` (stage x), its sea end
 * on the right (the attacker's deck) or the left (the defender's).
 */
export interface BulwarkRun {
  readonly side: BattleSide;
  readonly x0: number;
  readonly x1: number;
  readonly seaEnd: "left" | "right";
}

/** The bulwark runs of a sea layout: one per deck (a pier's land has none). */
export function bulwarkRuns(zones: FieldZones | null): BulwarkRun[] {
  if (zones === null) return [];
  const out: BulwarkRun[] = [];
  if (!zones.attackerLand)
    out.push({
      side: "attacker",
      x0: SCENERY_LEFT,
      // Out to the lattice row above the field (odd, half a hex east).
      x1: Math.round(FIELD_X + HEX_W * (zones.attackerTo + 1.5)),
      seaEnd: "right",
    });
  if (zones.defenderFrom !== null)
    out.push({
      side: "defender",
      x0: Math.round(FIELD_X + HEX_W * zones.defenderFrom + HEX_W / 2),
      x1: SCENERY_RIGHT,
      seaEnd: "left",
    });
  return out;
}

/**
 * The bays along a run, as left edges and bay indexes: laid from the sea
 * end outward so the sea end always shows a whole post, each overlapping
 * the one before by `post` columns; mostly the plain bay (index 0), now
 * and then another, never two others in a row.
 */
export function bayLayout(
  run: BulwarkRun,
  widths: readonly number[],
  post: number,
  seed: number,
): Spot[] {
  const out: Spot[] = [];
  if (widths.length === 0) return out;
  let prev = 0;
  for (let k = 0; k < 64; k++) {
    let index = 0;
    if (widths.length > 1 && prev === 0 && k > 0 && unit(seed, 80, k) < 0.3)
      index = 1 + Math.floor(unit(seed, 81, k) * (widths.length - 1));
    const w = widths[index] ?? 0;
    const step = w - post;
    if (step <= 0) break;
    const last = out[out.length - 1];
    let x: number;
    if (run.seaEnd === "right") {
      x = last === undefined ? run.x1 - w : last.x - step;
      if (x + w <= run.x0) break;
    } else {
      const lw = last === undefined ? 0 : (widths[last.index] ?? 0);
      x = last === undefined ? run.x0 : last.x + lw - post;
      if (x >= run.x1) break;
    }
    out.push({ index, x, y: BULWARK_FOOT });
    prev = index;
  }
  return out;
}

/** The kind of the field (or its lattice) under a stage point. */
function kindAt(naval: NavalArt, x: number, y: number): string {
  return pixelKind(naval, x, y).kind;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/**
 * Upright deck clutter beside and below the field: on deck only (its foot
 * and the corners of its base on deck, never over the water or a rail),
 * never over a hex, the heroes, the bulwark or each other, no look more
 * than twice; denser near the field. `x` is the foot's centre, `y` its
 * bottom row; sorted back to front.
 */
export function clutterSpots(
  seed: number,
  naval: NavalArt,
  sizes: readonly { readonly w: number; readonly h: number }[],
): Spot[] {
  if (sizes.length === 0) return [];
  const out: { spot: Spot; box: Box }[] = [];
  const keep = [heroBox("attacker"), heroBox("defender")];
  const uses = new Map<number, number>();
  for (let k = 0; k < 500 && out.length < 30; k++) {
    const index = Math.floor(unit(seed, 90, k) * sizes.length);
    if ((uses.get(index) ?? 0) >= 2) continue;
    const size = sizes[index] as { w: number; h: number };
    const side = unit(seed, 91, k);
    const near = unit(seed, 92, k) ** 1.6;
    let x: number;
    let y: number;
    if (side < 0.38) {
      x = FIELD_X - 4 - near * (FIELD_X - SCENERY_LEFT - 40);
      y = BULWARK_FOOT + 20 + unit(seed, 93, k) * (FIELD_BOTTOM + 40 - FIELD_Y);
    } else if (side < 0.76) {
      x = FIELD_RIGHT + 4 + near * (SCENERY_RIGHT - 40 - FIELD_RIGHT);
      y = BULWARK_FOOT + 20 + unit(seed, 93, k) * (FIELD_BOTTOM + 40 - FIELD_Y);
    } else {
      x =
        SCENERY_LEFT + 40 + unit(seed, 94, k) * (SCENERY_RIGHT - SCENERY_LEFT);
      y = FIELD_BOTTOM + size.h + 8 + unit(seed, 95, k) * 110;
    }
    x = Math.round(x);
    y = Math.round(y);
    const box = standingBox(x, y, size.w, size.h);
    if (!offField(box)) continue;
    // On deck: the base's corners and middle, a few pixels in from the rails.
    const feet = [
      [box.x0 - 4, y - 2],
      [box.x1 + 4, y - 2],
      [x, y - 2],
      [box.x0 - 4, y - size.h * 0.4],
      [box.x1 + 4, y - size.h * 0.4],
    ] as const;
    if (feet.some(([fx, fy]) => kindAt(naval, fx, fy) !== "deck")) continue;
    if (keep.some((b) => overlaps(b, box))) continue;
    const pad: Box = {
      x0: box.x0 - 4,
      y0: box.y0 + size.h * 0.45,
      x1: box.x1 + 4,
      y1: box.y1 + 4,
    };
    if (out.some((o) => overlaps(o.box, pad))) continue;
    out.push({ spot: { index, x, y }, box });
    uses.set(index, (uses.get(index) ?? 0) + 1);
  }
  return out.map((o) => o.spot).sort((a, b) => a.y - b.y);
}

/**
 * Flat details on the deck: single pieces on and around the field, each on
 * deck with room around it (never on a rail, a plank or the water), never on
 * a blocking piece's hex (a mast or crates), clear of the bulwark, at least
 * 44 px apart. `x`, `y` are the decal's centre.
 */
export function deckDecalSpots(
  seed: number,
  naval: NavalArt,
  kinds: number,
  blocked: ReadonlySet<number>,
): Spot[] {
  if (kinds === 0) return [];
  const out: Spot[] = [];
  const want = 14 + Math.floor(unit(seed, 100) * 6);
  for (let k = 0; k < 300 && out.length < want; k++) {
    const x = Math.round(FIELD_X - 180 + unit(seed, 101, k) * (FIELD_W + 360));
    const y = Math.round(
      BULWARK_FOOT + 22 + unit(seed, 102, k) * (FIELD_BOTTOM + 80 - FIELD_Y),
    );
    const room = [
      [x, y],
      [x - 18, y],
      [x + 18, y],
      [x, y - 14],
      [x, y + 14],
    ] as const;
    if (room.some(([px, py]) => kindAt(naval, px, py) !== "deck")) continue;
    const h = pixelKind(naval, x, y).hex;
    if (blocked.has(hexIndex(h))) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 44)) continue;
    out.push({ index: Math.floor(unit(seed, 103, k) * kinds), x, y });
  }
  return out;
}

/**
 * One hatch grating per deck, centred on a deck hex of the field away from
 * its edges (columns 1 to 3 of the attacker's deck, 11 to 13 of the
 * defender's, rows 2 to 8), never on a blocking piece or next to one.
 */
export function hatchSpots(
  seed: number,
  naval: NavalArt,
  kinds: number,
  blocked: ReadonlySet<number>,
): Spot[] {
  const zones = fieldZones(naval.layout);
  if (kinds === 0 || zones === null) return [];
  const decks: [number, number][] = [];
  if (!zones.attackerLand) decks.push([1, Math.min(3, zones.attackerTo - 1)]);
  if (zones.defenderFrom !== null)
    decks.push([Math.max(zones.defenderFrom + 1, 11), BATTLE_WIDTH - 2]);
  const out: Spot[] = [];
  decks.forEach(([c0, c1], d) => {
    for (let k = 0; k < 20; k++) {
      const col = c0 + Math.floor(unit(seed, 110, d, k) * (c1 - c0 + 1));
      const row = 2 + Math.floor(unit(seed, 111, d, k) * 7);
      const h: Hex = { col, row };
      const near = [h, ...neighbourHexes(h)];
      if (near.some((n) => blocked.has(hexIndex(n)))) continue;
      if (naval.kinds[hexIndex(h)] !== "deck") continue;
      const c = hexToStage(h);
      out.push({
        index: Math.floor(unit(seed, 112, d) * kinds),
        x: Math.round(c.x),
        y: Math.round(c.y),
      });
      break;
    }
  });
  return out;
}

function neighbourHexes(h: Hex): Hex[] {
  const odd = (h.row & 1) === 1;
  const steps = odd
    ? [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, -1],
      ]
    : [
        [1, 0],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
      ];
  return steps
    .map(([dc, dr]) => ({ col: h.col + (dc ?? 0), row: h.row + (dr ?? 0) }))
    .filter((n) => n.col >= 0 && n.col < BATTLE_WIDTH && n.row >= 0);
}

/**
 * The far islands along the sea horizon: a few, spread wide apart (open
 * sea between them), never the same piece twice in a row. `x` is the left
 * edge.
 */
export function islandSpots(seed: number, widths: readonly number[]): Spot[] {
  const out: Spot[] = [];
  if (widths.length === 0) return out;
  let x = SCENERY_LEFT - Math.floor(unit(seed, 120) * 200);
  let prev = -1;
  for (let k = 0; x < SCENERY_RIGHT && k < 32; k++) {
    let index = Math.floor(unit(seed, 121, k) * widths.length);
    if (index === prev && widths.length > 1)
      index = (index + 1) % widths.length;
    out.push({ index, x, y: SEA_HORIZON_Y });
    x += (widths[index] ?? 0) + 80 + Math.floor(unit(seed, 122, k) * 320);
    prev = index;
  }
  return out;
}

/**
 * The distant sail (`x` its centre): over the field's middle, in open
 * water between the islands (`isles`: their spots and widths) when there
 * is room, else where the seed puts it.
 */
export function sailSpot(
  seed: number,
  kinds: number,
  width: number,
  isles: readonly { readonly x: number; readonly w: number }[] = [],
): Spot | null {
  if (kinds === 0) return null;
  const index = Math.floor(unit(seed, 130) * kinds);
  const free = (x: number): boolean =>
    isles.every(
      (i) => x + width / 2 + 8 < i.x || x - width / 2 - 8 > i.x + i.w,
    );
  let first: number | null = null;
  for (let k = 0; k < 24; k++) {
    const x = Math.round(FIELD_X + FIELD_W * (0.2 + unit(seed, 131, k) * 0.6));
    first ??= x;
    if (free(x)) return { index, x, y: SEA_HORIZON_Y + 1 };
  }
  return { index, x: first ?? FIELD_X, y: SEA_HORIZON_Y + 1 };
}

type Img = CanvasImageSource & {
  readonly width: number;
  readonly height: number;
};

/** The loaded images of the naval scene, in its lists' order. */
export interface NavalSceneImages {
  readonly horizon: readonly Img[];
  readonly sails: readonly Img[];
  readonly clouds: readonly Img[];
  readonly bulwark: readonly Img[];
  readonly clutter: readonly Img[];
  readonly decals: readonly Img[];
  readonly hatches: readonly Img[];
}

/** A pier's land half: its terrain's scene row, images and ground. */
export interface PierLand {
  readonly row: BattleSceneryArt | undefined;
  readonly images: SceneryImages;
  readonly ground: CanvasImageSource;
  readonly obstacles: readonly Hex[];
}

function bands(
  ctx: CanvasRenderingContext2D,
  colours: readonly string[],
  top: number,
  heights: readonly number[],
): number {
  let y = top;
  colours.forEach((c, i) => {
    const h = heights[i] ?? 0;
    ctx.fillStyle = c;
    ctx.fillRect(SCENERY_LEFT, y, SCENERY_RIGHT - SCENERY_LEFT, h);
    // The band above reaches two rows down in a checker.
    const above = colours[i - 1];
    if (above !== undefined) {
      ctx.fillStyle = above;
      for (let r = 0; r < 2; r++)
        for (let x = SCENERY_LEFT + (r % 2); x < SCENERY_RIGHT; x += 2)
          ctx.fillRect(x, y + r, 1, 1);
    }
    y += h;
  });
  return y;
}

/** The sky's bands down to the sea horizon (the top one fills the rest). */
function paintSky(ctx: CanvasRenderingContext2D, sky: readonly string[]): void {
  const heights = [0, 30, 24, 20, 18];
  const below = heights.slice(1).reduce((a, b) => a + b, 0);
  const top = SEA_HORIZON_Y - below;
  ctx.fillStyle = sky[0] ?? "#8cc6ec";
  ctx.fillRect(
    SCENERY_LEFT,
    SCENERY_TOP,
    SCENERY_RIGHT - SCENERY_LEFT,
    top - SCENERY_TOP,
  );
  bands(ctx, sky.slice(1), top, heights.slice(1));
}

/**
 * The far sea from its horizon down to the bulwark's foot (the field's
 * water covers it from FAR_SEA_FOOT down), with a few still glints.
 */
function paintFarSea(
  ctx: CanvasRenderingContext2D,
  sea: readonly string[],
  seed: number,
): void {
  const heights = [3, 5, 8, 12];
  const used = heights.reduce((a, b) => a + b, 0);
  const rest = BULWARK_FOOT + 8 - SEA_HORIZON_Y - used;
  bands(ctx, sea, SEA_HORIZON_Y, [...heights, rest]);
  // Glints: short pale dashes, longer nearer the viewer.
  ctx.fillStyle = "rgba(226, 243, 255, 0.55)";
  for (let k = 0; k < 160; k++) {
    const y = SEA_HORIZON_Y + 2 + Math.floor(unit(seed, 140, k) ** 1.4 * 50);
    const x =
      SCENERY_LEFT + unit(seed, 141, k) * (SCENERY_RIGHT - SCENERY_LEFT);
    const len = 2 + Math.floor(((y - SEA_HORIZON_Y) / 50) * 6);
    ctx.fillRect(Math.round(x), y, len, 1);
  }
}

/** A copy of a piece with `amount` of a flat colour laid over it. */
function hazed(img: Img, colour: string, amount: number): HTMLCanvasElement {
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

/** A rope line one pixel wide (Bresenham), its shade a pixel below it. */
function rope(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  colour: string,
  shade: string | null,
): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (let n = 0; n < 4000; n++) {
    if (shade !== null) {
      ctx.fillStyle = shade;
      ctx.fillRect(x + 1, y, 1, 1);
    }
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, 1, 1);
    if (x === tx && y === ty) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

const ROPE = "#2a1a0c";
const ROPE_LIT = "#8a6a42";
const MAST_DARK = "#3a2210";
const MAST = "#7a4e2a";
const MAST_LIT = "#a87444";

/**
 * A mast beyond the field's outer corner and its shrouds: tarred ropes
 * from deadeyes on the bulwark's cap rail up to the mast's top, out of
 * view, with ratlines across them like a rope ladder.
 */
function paintRigging(
  ctx: CanvasRenderingContext2D,
  side: BattleSide,
  railY: number,
): void {
  const dir = side === "attacker" ? -1 : 1;
  const corner = side === "attacker" ? FIELD_X : FIELD_RIGHT;
  const mastX = corner + dir * 170;
  const top = SCENERY_TOP;
  // The mast: a thick pole rising from behind the bulwark.
  ctx.fillStyle = MAST_DARK;
  ctx.fillRect(mastX - 8, top, 16, railY - top + 2);
  ctx.fillStyle = MAST;
  ctx.fillRect(mastX - 6, top, 12, railY - top);
  ctx.fillStyle = MAST_LIT;
  ctx.fillRect(mastX - 5, top, 3, railY - top);
  // Iron bands.
  ctx.fillStyle = MAST_DARK;
  for (let y = railY - 40; y > top; y -= 70) ctx.fillRect(mastX - 7, y, 14, 3);
  // Shrouds: from the cap rail toward the field, up to the mast's top.
  const anchors = [40, 76, 112, 148, 184, 220].map((d) => mastX - dir * d);
  const head = { x: mastX - dir * 4, y: top - 30 };
  const lines = anchors.map((ax) => ({ ax, ay: railY - 1 }));
  for (const l of lines) rope(ctx, l.ax, l.ay, head.x, head.y, ROPE, ROPE_LIT);
  // Ratlines between neighbouring shrouds every 9 px.
  const at = (l: { ax: number; ay: number }, y: number): number =>
    l.ax + ((head.x - l.ax) * (l.ay - y)) / (l.ay - head.y);
  for (let y = railY - 8; y > top; y -= 9)
    for (let i = 0; i + 1 < lines.length; i++) {
      const a = lines[i] as { ax: number; ay: number };
      const b = lines[i + 1] as { ax: number; ay: number };
      rope(ctx, at(a, y), y, at(b, y), y + 1, ROPE, null);
    }
  // Deadeyes on the rail.
  for (const l of lines) {
    ctx.fillStyle = ROPE;
    ctx.fillRect(Math.round(l.ax) - 2, l.ay - 2, 5, 5);
    ctx.fillStyle = "#6a4422";
    ctx.fillRect(Math.round(l.ax) - 1, l.ay - 1, 3, 3);
  }
}

/** The shore's x on the sea horizon side of a pier (its land's last column). */
function shoreX(zones: FieldZones): number {
  return FIELD_X + HEX_W * (zones.attackerTo + 1);
}

/**
 * A pier's land half drawn into the scene: its terrain's own scene (or its
 * bare ground) wherever the field's lattice is land, and in the band above
 * the field its far hills, sloping down to the sea at the shore. The
 * terrain's sky is left out (it is told apart by its exact band colours).
 */
function paintPierLand(
  ctx: CanvasRenderingContext2D,
  naval: NavalArt,
  zones: FieldZones,
  land: PierLand,
  seed: number,
): void {
  const w = SCENERY_RIGHT - SCENERY_LEFT;
  const h = SCENERY_BOTTOM - SCENERY_TOP;
  let source: HTMLCanvasElement;
  const skies = new Set<number>();
  if (land.row !== undefined) {
    const painted = paintScenery(
      { ...land.row, clouds: [] },
      { ...land.images, clouds: [] },
      land.ground,
      seed,
      land.obstacles,
    );
    source = painted.canvas;
    for (const c of land.row.sky) skies.add(parseInt(c.slice(1), 16));
  } else {
    source = document.createElement("canvas");
    source.width = w;
    source.height = h;
    const sctx = source.getContext("2d");
    const pattern = sctx?.createPattern(land.ground, "repeat") ?? null;
    if (sctx && pattern) {
      sctx.translate(-SCENERY_LEFT, -SCENERY_TOP);
      sctx.fillStyle = pattern;
      sctx.fillRect(SCENERY_LEFT, SCENERY_TOP, w, h);
    }
  }
  const sctx = source.getContext("2d");
  if (sctx === null) return;
  const right = Math.min(
    w,
    Math.ceil(shoreX(zones) + 2 * HEX_W) - SCENERY_LEFT,
  );
  const src = sctx.getImageData(0, 0, right, h);
  const dst = ctx.getImageData(0, 0, right, h);
  const shore = shoreX(zones);
  // The slope's edge wanders a little, so it reads as a hillside.
  const wander = (y: number): number => Math.round(unit(seed, 150, y >> 2) * 6);
  for (let ly = 0; ly < h; ly++) {
    const y = ly + SCENERY_TOP;
    if (y < SEA_HORIZON_Y - 120) continue;
    const band = y < HORIZON_Y - 4;
    const limit = band
      ? shore - (HORIZON_Y - 4 - y) * 1.6 - wander(y)
      : Infinity;
    for (let lx = 0; lx < right; lx++) {
      const x = lx + SCENERY_LEFT;
      if (x > limit) break;
      if (!band && pixelKind(naval, x + 0.5, y + 0.5).kind !== "land") continue;
      if (band && x > shore) continue;
      const i = (ly * right + lx) * 4;
      if ((src.data[i + 3] ?? 0) === 0) continue;
      const rgb =
        ((src.data[i] ?? 0) << 16) |
        ((src.data[i + 1] ?? 0) << 8) |
        (src.data[i + 2] ?? 0);
      if (band && skies.has(rgb)) continue;
      dst.data[i] = src.data[i] ?? 0;
      dst.data[i + 1] = src.data[i + 1] ?? 0;
      dst.data[i + 2] = src.data[i + 2] ?? 0;
      dst.data[i + 3] = 255;
    }
  }
  ctx.putImageData(dst, 0, 0);
}

/**
 * Paints a sea layout's scene: sky, far sea and its islands and sail, a
 * pier's land, the decks and the water beyond the field (and on it), the
 * rails beyond the field, deck decals and hatches, the bulwark with its
 * rigging, and the deck clutter. `blocked` are the field's blocking pieces
 * (masts, crates, reefs) by hex index.
 */
export function paintNavalScene(
  naval: NavalArt,
  art: NavalSceneArt,
  images: NavalSceneImages,
  seed: number,
  land?: PierLand,
): PaintedScenery {
  const canvas = document.createElement("canvas");
  canvas.width = SCENERY_RIGHT - SCENERY_LEFT;
  canvas.height = SCENERY_BOTTOM - SCENERY_TOP;
  const sky = art.sky[0] ?? "#6fb4e4";
  const out = { canvas, x: SCENERY_LEFT, y: SCENERY_TOP, sky };
  const ctx = canvas.getContext("2d");
  if (ctx === null) return out;
  ctx.imageSmoothingEnabled = false;
  const zones = fieldZones(naval.layout);
  const blocked = new Set(naval.pieces.keys());
  // The backdrop: sky, clouds, the far sea, its islands and a sail.
  ctx.translate(-SCENERY_LEFT, -SCENERY_TOP);
  paintSky(ctx, art.sky);
  for (const c of cloudSpots(seed, images.clouds.length)) {
    const img = images.clouds[c.index];
    if (img) ctx.drawImage(img, Math.round(c.x - img.width / 2), c.y - 70);
  }
  paintFarSea(ctx, art.sea, seed);
  const haze = art.sky[art.sky.length - 1] ?? sky;
  const isles = images.horizon.map((img) => hazed(img, haze, ISLAND_HAZE));
  const placed = islandSpots(
    seed,
    isles.map((i) => i.width),
  );
  for (const s of placed) {
    const img = isles[s.index];
    if (img) ctx.drawImage(img, s.x, SEA_HORIZON_Y + 1 - img.height);
  }
  const sail = sailSpot(
    seed,
    images.sails.length,
    Math.max(0, ...images.sails.map((s) => s.width)),
    placed.map((s) => ({ x: s.x, w: isles[s.index]?.width ?? 0 })),
  );
  if (sail) {
    const img = images.sails[sail.index];
    if (img)
      ctx.drawImage(
        hazed(img, haze, ISLAND_HAZE),
        Math.round(sail.x - img.width / 2),
        sail.y - img.height,
      );
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // A pier's land half, then the decks and the water over the rest.
  if (land && zones?.attackerLand) paintPierLand(ctx, naval, zones, land, seed);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  paintNavalPixels(img, naval, SCENERY_LEFT, SCENERY_TOP, false, FAR_SEA_FOOT);
  ctx.putImageData(img, 0, 0);
  ctx.translate(-SCENERY_LEFT, -SCENERY_TOP);
  // The far sea fades into the field's water: a checker over its top rows.
  ctx.fillStyle = art.sea[art.sea.length - 1] ?? "#4c82ad";
  for (let r = 0; r < 2; r++)
    for (let x = SCENERY_LEFT + (r % 2); x < SCENERY_RIGHT; x += 2)
      if (pixelKind(naval, x, FAR_SEA_FOOT + r).kind === "sea")
        ctx.fillRect(x, FAR_SEA_FOOT + r, 1, 1);
  // Flat details on the deck: hatches, then the small decals.
  for (const s of hatchSpots(seed, naval, images.hatches.length, blocked)) {
    const im = images.hatches[s.index];
    if (im)
      ctx.drawImage(
        im,
        Math.round(s.x - im.width / 2),
        Math.round(s.y - im.height / 2),
      );
  }
  for (const s of deckDecalSpots(seed, naval, images.decals.length, blocked)) {
    const im = images.decals[s.index];
    if (im)
      ctx.drawImage(
        im,
        Math.round(s.x - im.width / 2),
        Math.round(s.y - im.height / 2),
      );
  }
  // The rails and the shore's foam beyond the field (under the bulwark).
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    SCENERY_LEFT,
    FAR_SEA_FOOT,
    SCENERY_RIGHT - SCENERY_LEFT,
    SCENERY_BOTTOM - FAR_SEA_FOOT,
  );
  ctx.clip();
  drawSceneEdges(ctx, naval, -2, 16);
  ctx.restore();
  // The bulwark along the top of each deck, its rigging behind it.
  const bays = images.bulwark;
  const bayH = bays[0]?.height ?? 0;
  for (const run of bulwarkRuns(zones)) {
    if (bays.length > 0) paintRigging(ctx, run.side, BULWARK_FOOT - bayH + 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(run.x0, SCENERY_TOP, run.x1 - run.x0, SCENERY_BOTTOM);
    ctx.clip();
    // Its shadow on the deck.
    ctx.fillStyle = "rgba(30, 16, 6, 0.35)";
    ctx.fillRect(run.x0, BULWARK_FOOT, run.x1 - run.x0, 3);
    const widths = bays.map((b) => b.width);
    for (const b of bayLayout(run, widths, art.bulwarkPost, seed)) {
      const im = bays[b.index];
      if (im) ctx.drawImage(im, b.x, BULWARK_FOOT - im.height);
    }
    ctx.restore();
  }
  // Deck clutter beside the field, back to front.
  const sizes = images.clutter.map((c) => ({ w: c.width, h: c.height }));
  for (const s of clutterSpots(seed, naval, sizes)) {
    const im = images.clutter[s.index];
    if (im) ctx.drawImage(im, Math.round(s.x - im.width / 2), s.y - im.height);
  }
  return out;
}
