/**
 * Town battles (bead bzc.228, docs/design/BATTLE_SCENE.md 6 (c)): when the
 * defender fights at its own town, the town stands on the defender's side
 * of the battlefield, drawn only: a wall of towers, wall sections and a
 * gate in one column just outside the field's right edge (a fence of posts
 * at the camp stage), and the town's landmark (its keep, or the camp's)
 * standing on the horizon behind the defender's corner. Nothing is a hex;
 * the rules never see it.
 *
 * The wall column sits in the strip every landscape window shows beside
 * the field (BATTLE_SCENE.md 3), the strip the defender's hero stands in:
 * the hero is drawn over the wall's top end, so it stays whole. Pieces are
 * laid top to bottom, each lower one in front of the one above, so the
 * wall reads as running down the field's edge toward the viewer.
 *
 * Pure layout (unit tested) plus a painter used by the scenery canvas.
 */

import { hashInts } from "../../core/rng.ts";
import { FIELD_H, FIELD_W, FIELD_X, FIELD_Y } from "./geometry.ts";
import type { Box } from "./heroes.ts";

/** The field's right edge (odd rows stick out half a hex). */
const FIELD_RIGHT = FIELD_X + FIELD_W;
const FIELD_BOTTOM = FIELD_Y + FIELD_H;

/** The wall column's centre: in the strip beside the field's right edge. */
export const TOWN_WALL_X = Math.round(FIELD_RIGHT + 44);
/** Pieces never reach further left than this (clear of every hex). */
export const TOWN_WALL_LEFT = Math.ceil(FIELD_RIGHT + 4);
/** The first (furthest) piece's foot: a little below the horizon. */
export const TOWN_WALL_TOP = FIELD_Y + 34;
/** The last (nearest) piece's foot: below the field's bottom row. */
export const TOWN_WALL_BOTTOM = FIELD_BOTTOM + 46;
/** Rows between two pieces' feet. */
export const TOWN_WALL_STEP = 46;
/** The landmark's centre: behind the defender's corner, on the horizon. */
export const TOWN_LANDMARK_X = Math.round(FIELD_RIGHT - 64);
/** How much of the sky's lowest band the landmark takes (distance). */
export const TOWN_LANDMARK_HAZE = 0.15;

export type TownPieceKind = "tower" | "wall" | "gate";

/** A placed wall piece: `x` the foot's centre, `y` its bottom row. */
export interface TownPiece {
  readonly kind: TownPieceKind;
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** How many looks of each kind a town has. */
export interface TownKinds {
  readonly towers: number;
  readonly walls: number;
  readonly gates: number;
}

/**
 * The wall column, back to front: a tower at each end and every fourth
 * piece, the gate at the middle (level with the field's middle row), wall
 * sections between; looks picked by the seed, never the same wall section
 * twice in a row when there is a choice. A kind with no looks is skipped
 * (a tower without art becomes a wall section, and so on).
 */
export function townWallSpots(seed: number, kinds: TownKinds): TownPiece[] {
  const out: TownPiece[] = [];
  const n = Math.floor((TOWN_WALL_BOTTOM - TOWN_WALL_TOP) / TOWN_WALL_STEP) + 1;
  const gateAt = Math.floor(n / 2);
  let prevWall = -1;
  for (let i = 0; i < n; i++) {
    let kind: TownPieceKind =
      i === gateAt ? "gate" : i % 4 === 0 || i === n - 1 ? "tower" : "wall";
    if (kind === "gate" && kinds.gates === 0) kind = "tower";
    if (kind === "tower" && kinds.towers === 0) kind = "wall";
    if (kind === "wall" && kinds.walls === 0)
      kind = kinds.towers > 0 ? "tower" : "gate";
    const count =
      kind === "tower"
        ? kinds.towers
        : kind === "wall"
          ? kinds.walls
          : kinds.gates;
    if (count === 0) continue;
    let index = (hashInts(seed, 80, i) >>> 0) % count;
    if (kind === "wall") {
      if (index === prevWall && count > 1) index = (index + 1) % count;
      prevWall = index;
    }
    out.push({
      kind,
      index,
      x: TOWN_WALL_X,
      y: TOWN_WALL_TOP + i * TOWN_WALL_STEP,
    });
  }
  return out;
}

/** The town's buildings behind the wall start this far right of the field. */
export const TOWN_INSIDE_LEFT = Math.round(FIELD_RIGHT + 120);

/**
 * The town behind the wall, seen in a window wider than the field: the
 * faction's town-screen buildings standing in loose rows right of the wall
 * column (`x` the foot's centre, `y` its bottom row), back to front. The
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

/** The images of a kind of piece. */
function imagesOf(town: TownImages, kind: TownPieceKind): readonly Img[] {
  return kind === "tower"
    ? town.towers
    : kind === "wall"
      ? town.walls
      : town.gates;
}

/** The left edge of a piece of width w centred on the column, kept off the field. */
export function pieceLeft(x: number, w: number): number {
  return Math.max(TOWN_WALL_LEFT, Math.round(x - w / 2));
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
 * The town behind the wall, then the wall column, back to front (after the
 * side scenery). `right` is the scenery canvas's right edge.
 */
export function paintTownWall(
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
  const kinds = {
    towers: town.towers.length,
    walls: town.walls.length,
    gates: town.gates.length,
  };
  for (const p of townWallSpots(seed, kinds)) {
    const img = imagesOf(town, p.kind)[p.index];
    if (img === undefined) continue;
    ctx.drawImage(img, pieceLeft(p.x, img.width), p.y - img.height);
  }
}
