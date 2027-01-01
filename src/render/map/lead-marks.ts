/**
 * The marks a tale of buried things leaves on the map (beads bzc.325.2 and
 * bzc.325.3, core/game/leads.ts), in the red ink of the crosses: a dashed
 * line round the places where the thing can still be, with a small question
 * mark in each patch of them. Every hole dug in vain takes places away: they
 * redden and fade, the nearest to the hole first. A tale of one cell is a
 * ring round it.
 *
 * The holes stay in the ground, with flames in the ones near the thing and
 * frost in the ones far from it: three for the nearest or farthest, one for
 * the middling.
 */
import { CELL_PX } from "../../assets/manifest";

const CELL = CELL_PX;

type Cell = readonly [number, number];

export interface LeadMark {
  /** The same tale from one update to the next. */
  readonly id: string;
  /** The places the thing can still be. */
  readonly cells: readonly Cell[];
  /** The thing lies there for all to see: no question mark. */
  readonly sure?: boolean;
}

/** A hole: x, y and its band (nearness in core/game/leads.ts), if known. */
export type HoleMark = readonly [number, number, number?];

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Dark edge, red ink, as the crosses have them, but thin. */
const INK = [
  [5, "#2a120c"],
  [2.5, "#e0402c"],
] as const;

/** The line lies this far inside its cells, so two side by side part. */
const INSET = 7;
/** How round the line's corners are. */
const ROUND = 22;

const keyOf = (x: number, y: number): string => `${x},${y}`;

/** The cells in patches that share a side. */
export function patches(cells: readonly Cell[]): Cell[][] {
  const left = new Map(cells.map((c) => [keyOf(c[0], c[1]), c]));
  const out: Cell[][] = [];
  for (const first of cells) {
    if (!left.delete(keyOf(first[0], first[1]))) continue;
    const patch = [first];
    for (let i = 0; i < patch.length; i++) {
      const [x, y] = patch[i] as Cell;
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ] as const) {
        const next = left.get(keyOf(nx, ny));
        if (next === undefined) continue;
        left.delete(keyOf(nx, ny));
        patch.push(next);
      }
    }
    out.push(patch);
  }
  return out;
}

/**
 * The corners of the lines round a patch, in cells, each with the way in
 * from it: the line outside runs clockwise, the ones round gaps the other
 * way. Cells that only touch at a corner stay apart.
 */
export function outlines(
  patch: readonly Cell[],
): Array<Array<{ x: number; y: number; inX: number; inY: number }>> {
  const has = new Set(patch.map(([x, y]) => keyOf(x, y)));
  const inside = (x: number, y: number): boolean => has.has(keyOf(x, y));
  // Sides, walked with the patch on the right: start, direction.
  const sides = new Map<string, { x: number; y: number; d: number }>();
  const STEP = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const;
  const step = (d: number): Cell => STEP[(d + 4) % 4] as Cell;
  const add = (x: number, y: number, d: number): void => {
    sides.set(`${x},${y},${d}`, { x, y, d });
  };
  for (const [x, y] of patch) {
    if (!inside(x, y - 1)) add(x, y, 0);
    if (!inside(x + 1, y)) add(x + 1, y, 1);
    if (!inside(x, y + 1)) add(x + 1, y + 1, 2);
    if (!inside(x - 1, y)) add(x, y + 1, 3);
  }
  const out = [];
  for (const first of sides.values()) {
    if (!sides.has(`${first.x},${first.y},${first.d}`)) continue;
    const loop: Array<{ x: number; y: number; inX: number; inY: number }> = [];
    let at = first;
    do {
      sides.delete(`${at.x},${at.y},${at.d}`);
      const [dx, dy] = step(at.d);
      const x = at.x + dx;
      const y = at.y + dy;
      // Right first, so two cells that touch at a corner are not joined.
      const d = [at.d + 1, at.d, at.d + 3]
        .map((n) => n % 4)
        .find(
          (n) =>
            sides.has(`${x},${y},${n}`) ||
            (x === first.x && y === first.y && n === first.d),
        );
      if (d === undefined) break;
      if (d !== at.d) {
        const [ax, ay] = step(at.d + 1);
        const [bx, by] = step(d + 1);
        loop.push({ x, y, inX: ax + bx, inY: ay + by });
      }
      at = { x, y, d };
    } while (at.x !== first.x || at.y !== first.y || at.d !== first.d);
    out.push(loop);
  }
  return out;
}

function trace(ctx: Context, patch: readonly Cell[]): void {
  ctx.beginPath();
  const only = patch.length === 1 ? patch[0] : undefined;
  if (only !== undefined) {
    const half = CELL / 2 - INSET;
    const [x, y] = [(only[0] + 0.5) * CELL, (only[1] + 0.5) * CELL];
    ctx.ellipse(x, y, half + 4, half, 0, 0, Math.PI * 2);
    return;
  }
  for (const loop of outlines(patch)) {
    const at = loop.map((c) => [
      c.x * CELL + c.inX * INSET,
      c.y * CELL + c.inY * INSET,
    ]) as Array<[number, number]>;
    const last = at[at.length - 1];
    const first = at[0];
    if (last === undefined || first === undefined) continue;
    ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
    at.forEach((c, i) => {
      const next = at[(i + 1) % at.length] ?? first;
      ctx.arcTo(c[0], c[1], (c[0] + next[0]) / 2, (c[1] + next[1]) / 2, ROUND);
    });
    ctx.closePath();
  }
}

/** A question mark on the patch's most central cell. */
function ask(ctx: Context, patch: readonly Cell[]): void {
  const mx = patch.reduce((n, c) => n + c[0], 0) / patch.length;
  const my = patch.reduce((n, c) => n + c[1], 0) / patch.length;
  const off = (c: Cell): number => (c[0] - mx) ** 2 + (c[1] - my) ** 2;
  const at = patch.reduce((a, b) => (off(b) < off(a) ? b : a));
  const cx = (at[0] + 0.5) * CELL;
  const cy = (at[1] + 0.5) * CELL;
  ctx.font = `bold ${patch.length > 3 ? 40 : 32}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK[0][1];
  ctx.strokeText("?", cx, cy);
  ctx.fillStyle = INK[1][1];
  ctx.fillText("?", cx, cy);
}

/** Draws the lines and question marks in world pixels (80 to a cell). */
export function drawLeads(ctx: Context, leads: readonly LeadMark[]): void {
  if (leads.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const m of leads)
    for (const patch of patches(m.cells)) {
      trace(ctx, patch);
      ctx.setLineDash(patch.length === 1 ? [11, 10] : [15, 17]);
      for (const [width, colour] of INK) {
        ctx.lineWidth = width;
        ctx.strokeStyle = colour;
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (m.sure !== true) ask(ctx, patch);
    }
  ctx.restore();
}

/** Places a dig has just ruled out, and the hole they fade away from. */
export interface LeadFade {
  readonly cells: readonly Cell[];
  readonly from: Cell;
  readonly start: number;
}

/** How long a place takes to fade, and how much later the next one starts. */
const FADE_MS = 500;
const RIPPLE_MS = 160;
/** All of a fade: no cell of a 5x5 area is more than six cells off. */
export const LEAD_FADE_MS = FADE_MS + RIPPLE_MS * 6;

/** The places `next` has lost against `last`; null when none has gone. */
export function ruledOut(
  last: readonly LeadMark[],
  next: readonly LeadMark[],
  holes: readonly HoleMark[],
  now: number,
): LeadFade | null {
  const left = new Map(next.map((m) => [m.id, m.cells]));
  const gone = last.flatMap((m) => {
    const still = new Set((left.get(m.id) ?? []).map((c) => keyOf(c[0], c[1])));
    return m.cells.filter((c) => !still.has(keyOf(c[0], c[1])));
  });
  const hole = holes[holes.length - 1];
  if (gone.length === 0 || hole === undefined) return null;
  return { cells: gone, from: [hole[0], hole[1]], start: now };
}

/** Draws the places of a fade as they are at `now`. */
export function drawLeadFade(ctx: Context, fade: LeadFade, now: number): void {
  ctx.save();
  ctx.fillStyle = INK[1][1];
  for (const [x, y] of fade.cells) {
    const wait = Math.hypot(x - fade.from[0], y - fade.from[1]) * RIPPLE_MS;
    const k = Math.min(1, Math.max(0, (now - fade.start - wait) / FADE_MS));
    if (k === 1) continue;
    ctx.globalAlpha = 0.42 * (1 - k);
    const inset = 4 + k * 12;
    ctx.beginPath();
    ctx.roundRect(
      x * CELL + inset,
      y * CELL + inset,
      CELL - 2 * inset,
      CELL - 2 * inset,
      14,
    );
    ctx.fill();
  }
  ctx.restore();
}

/** The side of a painted square of a hole, in world pixels. */
const DOT = 2;

/** What stands in a hole: its rows from the top, one letter a square. */
const FLAME = [
  "...r....",
  "...rr...",
  "..rro.r.",
  ".rroorr.",
  ".rooyor.",
  "rooyyoor",
  "royywyor",
  ".oywwyo.",
  "..oyyo..",
];
const FROST = [
  "...w....",
  ".b.w.b..",
  "..bwb...",
  "wwwcwww.",
  "..bwb...",
  ".b.w.b..",
  "...w....",
];
const PAINT: Readonly<Record<string, string>> = {
  r: "#c8321c",
  o: "#f0781e",
  y: "#ffc83c",
  w: "#fffbe6",
  b: "#7cc4f0",
  c: "#cfeeff",
};

function stamp(
  ctx: Context,
  rows: readonly string[],
  cx: number,
  foot: number,
): void {
  const x0 = Math.round(cx) - 4 * DOT;
  const y0 = Math.round(foot) - rows.length * DOT;
  rows.forEach((row, j) => {
    [...row].forEach((dot, i) => {
      const colour = PAINT[dot];
      if (colour === undefined) return;
      ctx.fillStyle = colour;
      ctx.fillRect(x0 + i * DOT, y0 + j * DOT, DOT, DOT);
    });
  });
}

/** An ellipse of painted squares. */
function blot(
  ctx: Context,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  colour: string,
): void {
  ctx.fillStyle = colour;
  for (let y = -ry; y < ry; y += DOT) {
    const k = (y + DOT / 2) / ry;
    const half = Math.round((rx * Math.sqrt(1 - k * k)) / DOT) * DOT;
    ctx.fillRect(cx - half, cy + y, half * 2, DOT);
  }
}

/** Flames for the bands 0 to 2, frost for 3 to 5: how many of which. */
export function holeSigns(near: number): { hot: boolean; count: number } {
  return near < 3
    ? { hot: true, count: 3 - near }
    : { hot: false, count: near - 2 };
}

/** A hole, the earth thrown out of it, and what its ground is like. */
function hole(ctx: Context, [x, y, near]: HoleMark): void {
  const cx = (x + 0.5) * CELL;
  const cy = (y + 0.5) * CELL + 10;
  blot(ctx, cx, cy, 26, 14, "#2a1a0e");
  blot(ctx, cx, cy - 2, 24, 12, "#8a643a");
  blot(ctx, cx, cy, 19, 8, "#23140a");
  blot(ctx, cx - 22, cy + 8, 10, 6, "#2a1a0e");
  blot(ctx, cx - 22, cy + 6, 8, 4, "#a57a48");
  if (near === undefined) return;
  const { hot, count } = holeSigns(near);
  for (let i = 0; i < count; i++)
    stamp(
      ctx,
      hot ? FLAME : FROST,
      cx + (i - (count - 1) / 2) * 18,
      cy + (hot ? 4 : 2) + (count === 3 && i === 1 ? -4 : 0),
    );
}

/** Draws the holes in world pixels: on the ground, under all that stands. */
export function drawHoles(ctx: Context, holes: readonly HoleMark[]): void {
  for (const h of holes) hole(ctx, h);
}
