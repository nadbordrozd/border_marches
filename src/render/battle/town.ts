/**
 * Town battles (bead bzc.228, docs/design/BATTLE_SCENE.md 6 (c)): when the
 * defender fights at its own town, the town stands on the defender's side
 * of the battlefield, drawn only: the town's landmark (its keep, or the
 * camp's) standing on the horizon behind the defender's corner, and the
 * faction's buildings beyond the field's right edge. Nothing is a hex.
 *
 * The wall is not drawn here any more: a siege's wall line stands on the
 * field's wall column with its damage, its moat and towers
 * (render/battle/siege.ts, bead bzc.256); an open-field town battle (fort
 * level 0) has no wall.
 *
 * Pure layout (unit tested) plus the painters used by the scenery canvas.
 */

import { hashInts } from "../../core/rng.ts";
import { FIELD_H, FIELD_W, FIELD_X, FIELD_Y } from "./geometry.ts";
import type { Box } from "./heroes.ts";

/** The field's right edge (odd rows stick out half a hex). */
const FIELD_RIGHT = FIELD_X + FIELD_W;
const FIELD_BOTTOM = FIELD_Y + FIELD_H;

/** The landmark's centre: behind the defender's corner, on the horizon. */
export const TOWN_LANDMARK_X = Math.round(FIELD_RIGHT - 64);
/** How much of the sky's lowest band the landmark takes (distance). */
export const TOWN_LANDMARK_HAZE = 0.15;

/**
 * The town's buildings start this far right of the field: the wall line
 * stands on the field itself (bead bzc.256), so the town begins just
 * beyond its edge.
 */
export const TOWN_INSIDE_LEFT = Math.round(FIELD_RIGHT + 80);

/**
 * The town behind the wall, seen in a window wider than the field: the
 * faction's town-screen buildings standing in loose rows right of the
 * field (`x` the foot's centre, `y` its bottom row), back to front. The
 * camp stage stands sparser. No look repeats until every one has stood.
 */
export function townBuildingSpots(
  seed: number,
  kinds: number,
  camp: boolean,
  right: number,
): Spot2[] {
  if (kinds === 0) return [];
  const out: Spot2[] = [];
  const dx = camp ? 104 : 80;
  const dy = camp ? 86 : 66;
  const order: number[] = [];
  let row = 0;
  for (let y = FIELD_Y + 50; y < FIELD_BOTTOM + 150; y += dy, row++) {
    for (let x = TOWN_INSIDE_LEFT + (row % 2) * (dx / 2); x < right; x += dx) {
      const k = out.length;
      const jx = (unit(seed, 90, k) - 0.5) * 20;
      const jy = (unit(seed, 91, k) - 0.5) * 14;
      if (order.length === 0) for (let i = 0; i < kinds; i++) order.push(i);
      const pick = Math.floor(unit(seed, 92, k) * order.length);
      const index = order.splice(pick, 1)[0] as number;
      out.push({ index, x: Math.round(x + jx), y: Math.round(y + jy) });
    }
  }
  return out.sort((a, b) => a.y - b.y);
}

/** A placed building: its index in the list and its foot's centre. */
export interface Spot2 {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** A 0..1 value from the seed and some labels. */
function unit(seed: number, ...labels: number[]): number {
  return (hashInts(seed, ...labels) >>> 0) / 4294967296;
}

/**
 * Where the scenery beside the field keeps clear of the town: the strip
 * right of the field, from above the horizon to the canvas's bottom (inside
 * the walls is the town, not the meadow).
 */
export function townClearBox(): Box {
  return {
    x0: FIELD_RIGHT + 2,
    y0: FIELD_Y - 200,
    x1: Number.POSITIVE_INFINITY,
    y1: Number.POSITIVE_INFINITY,
  };
}

type Img = CanvasImageSource & {
  readonly width: number;
  readonly height: number;
};

/** The loaded images of one town's look, in its lists' order. */
export interface TownImages {
  readonly towers: readonly Img[];
  readonly walls: readonly Img[];
  readonly gates: readonly Img[];
  readonly landmark: Img | null;
  /** The faction's town-screen buildings, standing behind the wall. */
  readonly buildings: readonly Img[];
  /** The camp stage (fort level 0-1): the buildings stand sparser. */
  readonly camp: boolean;
}

/**
 * The landmark on the horizon (stage pixels, the scenery canvas's
 * transform): drawn after the horizon's front row and before the meadow's
 * ragged foot, which then grows over its bottom rows.
 */
export function paintTownLandmark(
  ctx: CanvasRenderingContext2D,
  town: TownImages,
  horizonY: number,
  haze: string,
): void {
  const img = town.landmark;
  if (img === null) return;
  const x = Math.round(TOWN_LANDMARK_X - img.width / 2);
  const y = horizonY - img.height;
  ctx.drawImage(img, x, y);
  // A little of the sky laid over it: it stands some way off.
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const hctx = c.getContext("2d");
  if (hctx === null) return;
  hctx.drawImage(img, 0, 0);
  hctx.globalCompositeOperation = "source-atop";
  hctx.fillStyle = haze;
  hctx.fillRect(0, 0, c.width, c.height);
  ctx.save();
  ctx.globalAlpha = TOWN_LANDMARK_HAZE;
  ctx.drawImage(c, x, y);
  ctx.restore();
}

/**
 * The town behind the wall (after the side scenery). The wall itself is
 * no longer painted here: a siege draws its wall line on the field's wall
 * column, with its damage (render/battle/siege.ts, bead bzc.256), and an
 * open-field town battle (fort level 0) has no wall. `right` is the
 * scenery canvas's right edge.
 */
export function paintTownInside(
  ctx: CanvasRenderingContext2D,
  town: TownImages,
  seed: number,
  right: number,
): void {
  const n = town.buildings.length;
  for (const b of townBuildingSpots(seed, n, town.camp, right - 40)) {
    const img = town.buildings[b.index];
    if (img === undefined) continue;
    ctx.drawImage(img, Math.round(b.x - img.width / 2), b.y - img.height);
  }
}
