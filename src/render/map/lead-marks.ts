/**
 * The marks a tale of buried things leaves on the map (bead bzc.325.2,
 * core/game/leads.ts), in the red ink of the crosses: a dashed line round
 * the land it speaks of with a small question mark in the middle, and the
 * holes the player dug there in vain. A tale of one cell is a ring round it.
 */
import { CELL_PX } from "../../assets/manifest";

const CELL = CELL_PX;

export interface LeadMark {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly holes?: ReadonlyArray<readonly [number, number]>;
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Dark edge, red ink, as the crosses have them, but thin. */
const INK = [
  [5, "#2a120c"],
  [2.5, "#e0402c"],
] as const;

/** The line lies this far inside the area, so two areas side by side part. */
const INSET = 7;

function ring(ctx: Context, m: LeadMark): void {
  const x = m.x * CELL + INSET;
  const y = m.y * CELL + INSET;
  const w = m.w * CELL - 2 * INSET;
  const h = m.h * CELL - 2 * INSET;
  const single = m.w === 1 && m.h === 1;
  ctx.beginPath();
  if (single)
    ctx.ellipse(x + w / 2, y + h / 2, w / 2 + 6, h / 2 + 2, 0, 0, Math.PI * 2);
  else ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.3);
  ctx.setLineDash(single ? [11, 10] : [15, 17]);
  for (const [width, colour] of INK) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (single) return;
  ctx.font = "bold 40px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK[0][1];
  ctx.strokeText("?", cx, cy);
  ctx.fillStyle = INK[1][1];
  ctx.fillText("?", cx, cy);
}

/** A hole and the earth thrown out of it. */
function hole(ctx: Context, x: number, y: number): void {
  const cx = (x + 0.5) * CELL;
  const cy = (y + 0.5) * CELL + 6;
  for (const [dx, dy, rx, ry, colour] of [
    [0, 1, 17, 10, "#2a1a0e"],
    [0, -1, 15, 8, "#7d5a34"],
    [1, 1, 11, 5, "#23140a"],
    [-13, 5, 7, 5, "#2a1a0e"],
    [-13, 4, 5, 3, "#9a7142"],
  ] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(cx + dx, cy + dy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws the marks in world pixels (80 to a cell). */
export function drawLeads(ctx: Context, leads: readonly LeadMark[]): void {
  if (leads.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const m of leads) for (const [x, y] of m.holes ?? []) hole(ctx, x, y);
  for (const m of leads) ring(ctx, m);
  ctx.restore();
}
