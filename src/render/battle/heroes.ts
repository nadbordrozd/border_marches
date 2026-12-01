/**
 * The heroes on the battlefield (bead bzc.224, docs/design/BATTLE_SCENE.md
 * section 3): each side's hero stands mounted at its top corner, up in the
 * backdrop band on the meadow line just outside the field, "leading from
 * the back" as in Heroes II, with a banner in its player's colour on a pole
 * in front of it whose cloth flies over the field's corner, above the
 * stacks of row 0. A side without a hero (neutral guards, a garrison) shows
 * none. The attacker (left) faces right like every sprite; the defender's
 * figure is mirrored to face left (battle facing, ART_DIRECTION.md section
 * 8). Idle motion: a one-pixel bob and the banner's wave, still under
 * reduced motion.
 *
 * Placement is by each sprite's opaque columns (HERO_OPAQUE_X): the figure
 * ends HERO_GAP px short of the field's outer edge, so it needs at most
 * 81 px beside the field (a landscape window's zoom is set by its height,
 * which leaves at least 82 px there at 1024 x 768) and its head stays
 * within the 86 px of band a landscape window at zoom 1 or more shows
 * above row 0; a shorter view steps the heroes down (heroSpot).
 */

import type { BattleSide } from "../../core/battle/index.ts";
import { HERO_OPAQUE_X } from "../../assets/hero-bounds.ts";
import { OWNER_FLAG } from "../../assets/owner-flag.ts";
import type { UnitAsset } from "../../assets/manifest.ts";
import { UNIT_OPAQUE_TOP } from "../../assets/unit-tops.ts";
import { FLAG_FRAMES, FLAG_FRAME_MS } from "../map/owner-flag.ts";
import { FIELD_W, FIELD_X, FIELD_Y } from "./geometry.ts";
import type { Point } from "./geometry.ts";

/** A hero figure ready to draw. */
export interface HeroFigure {
  /** The mounted sprite, already mirrored for the defender. */
  readonly img: CanvasImageSource & { readonly width: number };
  readonly asset: UnitAsset;
  /** The banner's wave frames in the side's colour (may be empty). */
  readonly banner: readonly (CanvasImageSource & {
    readonly width: number;
    readonly height: number;
  })[];
}

/** The field's right edge (odd rows stick out half a hex). */
const FIELD_RIGHT = FIELD_X + FIELD_W;

/** Pixels between a hero's opaque side and the field's outer edge. */
export const HERO_GAP = 12;
/** Where heroes stand: on the meadow line just below row 0's top. */
export const HERO_FEET_Y = FIELD_Y + 8;
/** The banner cloth's lowest row: above the tallest row-0 head (50 px). */
export const BANNER_CLOTH_BOTTOM = FIELD_Y - 51;
/** Rows a hero needs above its feet: the tallest figure and its bob. */
export const HERO_HEIGHT = 88;
/** The banner pole's column: between the figure and the field's edge. */
export const BANNER_POLE_X: Readonly<Record<BattleSide, number>> = {
  attacker: Math.round(FIELD_X - 5),
  defender: Math.round(FIELD_RIGHT + 5),
};

/**
 * Where the heroes and their banners stand in a view whose top edge is
 * stage row `viewTop`: in the band (HERO_FEET_Y, BANNER_CLOTH_BOTTOM)
 * whenever the view shows it whole, which every landscape window at zoom 1
 * or more does; in a window whose zoom had to drop below 1 (only 50 px of
 * band left) they step down beside the field just far enough to stay whole.
 */
export interface HeroSpot {
  readonly feetY: number;
  readonly clothBottom: number;
}

export function heroSpot(viewTop = -Infinity): HeroSpot {
  const clothRows = OWNER_FLAG.clothBottom + 1;
  return {
    feetY: Math.max(HERO_FEET_Y, Math.ceil(viewTop + HERO_HEIGHT)),
    clothBottom: Math.max(
      BANNER_CLOTH_BOTTOM,
      Math.ceil(viewTop + clothRows + 1),
    ),
  };
}

const BAND: HeroSpot = heroSpot();

/** A box (stage pixels) that scenery keeps clear of. */
export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** A sprite's opaque columns [first, width] (the whole canvas if unknown). */
function opaqueX(asset: UnitAsset): readonly [number, number] {
  return HERO_OPAQUE_X[asset.key] ?? [0, asset.w];
}

/**
 * The stage x of the left edge of a hero's canvas: the attacker's opaque
 * right side HERO_GAP short of the field's left edge, the defender's
 * (mirrored) opaque left side HERO_GAP past the field's right edge.
 */
export function heroLeft(side: BattleSide, asset: UnitAsset): number {
  const [ox, ow] = opaqueX(asset);
  return side === "attacker"
    ? Math.floor(FIELD_X - HERO_GAP - (ox + ow))
    : Math.ceil(FIELD_RIGHT + HERO_GAP - (asset.w - ox - ow));
}

/** The opaque box a hero's figure covers (bob aside), in stage pixels. */
export function heroFigureBox(
  side: BattleSide,
  asset: UnitAsset,
  spot: HeroSpot = BAND,
): Box {
  const [ox, ow] = opaqueX(asset);
  const left = heroLeft(side, asset);
  const x0 = side === "attacker" ? left + ox : left + asset.w - ox - ow;
  const top = spot.feetY - asset.feet.contactY;
  return {
    x0,
    y0: top + (UNIT_OPAQUE_TOP[asset.key] ?? 0),
    x1: x0 + ow,
    y1: spot.feetY,
  };
}

/** The banner's box: the pole and the cloth flying over the field's corner. */
export function bannerBox(side: BattleSide, spot: HeroSpot = BAND): Box {
  const pole = BANNER_POLE_X[side];
  const top = spot.clothBottom - OWNER_FLAG.clothBottom;
  const cloth = OWNER_FLAG.w - OWNER_FLAG.poleX;
  return side === "attacker"
    ? { x0: pole - OWNER_FLAG.poleX, y0: top, x1: pole + cloth, y1: spot.feetY }
    : {
        x0: pole - cloth,
        y0: top,
        x1: pole + OWNER_FLAG.poleX,
        y1: spot.feetY,
      };
}

/**
 * The space any hero and its banner may take beside the field, in the band
 * or stepped down, which side scenery keeps clear of.
 */
export function heroBox(side: BattleSide): Box {
  const banner = bannerBox(side);
  const y0 = FIELD_Y - 90;
  const y1 = heroSpot(FIELD_Y - 52).feetY + 6;
  return side === "attacker"
    ? { x0: FIELD_X - HERO_GAP - 72, y0, x1: banner.x1, y1 }
    : { x0: banner.x0, y0, x1: FIELD_RIGHT + HERO_GAP + 72, y1 };
}

/**
 * Where a hero's spells start: before its figure, at chest height, in the
 * band (the animator's cast flourishes and projectiles).
 */
export function heroCastPoint(side: BattleSide): Point {
  return side === "attacker"
    ? { x: FIELD_X - HERO_GAP - 24, y: HERO_FEET_Y - 52 }
    : { x: FIELD_RIGHT + HERO_GAP + 24, y: HERO_FEET_Y - 52 };
}

/** The idle bob: 0 or -1 pixel, sides out of step; 0 when reduced. */
export function heroBob(
  side: BattleSide,
  now: number,
  reduced: boolean,
): number {
  if (reduced) return 0;
  const phase = Math.floor((now + (side === "defender" ? 700 : 0)) / 700);
  return phase % 2 === 0 ? 0 : -1;
}

/** Draws one side's hero and banner (the caller sorts it among the units). */
export function drawHero(
  ctx: CanvasRenderingContext2D,
  side: BattleSide,
  hero: HeroFigure,
  now: number,
  reduced: boolean,
  spot: HeroSpot = BAND,
): void {
  const { img, asset } = hero;
  const box = heroFigureBox(side, asset, spot);
  // Contact shadow under the mount, as under the stacks.
  ctx.fillStyle = "rgba(16, 20, 8, 0.28)";
  ctx.beginPath();
  ctx.ellipse((box.x0 + box.x1) / 2, spot.feetY - 1, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const top = spot.feetY - asset.feet.contactY + heroBob(side, now, reduced);
  ctx.drawImage(img, heroLeft(side, asset), Math.round(top));
  drawBanner(ctx, side, hero, now, reduced, spot);
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  side: BattleSide,
  hero: HeroFigure,
  now: number,
  reduced: boolean,
  spot: HeroSpot,
): void {
  const frame = reduced
    ? hero.banner[0]
    : hero.banner[Math.floor(now / FLAG_FRAME_MS) % FLAG_FRAMES];
  if (frame === undefined) return;
  const poleX = BANNER_POLE_X[side];
  const clothRows = OWNER_FLAG.clothBottom + 1;
  const top = spot.clothBottom - OWNER_FLAG.clothBottom;
  const groundY = spot.feetY - 1;
  const poleTop = top + clothRows - 1;
  // The pole: two wood columns in a dark outline, from the cloth down.
  ctx.fillStyle = "#1a1208";
  ctx.fillRect(poleX - 2, poleTop, 4, groundY - poleTop + 1);
  ctx.fillStyle = "#8a5a32";
  ctx.fillRect(poleX - 1, poleTop, 2, groundY - poleTop);
  const w = frame.width;
  if (side === "attacker") {
    // The cloth flies right, over the field's corner.
    ctx.drawImage(
      frame,
      0,
      0,
      w,
      clothRows,
      poleX - OWNER_FLAG.poleX,
      top,
      w,
      clothRows,
    );
    return;
  }
  // The defender's cloth flies left: the flag mirrored, its pole kept.
  ctx.save();
  ctx.translate(poleX - (w - OWNER_FLAG.poleX) + w, top);
  ctx.scale(-1, 1);
  ctx.drawImage(frame, 0, 0, w, clothRows, 0, 0, w, clothRows);
  ctx.restore();
}
