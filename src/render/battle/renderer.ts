/**
 * Draws a battle {@link Scene} on a 2D canvas: the terrain's textured ground
 * with faint hex outlines (Heroes II style), the hover and turn overlays,
 * obstacles and units back to front, the stacks' small marks (counts,
 * condition badges, enemy plans: each inside its own hex and off every
 * head, tags.ts), and the effects.
 *
 * Sprites are drawn 1:1 in stage pixels (never resampled; the stage is
 * scaled as a whole by the zoom). Creature art faces right (south-east); a
 * stack facing left is drawn mirrored (bead bzc.207, ART_DIRECTION.md
 * section 8, 2026-11-30), feet kept on its hex.
 */

import {
  BATTLE_HEX_COUNT,
  hexFromIndex,
  hexIndex,
} from "../../core/battle/index.ts";
import type { Hex, StackId } from "../../core/battle/index.ts";
import { artMissing } from "../../assets/missing-art.ts";
import type { BattleArt } from "./assets.ts";
import {
  conditionIcon,
  groundIcon,
  groundPiece,
  shellMarkerIcon,
  standsUp,
  unitImage,
} from "./assets.ts";
import { BADGE_SIZE, badgeRects, visibleLinks } from "./grammar-view.ts";
import type { GroundMark } from "./grammar-view.ts";
import { dimRgb, dimmed } from "./dim.ts";
import { bannerBox, heroSpot, drawHero } from "./heroes.ts";
import type { HeroSpot } from "./heroes.ts";
import type { BattleSide } from "../../core/battle/index.ts";
import {
  FIELD_W,
  FIELD_X,
  FIELD_Y,
  HEX_SIZE,
  STAGE_H,
  STAGE_W,
  hexCorners,
  hexToStage,
  stageToHex,
} from "./geometry.ts";
import type {
  Badge,
  Banner,
  HexMark,
  IntentMark,
  Scene,
  UnitView,
} from "./scene.ts";
import { DEFEND_W, sceneTags } from "./tags.ts";
import type { TagBox, UnitTags } from "./tags.ts";
import { stillContext, stillCopy } from "../still.ts";
import { drawFx, motifScale, pixLine } from "../fx/field.ts";
import {
  drawDeckGuns,
  drawPiece,
  drawSeaGlints,
  onSea,
  paintNavalField,
} from "./naval.ts";
import type { NavalPiece } from "./naval.ts";
import {
  PALETTES,
  SCHOOL_PALETTES,
  shapeSize,
  shapeSprite,
} from "../fx/pixels.ts";
import type { Palette, ShapeId } from "../fx/pixels.ts";
import {
  CATAPULT_Y,
  catapultLoaded,
  drawBoulder,
  drawCatapult,
  drawMoat,
  drawSiegeMarks,
  drawSiegeRubble,
  fallbackSiegeImages,
  siegeDrawables,
} from "./siege.ts";
import type { SiegeDrawable } from "./siege.ts";

/** How long a new ground icon takes to grow in (ms, scene clock). */
export const GROUND_GROW_MS = 320;

export const SIDE_COLORS = {
  attacker: { chip: "#24477e", edge: "#9cc3ff" },
  defender: { chip: "#7e2424", edge: "#ffb09c" },
} as const;

const NUMBER_FONT = "bold 12px Verdana, Geneva, sans-serif";
const MORE_FONT = "bold 10px Verdana, Geneva, sans-serif";
const SIZE_FONT = "bold 9px Verdana, Geneva, sans-serif";

function hexPath(ctx: CanvasRenderingContext2D, h: Hex, inset = 0): void {
  const pts = hexCorners(h, inset);
  ctx.beginPath();
  pts.forEach((p, i) =>
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
  );
  ctx.closePath();
}

/** Ground and grid, drawn once per battle at stage resolution. */
export function paintBackground(art: BattleArt): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = STAGE_W;
  c.height = STAGE_H;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;
  if (art.scenery) {
    // The terrain's scene (bead bzc.224): backdrop, decals, side scenery.
    ctx.drawImage(art.scenery.canvas, art.scenery.x, art.scenery.y);
  } else {
    const pattern = ctx.createPattern(art.land ?? art.ground, "repeat");
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
  }
  // A sea layout (NAVAL.md 3.8): deck, water, planks and rails (the naval
  // scene, bead bzc.229, already holds the deck and the water).
  if (art.naval) paintNavalField(ctx, art.naval, !art.scenery);
  ctx.strokeStyle = "rgba(24, 32, 12, 0.26)";
  ctx.lineWidth = 1;
  for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
    hexPath(ctx, hexFromIndex(i), 0.5);
    ctx.stroke();
  }
  return stillCopy(c);
}

type Sprite = HTMLImageElement | HTMLCanvasElement;

const mirrors = new WeakMap<Sprite, HTMLCanvasElement>();

/** A sprite flipped left to right, pixel for pixel (cached). */
function mirrored(img: Sprite): HTMLCanvasElement {
  let m = mirrors.get(img);
  if (!m) {
    m = document.createElement("canvas");
    m.width = img.width;
    m.height = img.height;
    const ctx = stillContext(m);
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.translate(img.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
    }
    mirrors.set(img, m);
  }
  return m;
}

const silhouettes = new Map<string, Map<Sprite, HTMLCanvasElement>>();

/** A one-colour copy of a sprite's opaque pixels (hit flash, frost tint). */
function silhouette(img: Sprite, color = "#ff3b2a"): HTMLCanvasElement {
  let byImg = silhouettes.get(color);
  if (!byImg) {
    byImg = new Map();
    silhouettes.set(color, byImg);
  }
  let s = byImg.get(img);
  if (!s) {
    s = document.createElement("canvas");
    s.width = img.width;
    s.height = img.height;
    const ctx = stillContext(s);
    if (ctx) {
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, s.width, s.height);
    }
    byImg.set(img, s);
  }
  return s;
}

/** Draws a sprite with its feet kept; squash shrinks it toward them. */
function blitSquashed(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource & { width: number; height: number },
  left: number,
  top: number,
  squash: number,
): void {
  if (squash >= 0.999) {
    ctx.drawImage(img, left, top);
    return;
  }
  const h = Math.max(1, Math.round(img.height * squash));
  const w = Math.round(img.width * (1 + (1 - squash) * 0.25));
  ctx.drawImage(
    img,
    left - Math.round((w - img.width) / 2),
    top + img.height - h,
    w,
    h,
  );
}

const MARK_STYLE: Readonly<
  Record<HexMark, { fill: string | null; stroke: string | null; width: number }>
> = {
  // Lit, never darkened: a dark hex reads as blocked (bead bzc.321.6).
  reachable: { fill: "rgba(255, 244, 190, 0.2)", stroke: null, width: 0 },
  path: { fill: "rgba(255, 246, 200, 0.16)", stroke: null, width: 0 },
  "move-target": {
    fill: "rgba(255, 246, 200, 0.28)",
    stroke: "#fff6c8",
    width: 2,
  },
  "attack-from": {
    fill: "rgba(255, 214, 92, 0.30)",
    stroke: "#ffd65c",
    width: 2,
  },
  target: { fill: "rgba(230, 40, 24, 0.24)", stroke: "#ff4b33", width: 2.5 },
  "target-blocked": {
    fill: "rgba(40, 40, 40, 0.22)",
    stroke: "rgba(240, 240, 240, 0.6)",
    width: 1.5,
  },
  inspect: { fill: null, stroke: "rgba(255, 255, 255, 0.75)", width: 1.5 },
  "act-valid": {
    fill: "rgba(96, 214, 200, 0.16)",
    stroke: "rgba(120, 232, 216, 0.7)",
    width: 1.5,
  },
  "act-hover": {
    fill: "rgba(96, 214, 200, 0.34)",
    stroke: "#8ff5e6",
    width: 3,
  },
  "act-noeffect": {
    fill: "rgba(150, 120, 70, 0.12)",
    stroke: "rgba(190, 160, 105, 0.6)",
    width: 1.5,
  },
  chosen: { fill: "rgba(255, 214, 92, 0.30)", stroke: "#ffd65c", width: 3 },
  after: { fill: "rgba(140, 230, 110, 0.2)", stroke: null, width: 0 },
  swap: { fill: "rgba(96, 214, 200, 0.3)", stroke: "#8ff5e6", width: 2.5 },
};

/** Teal of swaps and act targets. */
const TEAL = "#8ff5e6";

/** The stepped pulse of targeting marks: 0..3, still (1) when reduced. */
function pulseStep(scene: Scene): number {
  if (scene.reduced) return 1;
  return [0, 1, 2, 3, 2, 1][Math.floor(scene.now / 140) % 6] ?? 1;
}

/** Targeting: a dark veil over every hex that cannot be chosen. */
function drawVeil(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const focus = scene.overlay.focus;
  if (!focus?.dim) return;
  ctx.save();
  ctx.fillStyle = "rgba(6, 8, 4, 0.42)";
  for (let i = 0; i < BATTLE_HEX_COUNT; i++) {
    if (focus.hexes.has(i)) continue;
    hexPath(ctx, hexFromIndex(i), 0);
    ctx.fill();
  }
  ctx.restore();
}

/** Targeting: a pulsing ring at the feet of each valid target stack. */
function drawTargetRings(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const focus = scene.overlay.focus;
  if (!focus || focus.ringed.size === 0) return;
  const b = pulseStep(scene);
  ctx.save();
  for (const id of focus.ringed) {
    const u = scene.units.get(id);
    if (!u || !u.visible) continue;
    const rx = 21 + b * 1.5;
    const ry = 8 + b * 0.6;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y - 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#0d2522";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = b >= 2 ? "#c8fff6" : TEAL;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMarks(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  /** Only these hexes (a second pass over the wall line), without the veil. */
  only?: (index: number) => boolean,
): void {
  const { overlay } = scene;
  if (only === undefined) drawVeil(ctx, scene);
  const pulse = pulseStep(scene);
  // Reachable shading first, then everything else over it.
  for (const pass of [true, false]) {
    for (const [i, mark] of overlay.marks) {
      if ((mark === "reachable") !== pass) continue;
      if (only !== undefined && !only(i)) continue;
      const st = MARK_STYLE[mark];
      const h = hexFromIndex(i);
      if (st.fill) {
        hexPath(ctx, h, 1);
        ctx.fillStyle = st.fill;
        ctx.fill();
      }
      if (st.stroke) {
        // Valid targets pulse (a stepped brightening, still when reduced).
        const w = mark === "act-valid" ? st.width + pulse * 0.5 : st.width;
        hexPath(ctx, h, 1 + w / 2);
        ctx.strokeStyle =
          mark === "act-valid" && pulse >= 2 ? "#c8fff6" : st.stroke;
        ctx.lineWidth = w;
        ctx.stroke();
      }
      if (mark === "path") {
        const c = hexToStage(h);
        ctx.fillStyle = "#fff6c8";
        ctx.strokeStyle = "#2a2412";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y + 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  if (only !== undefined) return;
  drawReachEdge(ctx, scene);
  if (overlay.active) {
    // The turn glow: a stepped pulse (no soft glow), still when reduced.
    const step = Math.floor(scene.now / 160) % 6;
    const bright = scene.reduced ? 1 : ([0, 1, 2, 3, 2, 1][step] ?? 1);
    hexPath(ctx, overlay.active, 1);
    ctx.fillStyle = `rgba(255, 214, 92, ${0.18 + bright * 0.04})`;
    ctx.fill();
    hexPath(ctx, overlay.active, 2);
    ctx.strokeStyle = bright >= 2 ? "#fff0a0" : "#ffd65c";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (bright >= 2) {
      hexPath(ctx, overlay.active, -1 - (bright - 2) * 2);
      ctx.strokeStyle = "rgba(255, 214, 92, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

/**
 * The path round some hexes: every hex edge whose neighbour across is not
 * one of them.
 */
function outlinePath(
  ctx: CanvasRenderingContext2D,
  hexes: readonly Hex[],
): void {
  const inside = new Set(hexes.map(hexIndex));
  ctx.beginPath();
  for (const h of hexes) {
    const c = hexToStage(h);
    const pts = hexCorners(h, 1);
    for (let i = 0; i < 6; i++) {
      const a = pts[i] as { x: number; y: number };
      const b = pts[(i + 1) % 6] as { x: number; y: number };
      // The neighbour across this edge: the centre mirrored through it.
      const across = stageToHex({
        x: c.x + (a.x + b.x - 2 * c.x),
        y: c.y + (a.y + b.y - 2 * c.y),
      });
      if (across !== null && inside.has(hexIndex(across))) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
  }
}

/**
 * The reach's edge: a thin light line on a dark one, so the lit hexes show
 * on pale grounds (snow, sand) as well as on dark ones.
 */
function drawReachEdge(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { marks, active } = scene.overlay;
  const hexes = [...marks]
    .filter(([, m]) => m !== "target-blocked" && m !== "inspect")
    .map(([i]) => hexFromIndex(i));
  if (![...marks.values()].includes("reachable")) return;
  // The stack's own hex is inside: no line between it and where it can go.
  if (active) hexes.push(active);
  outlinePath(ctx, hexes);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(24, 20, 6, 0.45)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 246, 200, 0.85)";
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

/**
 * An area as one outline: every hex edge whose neighbour across is not in
 * the area, dashed orange over a light wash.
 */
function drawArea(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const area = scene.overlay.area;
  if (!area || area.length === 0) return;
  ctx.save();
  for (const h of area) {
    hexPath(ctx, h, 0.5);
    ctx.fillStyle = "rgba(255, 150, 60, 0.16)";
    ctx.fill();
  }
  outlinePath(ctx, area);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1a1208";
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = "#ffa04a";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/** A round badge with a glyph on a swap partner. */
function drawSwapBadge(
  ctx: CanvasRenderingContext2D,
  u: UnitView,
  box: TagBox,
): void {
  const x = Math.round(u.x) + box.x + box.w / 2;
  const y = Math.round(u.y) + box.y + box.h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = "#123a36";
  ctx.fill();
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Two arrows: the swap glyph.
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 2);
  ctx.lineTo(x + 4, y - 2);
  ctx.lineTo(x + 1.5, y - 4.5);
  ctx.moveTo(x + 4, y + 2);
  ctx.lineTo(x - 4, y + 2);
  ctx.lineTo(x - 1.5, y + 4.5);
  ctx.stroke();
  ctx.restore();
}

/** Chosen-target order numbers, at the top of each hex. */
function drawLabels(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const labels = scene.overlay.labels;
  if (!labels || labels.length === 0) return;
  ctx.save();
  ctx.font = "bold 11px Verdana, Geneva, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const l of labels) {
    const c = hexToStage(l.hex);
    const x = c.x - 20;
    const y = c.y - 4;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd65c";
    ctx.fill();
    ctx.strokeStyle = "#1a1208";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#1a1208";
    ctx.fillText(l.text, x, y + 0.5);
  }
  ctx.restore();
}

/** The attack arrow from the attack hex into the target. */
function drawStrikeArrow(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const s = scene.overlay.strike;
  if (!s) return;
  const a = hexToStage(s.from);
  const b = hexToStage(s.target);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // A short arrow across the shared edge, off the attacker's own face.
  const x0 = a.x + ux * (len * 0.3);
  const y0 = a.y + uy * (len * 0.3);
  const x1 = a.x + ux * (len * 0.7);
  const y1 = a.y + uy * (len * 0.7);
  const hw = 8;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x0 - uy * 3.5, y0 + ux * 3.5);
  ctx.lineTo(x1 - ux * 12 - uy * 3.5, y1 - uy * 12 + ux * 3.5);
  ctx.lineTo(x1 - ux * 12 - uy * hw, y1 - uy * 12 + ux * hw);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - ux * 12 + uy * hw, y1 - uy * 12 - ux * hw);
  ctx.lineTo(x1 - ux * 12 + uy * 3.5, y1 - uy * 12 - ux * 3.5);
  ctx.lineTo(x0 + uy * 3.5, y0 - ux * 3.5);
  ctx.closePath();
  ctx.fillStyle = "#ffd65c";
  ctx.strokeStyle = "#1a1208";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

type Drawable =
  | { kind: "unit"; y: number; unit: UnitView }
  | { kind: "hero"; y: number; side: BattleSide }
  | { kind: "obstacle"; y: number; index: number }
  | { kind: "piece"; y: number; index: number; piece: NavalPiece }
  | { kind: "siege"; y: number; piece: SiegeDrawable }
  | { kind: "wall"; y: number; mark: GroundMark }
  | { kind: "catapult"; y: number };

function hasPip(u: UnitView, kind: string): boolean {
  return u.pips.some((p) => p.kind === kind);
}

/** Where a unit's sprite is drawn (the image, mirrored if need be). */
function unitSprite(
  art: BattleArt,
  u: UnitView,
): { img: Sprite; left: number; top: number } | null {
  const entry = unitImage(art.units, u.creatureId);
  if (entry === null) return null;
  const flip = u.facing === "left";
  const img: Sprite = flip ? mirrored(entry.img) : entry.img;
  const f = entry.asset.feet;
  const footMid = (f.footLeft + f.footRight) / 2;
  return {
    img,
    left: Math.round(u.x - (flip ? img.width - footMid : footMid)),
    top: Math.round(u.y - f.contactY - u.lift),
  };
}

/**
 * A siege (bead bzc.256): a stack partly hidden by a wall piece drawn in
 * front of it shows through as a faint outline in its side's colour, so
 * the field stays readable beside the wall line.
 */
function drawWallGhosts(
  ctx: CanvasRenderingContext2D,
  art: BattleArt,
  scene: Scene,
  pieces: readonly SiegeDrawable[],
): void {
  if (pieces.length === 0) return;
  for (const u of scene.units.values()) {
    if (!u.visible || u.alpha < 0.5) continue;
    const s = unitSprite(art, u);
    if (s === null) continue;
    const x0 = s.left;
    const x1 = s.left + s.img.width;
    const hidden = pieces.some(
      (p) =>
        p.y > u.y &&
        p.box.x0 < x1 - 14 &&
        x0 + 14 < p.box.x1 &&
        p.box.y0 < u.y - 6 &&
        s.top < p.box.y1,
    );
    if (!hidden) continue;
    ctx.globalAlpha = 0.4;
    ctx.drawImage(silhouette(s.img, SIDE_COLORS[u.side].edge), s.left, s.top);
    ctx.globalAlpha = 1;
  }
}

/** The plain colours drawn on a stack, as they are and darkened. */
const UNIT_COLOURS = {
  lit: { shadow: "16, 20, 8", frost: "#ffffff", ripple: "#d8eef0" },
  dim: {
    shadow: dimRgb(16, 20, 8),
    frost: `rgb(${dimRgb(255, 255, 255)})`,
    ripple: `rgb(${dimRgb(216, 238, 240)})`,
  },
} as const;

/** Where a sprite's flat copy is drawn for a 2 px outline round it. */
const OUTLINE = [
  [-2, 0],
  [2, 0],
  [0, -2],
  [0, 2],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

function drawUnit(
  ctx: CanvasRenderingContext2D,
  art: BattleArt,
  u: UnitView,
  now: number,
  reduced: boolean,
  /** Targeting: this stack cannot be chosen, all of it is darkened. */
  dim: boolean,
  /** The stack the pointed attack would hit: outlined in red. */
  struck = false,
): void {
  const entry = unitImage(art.units, u.creatureId);
  // Still loading (its file failed once): its count chip marks the hex.
  if (entry === null) {
    artMissing(`creature ${u.creatureId} on the field`);
    return;
  }
  ctx.globalAlpha = u.alpha;
  const { asset } = entry;
  // Every creature's art faces right; a stack facing left is mirrored.
  const flip = u.facing === "left";
  const img: Sprite = flip ? mirrored(entry.img) : entry.img;
  const look = (s: Sprite): Sprite => (dim ? dimmed(s) : s);
  const colours = dim ? UNIT_COLOURS.dim : UNIT_COLOURS.lit;
  const f = asset.feet;
  const footW = f.footRight - f.footLeft;
  // A Swimmer on a sea hex (NAVAL.md 3.8): its lower fifth below the
  // waterline, a ripple ring instead of a shadow.
  const swimming = u.lift === 0 && onSea(art.naval, u.x, u.y);
  const waterline = Math.round(u.y - f.contactY * 0.2);
  const air = Math.min(1, u.lift / 40);
  if (!swimming) {
    // Contact shadow: a flat ellipse under the feet (no blur); it shrinks
    // while the stack is in the air.
    ctx.fillStyle = `rgba(${colours.shadow}, 0.28)`;
    ctx.beginPath();
    ctx.ellipse(
      u.x,
      u.y - 1,
      (footW / 2 + 4) * (1 - air * 0.5),
      5 * (1 - air * 0.4),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, waterline);
    ctx.clip();
  }
  const footMid = (f.footLeft + f.footRight) / 2;
  const left = Math.round(u.x - (flip ? img.width - footMid : footMid));
  const top = Math.round(u.y - f.contactY - u.lift);
  if (struck) {
    // Its hex is hidden under it in a crowd: the sprite says it itself.
    const edge = silhouette(img, "#ff4b33");
    for (const [dx, dy] of OUTLINE)
      blitSquashed(ctx, edge, left + dx, top + dy, u.squash);
  }
  blitSquashed(ctx, look(img), left, top, u.squash);
  if (hasPip(u, "frozen")) {
    // A hold: an icy tint over the sprite, with a few frost pixels.
    ctx.globalAlpha = u.alpha * 0.5;
    blitSquashed(ctx, look(silhouette(img, "#9ee6ff")), left, top, u.squash);
    ctx.globalAlpha = u.alpha;
    ctx.fillStyle = colours.frost;
    for (let i = 0; i < 4; i++)
      ctx.fillRect(
        left + 8 + ((i * 13) % Math.max(1, img.width - 16)),
        top + 10 + ((i * 7) % 20),
        2,
        2,
      );
  }
  if (u.flash > 0) {
    ctx.globalAlpha = u.alpha * Math.min(1, u.flash) * 0.7;
    blitSquashed(ctx, look(silhouette(img)), left, top, u.squash);
  }
  if (u.glow && (u.glowK ?? 0) > 0) {
    // A buff, debuff or cast glow (bzc.208), in quarter steps.
    ctx.globalAlpha =
      u.alpha * (Math.ceil(Math.min(1, u.glowK ?? 0) * 4) / 4) * 0.55;
    blitSquashed(ctx, look(silhouette(img, u.glow)), left, top, u.squash);
  }
  if (swimming) {
    ctx.restore();
    ctx.strokeStyle = colours.ripple;
    drawRipple(ctx, u.x, waterline, footW / 2 + 6, now, reduced, u.alpha);
  }
  ctx.globalAlpha = 1;
  if (u.alpha > 0.5) drawIdleMarks(ctx, u, top, now, reduced, dim);
}

/**
 * The ripple ring round a Swimmer's waterline, in the current stroke
 * colour; it breathes slowly.
 */
function drawRipple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  now: number,
  reduced: boolean,
  alpha: number,
): void {
  const k = reduced ? 0 : Math.floor(((now / 700) % 3) as number);
  ctx.globalAlpha = alpha * 0.85;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(
    Math.round(x) + 0.5,
    y + 0.5,
    r + k,
    4 + k / 2,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.4;
  ctx.beginPath();
  ctx.ellipse(
    Math.round(x) + 0.5,
    y + 0.5,
    r + 5 + k,
    6 + k / 2,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const IDLE_PALETTES: Readonly<Record<"heartened" | "lucky", Palette>> = {
  heartened: PALETTES.gold,
  lucky: SCHOOL_PALETTES.bloom,
};

function sprite(
  ctx: CanvasRenderingContext2D,
  shape: ShapeId,
  pal: Palette,
  x: number,
  y: number,
  dim: boolean,
): void {
  const scale = motifScale(shape);
  const img = shapeSprite(shape, pal, scale);
  if (!img) return;
  const { w, h } = shapeSize(shape);
  ctx.drawImage(
    dim ? dimmed(img) : (img as CanvasImageSource),
    Math.round(x - (w * scale) / 2),
    Math.round(y - (h * scale) / 2),
  );
}

/** A repeatable 0..1 hash for idle sparkle spots. */
function spot(a: number, b: number): number {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Marks of a stack's state drawn every frame: sleeping "z"s and the
 * twinkles of Heartened and Lucky (still under reduced motion).
 */
function drawIdleMarks(
  ctx: CanvasRenderingContext2D,
  u: UnitView,
  top: number,
  now: number,
  reduced: boolean,
  dim: boolean,
): void {
  const hx = u.x + 12;
  const hy = top + 4;
  if (hasPip(u, "asleep") || hasPip(u, "napping")) {
    if (reduced) sprite(ctx, "z", SCHOOL_PALETTES.hush, hx, hy - 6, dim);
    else
      for (let i = 0; i < 3; i++) {
        const k = (now / 1400 + i / 3) % 1;
        if (k > 0.85) continue;
        sprite(
          ctx,
          "z",
          SCHOOL_PALETTES.hush,
          hx + k * 10 + Math.sin(k * 6) * 2,
          hy - k * 22,
          dim,
        );
      }
  }
  if (reduced) return;
  for (const kind of ["heartened", "lucky"] as const) {
    if (!hasPip(u, kind)) continue;
    const pal = IDLE_PALETTES[kind];
    // Two twinkles at hashed spots, each lit for 160 ms of every 900.
    for (let i = 0; i < 2; i++) {
      const t = now + i * 450 + (kind === "lucky" ? 220 : 0);
      const cycle = Math.floor(t / 900);
      const phase = (t % 900) / 900;
      if (phase > 0.18) continue;
      sprite(
        ctx,
        phase < 0.09 ? "spark" : "dot",
        pal,
        u.x - 16 + spot(cycle + i, u.x) * 32,
        top + 6 + spot(u.y, cycle * 3 + i) * 30,
        dim,
      );
    }
  }
}

/** How far below its hex centre a terrain obstacle's bottom row stands. */
export const OBSTACLE_FOOT = 20;

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  art: BattleArt,
  index: number,
): void {
  const entry = art.obstacles.get(index);
  if (!entry) {
    artMissing(`obstacle on hex ${index}`);
    return;
  }
  const c = hexToStage(hexFromIndex(index));
  const { img, art: ob } = entry;
  if (ob.kind === "prop") {
    // A terrain's own obstacle, cropped to its body: its bottom row stands
    // where a stack's feet would, a little lower so it fills the hex.
    ctx.drawImage(
      img,
      Math.round(c.x - img.width / 2),
      Math.round(c.y + OBSTACLE_FOOT - img.height),
    );
  } else if (ob.kind === "rock") {
    // An 80 px cell footprint with 24 px of rock above: seat the footprint
    // on the hex so the ragged foot sits in its lower half.
    ctx.drawImage(
      img,
      Math.round(c.x - img.width / 2),
      Math.round(c.y + 30 - img.height),
    );
  } else {
    ctx.drawImage(
      img,
      Math.round(c.x - img.width / 2),
      Math.round(c.y + 24 - img.height),
    );
  }
}

/** A spell's wall on its hex (Iron Wall): it rises out of the ground. */
function drawWallMark(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  mark: GroundMark,
): void {
  const img = groundPiece(mark.kind);
  if (!img) return;
  const key = hexIndex(mark.hex);
  const t0 = scene.groundGrow.get(key);
  const k = t0 === undefined ? 1 : (scene.now - t0) / GROUND_GROW_MS;
  if (k >= 1 && t0 !== undefined) scene.groundGrow.delete(key);
  const h = Math.round(img.height * Math.min(1, Math.max(0, k)));
  if (h <= 0) return;
  const c = hexToStage(mark.hex);
  const x = Math.round(c.x - img.width / 2);
  const y = Math.round(c.y + OBSTACLE_FOOT - h);
  ctx.drawImage(img, 0, 0, img.width, h, x, y, img.width, h);
}

/**
 * A stack's count and condition badges: they carry news, so they lie over
 * every sprite, at the places tags.ts gives them.
 */
function drawChip(
  ctx: CanvasRenderingContext2D,
  u: UnitView,
  tags: UnitTags | undefined,
  active: boolean,
): void {
  // A stack falling to 0 shows no chip while it collapses.
  if (u.count <= 0 || !tags?.chip) return;
  const fx = Math.round(u.x);
  const fy = Math.round(u.y);
  const { w, h } = tags.chip;
  const x = fx + Math.round(tags.chip.x);
  const y = fy + Math.round(tags.chip.y);
  ctx.globalAlpha = u.alpha;
  ctx.fillStyle = SIDE_COLORS[u.side].chip;
  ctx.strokeStyle = active ? "#ffd65c" : "#0d0b08";
  ctx.lineWidth = active ? 2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();
  const shield = u.defending ? DEFEND_W : 0;
  ctx.font = NUMBER_FONT;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(u.count), x + (w + shield) / 2, y + h / 2 + 0.5);
  if (u.defending) {
    // Defend: a little shield before the number.
    ctx.fillStyle = "#8fc8ff";
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 3);
    ctx.lineTo(x + 12, y + 3);
    ctx.lineTo(x + 12, y + 8);
    ctx.lineTo(x + 8, y + 12);
    ctx.lineTo(x + 4, y + 8);
    ctx.closePath();
    ctx.fill();
  }
  // Conditions: a row of icon badges, the last "+N" when there are more.
  const row = tags.badges;
  if (row !== null)
    for (const r of badgeRects(
      { x: fx + row.x, y: fy + row.y },
      u.pips,
      row.w <= BADGE_SIZE ? 1 : undefined,
    )) {
      if (r.pip === null) drawMorePlate(ctx, r.x, r.y, r.w, r.more);
      else {
        drawConditionPlate(ctx, r.x, r.y, r.pip.kind, r.pip.bane ? BANE : BOON);
        if (r.more > 0) drawMoreCorner(ctx, r.x, r.y);
        else if (r.pip.size !== undefined)
          drawBadgeSize(ctx, r.x, r.y, r.pip.size);
      }
    }
  ctx.globalAlpha = 1;
}

/** Badge borders: the keyword tones of boons and banes (keywords.css). */
const BOON = "#a6dc7e";
const BANE = "#f29a7e";
const PLATE = "#17110a";
const INK = "#0d0b08";

/** A condition's 16 px icon on a dark plate with a 1 px coloured border. */
function drawConditionPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: string,
  border: string,
): void {
  const s = BADGE_SIZE;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
  ctx.fillStyle = border;
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = PLATE;
  ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
  const icon = conditionIcon(kind);
  if (icon) ctx.drawImage(icon, x + 1, y + 1, 16, 16);
}

/** "There are more": a small plus in the corner of a lone badge. */
function drawMoreCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  const bx = x + BADGE_SIZE - 7;
  const by = y + BADGE_SIZE - 7;
  ctx.fillStyle = INK;
  ctx.fillRect(bx - 1, by - 1, 9, 9);
  ctx.fillStyle = "#5c3a1a";
  ctx.fillRect(bx, by, 7, 7);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx + 1, by + 3, 5, 1);
  ctx.fillRect(bx + 3, by + 1, 1, 5);
}

/**
 * A gauge's size in the badge's lower right corner (Steam 1 to 3): white
 * on a dark tab, so it reads over the icon.
 */
function drawBadgeSize(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  const s = BADGE_SIZE;
  const w = 8;
  const h = 10;
  const bx = x + s - w + 1;
  const by = y + s - h + 1;
  ctx.fillStyle = INK;
  ctx.fillRect(bx - 1, by - 1, w + 1, h + 1);
  ctx.fillStyle = "#5c3a1a";
  ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.font = SIZE_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(size), bx + w / 2, by + h / 2 + 0.5);
}

/** The "+N" plate that ends a row with more conditions than fit. */
function drawMorePlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  more: number,
): void {
  const s = BADGE_SIZE;
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 1, w + 2, s + 2);
  ctx.fillStyle = "#d8c89a";
  ctx.fillRect(x, y, w, s);
  ctx.fillStyle = PLATE;
  ctx.fillRect(x + 1, y + 1, w - 2, s - 2);
  ctx.fillStyle = "#f0e6c8";
  ctx.font = MORE_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`+${more}`, x + w / 2, y + s / 2 + 0.5);
}

/** Shell rings: red on the target hex, dashed on the splash round it. */
const SHELL_RED = "#ff4a3a";

/**
 * Mortar shells in the air (FACTION_DWARVES 5, Lob), under the units: the
 * splash hexes in a dashed red outline and the target hex washed red with
 * a solid ring, so a stack still to act sees where not to stand.
 */
function drawShellRings(ctx: CanvasRenderingContext2D, scene: Scene): void {
  for (const sh of scene.shells) {
    for (const h of sh.splash) {
      hexPath(ctx, h, 3);
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = SHELL_RED;
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = SHELL_RED;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    hexPath(ctx, sh.hex, 2);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = SHELL_RED;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#1a0806";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = SHELL_RED;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/**
 * The shell marker (32 px, 1x) on each target hex, over the units: it is
 * the one thing on that hex that must read, and a stack standing there is
 * the one it will hit. It sits low in the hex's left half, at the stack's
 * feet, under the counts.
 */
function drawShellMarkers(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const icon = shellMarkerIcon();
  if (icon === null) return;
  for (const sh of scene.shells) {
    const c = hexToStage(sh.hex);
    ctx.drawImage(icon, Math.round(c.x + 4 - icon.width), Math.round(c.y - 10));
  }
}

/** Tinted hexes for non-blocking ground (hazards, surfaces, remains). */
function drawGround(ctx: CanvasRenderingContext2D, scene: Scene): void {
  for (const g of scene.ground) {
    if (standsUp(g.kind)) continue;
    hexPath(ctx, g.hex, 3);
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = g.color;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // The ground's own icon at 1x, centred low in the hex (a 32 px icon
    // fits a hex; 2x would not).
    const c = hexToStage(g.hex);
    ctx.globalAlpha = 1;
    const icon = groundIcon(g.kind);
    if (icon) {
      // A feature just added grows up out of the ground in four steps.
      const key = hexIndex(g.hex);
      const t0 = scene.groundGrow.get(key);
      const k = t0 === undefined ? 1 : (scene.now - t0) / GROUND_GROW_MS;
      if (k >= 1 && t0 !== undefined) scene.groundGrow.delete(key);
      const h = Math.round(
        icon.height * Math.min(1, Math.ceil(Math.max(0, k) * 4) / 4),
      );
      if (h > 0)
        ctx.drawImage(
          icon,
          0,
          0,
          icon.width,
          h,
          Math.round(c.x - icon.width / 2),
          Math.round(c.y + 26 - h),
          icon.width,
          h,
        );
    }
  }
}

/**
 * Links as dashed lines in the school's colour, near end to far end: only
 * those touching the active or the hovered stack (UI2-04); the others are
 * told by their badges.
 */
function drawLinks(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  activeId: StackId | null,
  hoverId: StackId | null,
): void {
  for (const l of visibleLinks(scene.links, activeId, hoverId)) {
    const a = scene.units.get(l.near);
    const b = scene.units.get(l.far);
    if (!a || !b || !a.visible || !b.visible) continue;
    const ay = a.y - 24;
    const by = b.y - 24;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0d0b08";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    // The dashes creep from the bearer to the far end.
    ctx.lineDashOffset = scene.reduced ? 0 : -(Math.floor(scene.now / 60) % 16);
    ctx.beginPath();
    ctx.moveTo(a.x, ay);
    ctx.lineTo(b.x, by);
    ctx.stroke();
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    if (!scene.reduced) {
      // A gentle pulse travelling along the link every 1.6 s.
      const k = (scene.now % 1600) / 1600;
      if (k < 0.7) {
        const q = k / 0.7;
        const px = Math.round(a.x + (b.x - a.x) * q);
        const py = Math.round(ay + (by - ay) * q);
        ctx.fillStyle = "#0d0b08";
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = l.color;
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }
    // A ring at the near end (the bearer).
    ctx.beginPath();
    ctx.arc(a.x, ay, 5, 0, Math.PI * 2);
    ctx.fillStyle = l.color;
    ctx.fill();
    ctx.strokeStyle = "#0d0b08";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

/** The plan marks' colours, by the letters of {@link INTENT_PIXELS}. */
const INTENT_COLOURS: Readonly<Record<string, string>> = {
  w: "#fff4e0",
  g: "#ffb44a",
  r: "#ff7a5c",
  v: "#e2b0ff",
};

/** The plan marks, 11 x 11 pixels: a sword, an arrow, a spark. */
const INTENT_PIXELS: Readonly<Record<IntentMark, readonly string[]>> = {
  attack: [
    "........www",
    ".......wwww",
    "......wwww.",
    ".....wwww..",
    "....wwww...",
    "g..wwww....",
    "ggwwww.....",
    ".ggww......",
    "..ggg......",
    ".gg.gg.....",
    "gg...g.....",
  ],
  shoot: [
    ".....wwwwww",
    "......wwwww",
    ".......wwww",
    "......ggwww",
    ".....gg..ww",
    "....gg....w",
    "r..gg......",
    "rrgg.......",
    "rrrr.......",
    "rrrrr......",
    ".rrrr......",
  ],
  act: [
    ".....v.....",
    ".....v.....",
    "....vvv....",
    "....vwv....",
    "..vvvwvvv..",
    "vvvwwwwwvvv",
    "..vvvwvvv..",
    "....vwv....",
    "....vvv....",
    ".....v.....",
    ".....v.....",
  ],
};

/**
 * What the enemies are about to do: a small mark in each one's own hex; the
 * words are for the stack pointed at (the screen's card), and so is the
 * line from a stack to the one it means to hit (bead bzc.321.6).
 */
function drawIntents(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  tags: ReadonlyMap<StackId, UnitTags>,
  hoverId: StackId | null,
): void {
  for (const it of scene.intents) {
    const u = scene.units.get(it.stackId);
    if (!u || !u.visible) continue;
    const t = it.target ? scene.units.get(it.target) : undefined;
    if (
      hoverId !== null &&
      (hoverId === u.id || hoverId === t?.id) &&
      t?.visible
    ) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 120, 90, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(u.x, u.y - 16);
      ctx.lineTo(t.x, t.y - 16);
      ctx.stroke();
      ctx.restore();
    }
    const box = tags.get(it.stackId)?.intent;
    if (it.mark === null || !box) continue;
    const x = Math.round(u.x) + Math.round(box.x);
    const y = Math.round(u.y) + Math.round(box.y);
    ctx.fillStyle = INK;
    ctx.fillRect(x, y + 1, box.w, box.h - 2);
    ctx.fillRect(x + 1, y, box.w - 2, box.h);
    ctx.fillStyle = "#6e1f16";
    ctx.fillRect(x + 1, y + 1, box.w - 2, box.h - 2);
    INTENT_PIXELS[it.mark].forEach((line, j) => {
      [...line].forEach((c, i) => {
        const colour = INTENT_COLOURS[c];
        if (colour === undefined) return;
        ctx.fillStyle = colour;
        ctx.fillRect(x + 2 + i, y + 2 + j, 1, 1);
      });
    });
  }
}

/** Condition icons popping on a stack, or fading off it. */
function drawBadges(ctx: CanvasRenderingContext2D, scene: Scene): void {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const b of scene.badges) {
    const u = scene.units.get(b.stackId);
    if (!u || !u.visible) continue;
    drawBadge(ctx, b, u, scene.now);
  }
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  b: Badge,
  u: UnitView,
  now: number,
): void {
  const k = (now - b.t0) / b.life;
  if (k < 0 || k > 1) return;
  let y = u.y - 64 - u.lift;
  if (b.mode === "land") {
    // Drops in with a bounce, holds, then fades in quarter steps.
    if (k < 0.25) {
      const q = k / 0.25;
      y -= Math.round((1 - q) * 16 - Math.sin(q * Math.PI) * 4);
    }
    ctx.globalAlpha = k < 0.75 ? 1 : Math.ceil(((1 - k) / 0.25) * 4) / 4;
  } else {
    // Greys, rises and blinks away.
    y -= Math.round(k * 12);
    ctx.globalAlpha =
      Math.floor(k * 16) % 2 === 0 ? Math.ceil((1 - k) * 4) / 4 : 0.25;
  }
  // The condition's icon on its badge plate, centred above the head.
  const x = Math.round(u.x - BADGE_SIZE / 2);
  const top = Math.round(y - BADGE_SIZE / 2);
  const expire = b.mode === "expire";
  drawConditionPlate(
    ctx,
    x,
    top,
    b.kind,
    expire ? "#8a8478" : b.bane ? BANE : BOON,
  );
  if (expire) {
    // Struck through.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 2, top + BADGE_SIZE - 2);
    ctx.lineTo(x + BADGE_SIZE - 2, top + 2);
    ctx.stroke();
    ctx.strokeStyle = "#c8c0b0";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The Command or item banner: a plaque that slides in from its side. */
function drawBanners(ctx: CanvasRenderingContext2D, scene: Scene): void {
  for (const b of scene.banners) drawBanner(ctx, b, scene.now);
}

function drawBanner(
  ctx: CanvasRenderingContext2D,
  b: Banner,
  now: number,
): void {
  const k = (now - b.t0) / b.life;
  if (k < 0 || k > 1) return;
  ctx.font = "bold 16px Georgia, serif";
  const tw = Math.ceil(ctx.measureText(b.text).width);
  const w = Math.max(160, tw + 56);
  const h = 34;
  const q = Math.min(1, k / 0.18);
  const slide = 1 - (1 - (1 - q) * (1 - q));
  const dir = b.side === "attacker" ? -1 : 1;
  const x = Math.round(STAGE_W / 2 - w / 2 + dir * slide * (STAGE_W / 2));
  // Just above row 0, inside the head room every window keeps in view.
  const y = FIELD_Y - 42;
  ctx.globalAlpha = k > 0.8 ? Math.ceil(((1 - k) / 0.2) * 4) / 4 : 1;
  // Pennant tails, then the plaque: dark edge, coloured rule, wood.
  ctx.fillStyle = "#0d0b08";
  ctx.fillRect(x - 14, y + 6, 18, h - 12);
  ctx.fillRect(x + w - 4, y + 6, 18, h - 12);
  ctx.fillStyle = "#7a2410";
  ctx.fillRect(x - 12, y + 8, 14, h - 16);
  ctx.fillRect(x + w - 2, y + 8, 14, h - 16);
  ctx.fillStyle = "#0d0b08";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = b.color;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = "#3a2414";
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = b.color;
  ctx.fillText(b.text, x + w / 2, y + h / 2 + 1);
  ctx.font = "bold 8px Verdana, Geneva, sans-serif";
  const sub = b.sub.toUpperCase();
  const sw = Math.ceil(ctx.measureText(sub).width) + 10;
  ctx.fillStyle = "#0d0b08";
  ctx.fillRect(Math.round(x + w / 2 - sw / 2), y + h - 4, sw, 10);
  ctx.fillStyle = b.color;
  ctx.fillText(sub, x + w / 2, y + h + 1);
  // Sparks fly off the corners as it lands.
  if (k > 0.15 && k < 0.45) {
    const d = 4 + ((k - 0.15) / 0.3) * 10;
    for (const [sx, sy] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ] as const) {
      pixLine(ctx, sx - d, sy, sx - d + 3, sy, 2, "#fff0a0");
      pixLine(ctx, sx + d - 3, sy, sx + d, sy, 2, "#fff0a0");
      pixLine(ctx, sx, sy - d, sx, sy - d + 3, 2, "#fff0a0");
      pixLine(ctx, sx, sy + d - 3, sx, sy + d, 2, "#fff0a0");
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * A label's centre moved, if need be, so a label `w` px wide stays over
 * the field's columns, where the heroes beside the field never stand; a
 * label whose top `top` reaches up into the banners' rows also keeps clear
 * of the two banner cloths flying over the field's top corners.
 */
export function overField(
  x: number,
  w: number,
  top = Infinity,
  spot: HeroSpot = heroSpot(),
): number {
  const high = top <= spot.clothBottom + 1;
  const left = high ? bannerBox("attacker", spot).x1 + 2 : FIELD_X;
  const right = high ? bannerBox("defender", spot).x0 - 2 : FIELD_X + FIELD_W;
  const lo = left + w / 2;
  const hi = right - w / 2;
  return lo > hi ? (left + right) / 2 : Math.min(hi, Math.max(lo, x));
}

function drawEffects(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  spot: HeroSpot,
): void {
  drawFx(ctx, scene.fx, scene.now);
  drawBadges(ctx, scene);
  for (const p of scene.poofs) {
    const t = (scene.now - p.t0) / p.life;
    if (t < 0 || t > 1) continue;
    ctx.globalAlpha = 1 - t;
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * 2 * k) / 6 + 0.4;
      const r = 6 + t * 22;
      ctx.fillStyle = k % 2 === 0 ? "#f2eee4" : "#c9c2b2";
      ctx.strokeStyle = "#2a2620";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(
        p.x + Math.cos(a) * r,
        p.y - 18 + Math.sin(a) * r * 0.7,
        7 - t * 4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  for (const pr of scene.projectiles) {
    const x = pr.from.x + (pr.to.x - pr.from.x) * pr.t;
    const lift = Math.sin(Math.PI * pr.t) * 26;
    const y = pr.from.y + (pr.to.y - pr.from.y) * pr.t - lift;
    for (let k = 2; k >= 0; k--) {
      const back = k * 0.035;
      const tx = pr.from.x + (pr.to.x - pr.from.x) * Math.max(0, pr.t - back);
      const ty =
        pr.from.y +
        (pr.to.y - pr.from.y) * Math.max(0, pr.t - back) -
        Math.sin(Math.PI * Math.max(0, pr.t - back)) * 26;
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = "#0d0b08";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(k === 0 ? x : tx, k === 0 ? y : ty, 5 - k * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const t of scene.texts) {
    const k = (scene.now - t.t0) / t.life;
    if (k < 0 || k > 1) continue;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.font = t.big
      ? "bold 18px Verdana, Geneva, sans-serif"
      : "bold 13px Verdana, Geneva, sans-serif";
    const y = t.still ? t.y : t.y - k * 22;
    // Kept over the field, clear of the heroes beside it (bead bzc.224).
    const x = overField(
      t.x,
      ctx.measureText(t.text).width + 4,
      y - (t.big ? 13 : 10),
      spot,
    );
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0d0b08";
    ctx.lineJoin = "round";
    ctx.strokeText(t.text, x, y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, x, y);
  }
  ctx.globalAlpha = 1;
}

export interface RenderInput {
  readonly scene: Scene;
  readonly art: BattleArt;
  readonly background: HTMLCanvasElement;
  readonly obstacles: readonly Hex[];
  readonly activeId: string | null;
  /** The stack under the pointer (its body or badges): its links show. */
  readonly hoverId?: string | null;
  /**
   * The stage row at the top of the view: a view too short for the heroes'
   * band steps them down beside the field (heroSpot). Absent: the band.
   */
  readonly viewTop?: number;
}

/** Draws the whole stage; the caller sets the zoom transform. */
export function renderBattle(
  ctx: CanvasRenderingContext2D,
  input: RenderInput,
): void {
  const { scene, art } = input;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(input.background, 0, 0);
  const naval = art.naval;
  if (naval) {
    if (!scene.reduced) drawSeaGlints(ctx, naval, scene.now);
    drawDeckGuns(ctx, naval);
  }
  // A siege (bead bzc.256): the moat and the rubble of fallen pieces lie
  // on the ground, under the marks and every stack.
  const siege = scene.siege;
  const siegeArt = siege ? (art.town ?? fallbackSiegeImages()) : null;
  if (siege && art.town === undefined) artMissing("siege walls");
  if (siege && siegeArt) {
    drawMoat(ctx, siege, scene.now, scene.reduced);
    drawSiegeRubble(ctx, siege, siegeArt, siege.seed, scene.now);
  }
  drawGround(ctx, scene);
  drawShellRings(ctx, scene);
  drawMarks(ctx, scene);
  drawArea(ctx, scene);
  drawLabels(ctx, scene);

  const drawables: Drawable[] = [];
  for (const o of input.obstacles) {
    drawables.push({
      kind: "obstacle",
      y: hexToStage(o).y + HEX_SIZE / 2,
      index: hexIndex(o),
    });
  }
  for (const mark of scene.ground)
    if (standsUp(mark.kind))
      drawables.push({
        kind: "wall",
        y: hexToStage(mark.hex).y + HEX_SIZE / 2,
        mark,
      });
  for (const [index, piece] of naval?.pieces ?? []) {
    drawables.push({
      kind: "piece",
      y: hexToStage(hexFromIndex(index)).y + HEX_SIZE / 2,
      index,
      piece,
    });
  }
  for (const u of scene.units.values()) {
    if (u.visible) drawables.push({ kind: "unit", y: u.y, unit: u });
  }
  const wall =
    siege && siegeArt
      ? siegeDrawables(
          siege,
          siegeArt,
          siege.seed,
          scene.now,
          scene.reduced,
          SIDE_COLORS.defender,
        )
      : [];
  for (const piece of wall)
    drawables.push({ kind: "siege", y: piece.y, piece });
  if (siege) drawables.push({ kind: "catapult", y: CATAPULT_Y });
  const spot = heroSpot(input.viewTop);
  for (const side of ["attacker", "defender"] as const) {
    if (art.heroes[side]) drawables.push({ kind: "hero", y: spot.feetY, side });
  }
  drawables.sort((a, b) => a.y - b.y);
  drawTargetRings(ctx, scene);
  const focus = scene.overlay.focus;
  for (const d of drawables) {
    if (d.kind === "unit") {
      // Targeting: stacks that cannot be chosen are darkened.
      const dim = focus?.dim === true && !focus.stacks.has(d.unit.id);
      const struck =
        scene.overlay.marks.get(hexIndex(d.unit.home)) === "target";
      drawUnit(ctx, art, d.unit, scene.now, scene.reduced, dim, struck);
    } else if (d.kind === "hero") {
      const hero = art.heroes[d.side];
      if (hero) drawHero(ctx, d.side, hero, scene.now, scene.reduced, spot);
    } else if (d.kind === "piece") drawPiece(ctx, d.piece, d.index);
    else if (d.kind === "siege") d.piece.draw(ctx);
    else if (d.kind === "wall") drawWallMark(ctx, scene, d.mark);
    else if (d.kind === "catapult") {
      if (siege) drawCatapult(ctx, siege.arm, catapultLoaded(siege));
    } else drawObstacle(ctx, art, d.index);
  }
  if (siege) {
    drawWallGhosts(ctx, art, scene, wall);
    // The marks on the wall line again, over its pieces (the gate is a
    // hex defenders walk on), then the catapult's target and aim mode.
    const col = new Set(
      siege.pieces.flatMap((p) => p.hexes.map((h) => hexIndex(h))),
    );
    drawMarks(ctx, scene, (i) => col.has(i));
    drawSiegeMarks(ctx, siege, scene.now, scene.reduced);
  }
  drawLinks(ctx, scene, input.activeId, input.hoverId ?? null);
  drawShellMarkers(ctx, scene);
  const tags = sceneTags(scene);
  for (const u of scene.units.values()) {
    if (u.visible) drawChip(ctx, u, tags.get(u.id), u.id === input.activeId);
  }
  drawIntents(ctx, scene, tags, input.hoverId ?? null);
  for (const u of scene.units.values()) {
    const box = u.visible ? tags.get(u.id)?.swap : null;
    if (box) drawSwapBadge(ctx, u, box);
  }
  drawStrikeArrow(ctx, scene);
  if (siege?.boulder) drawBoulder(ctx, siege.boulder);
  drawEffects(ctx, scene, spot);
  drawBanners(ctx, scene);
}
