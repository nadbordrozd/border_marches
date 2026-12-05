/**
 * Siege battles, part 2 (bead bzc.256, docs/design/SIEGE.md 10 and 13):
 * the walls, gate, moat, towers and catapult drawn on the battle field.
 *
 * - The wall line stands on its own hexes (column 11): one piece of the
 *   town's own battle art per hex (a wall section, the gate on row 5, a
 *   tower on each tower hex at fort level 3), back to front, so it runs
 *   down the field toward the viewer. Fort level 1 is the town's camp
 *   stage (a palisade), 2 and 3 its fort (stone). A town without art (a
 *   hand-built setup) gets plain procedural stonework.
 * - A section that took hits shows them: bites out of its top and cracks
 *   (one look per hit taken), and a fallen piece is a low heap of its own
 *   stones and its stump, flat enough for stacks to stand on.
 * - The moat is water in its hexes, inset so the grid still reads; the
 *   causeway before the gate is a dry stone bridge.
 * - A tower carries its archer in the defender's colour; the archer
 *   draws when the tower shoots.
 * - The attacker's catapult stands beside the attacker's edge, off the
 *   field; its arm swings and its stone flies in a high arc.
 *
 * Layout is pure (unit tested); the painters use a 2D canvas.
 */

import { hashInts } from "../../core/rng.ts";
import type {
  BattleState,
  Hex,
  SiegePieceId,
  SiegeState,
} from "../../core/battle/index.ts";
import { catapultTarget } from "../../core/battle/index.ts";
import { pixLine } from "../fx/field.ts";
import { FIELD_X, HEX_SIZE, hexCorners, hexToStage } from "./geometry.ts";
import type { Point } from "./geometry.ts";

/** How far below its hex centre a wall piece's bottom row stands. */
export const SIEGE_FOOT = 20;
/**
 * A piece's place in the back-to-front order: just before a stack on the
 * same row (whose feet are 15 px below the centre), so a stack in the
 * gate or beside the wall stands in front of it.
 */
export const SIEGE_SORT = 14;
/** How long a fallen piece takes to sink into its rubble (ms). */
export const CRUMBLE_MS = 420;
/** How long a hit piece shakes and flashes (ms). */
export const SHAKE_MS = 220;
/** How long a tower's archer holds its draw after a shot (ms). */
export const DRAW_MS = 360;

/** The catapult's foot: beside the attacker's edge, level with row 8. */
export const CATAPULT_X = Math.round(FIELD_X - 42);
export const CATAPULT_Y = Math.round(hexToStage({ col: 0, row: 8 }).y + 18);
/** The catapult's width: it never reaches the field's left edge. */
export const CATAPULT_HALF_W = 32;

/** One wall piece as the scene draws it (its HP moves with the beats). */
export interface SiegePieceView {
  readonly id: SiegePieceId;
  readonly kind: "wall" | "gate";
  readonly hexes: readonly Hex[];
  hp: number;
  readonly maxHp: number;
  /** A hit's shake and flash started then (scene clock), or null. */
  hitT0: number | null;
  /** It fell then and is sinking into rubble, or null. */
  downT0: number | null;
}

export interface SiegeTowerView {
  readonly id: string;
  readonly hex: Hex;
  readonly piece: SiegePieceId;
  readonly harm: number;
  /** Its archer shot then (the draw is held a moment), or null. */
  shotT0: number | null;
  /**
   * Where its arrows leave (the archer's bow), noted when the tower is
   * drawn (its art's height places the archer); null until then.
   */
  muzzle: Point | null;
}

/** The catapult aim mode's look: what may be picked and what is pointed. */
export interface SiegePick {
  readonly pieces: readonly SiegePieceId[];
  readonly hover: SiegePieceId | null;
}

/** What the battle canvas shows of a siege at one moment. */
export interface SiegeView {
  readonly fortLevel: number;
  /** The battle seed: which of the town's looks each hex shows. */
  readonly seed: number;
  readonly pieces: SiegePieceView[];
  readonly moat: readonly Hex[];
  readonly towers: SiegeTowerView[];
  /** The next throw's target and whether the attacker aimed it. */
  next: { readonly target: SiegePieceId; readonly aimed: boolean } | null;
  /** The catapult's arm: 0 cocked (stone in the cup), 1 thrown. */
  arm: number;
  /** The stone in flight: `t` 0..1 along a high arc. */
  boulder: { from: Point; to: Point; t: number } | null;
  /** The catapult aim mode, or null. */
  pick: SiegePick | null;
}

/** The scene's siege from a battle state (null on an open field). */
export function siegeView(
  state: Pick<BattleState, "stacks" | "seed"> & {
    readonly siege?: SiegeState | undefined;
  },
  prev: SiegeView | null = null,
): SiegeView | null {
  const s = state.siege;
  if (s === undefined) return null;
  const next = catapultTarget({ siege: s, stacks: state.stacks });
  return {
    fortLevel: s.fortLevel,
    seed: state.seed,
    pieces: s.pieces.map((p) => ({
      id: p.id,
      kind: p.kind,
      hexes: p.hexes,
      hp: p.hp,
      maxHp: p.maxHp,
      hitT0: null,
      downT0: null,
    })),
    moat: s.moat,
    towers: s.towers.map((t) => ({
      id: t.id,
      hex: t.hex,
      piece: t.piece,
      harm: t.harm,
      shotT0: null,
      muzzle: prev?.towers.find((x) => x.id === t.id)?.muzzle ?? null,
    })),
    next,
    arm: 0,
    boulder: null,
    pick: prev?.pick ?? null,
  };
}

export function viewPiece(
  v: SiegeView,
  id: SiegePieceId | string,
): SiegePieceView | null {
  return v.pieces.find((p) => p.id === id) ?? null;
}

/** Whether a tower still stands (its section has HP left). */
export function towerUp(v: SiegeView, t: SiegeTowerView): boolean {
  const p = viewPiece(v, t.piece);
  return p !== null && p.hp > 0;
}

/**
 * Hits a piece has taken, as a damage look: 0 whole, 1 damaged, 2 badly
 * damaged (a 3-HP piece on its last HP). A fallen piece is rubble.
 */
export function damageLevel(p: { hp: number; maxHp: number }): 0 | 1 | 2 {
  const taken = p.maxHp - p.hp;
  if (taken <= 0) return 0;
  return p.hp <= 1 && p.maxHp >= 3 ? 2 : 1;
}

/** How many looks of each kind the town has. */
export interface SiegeKinds {
  readonly towers: number;
  readonly walls: number;
  readonly gates: number;
}

/** What stands on one hex of the wall column. */
export interface SiegeHexLook {
  readonly hex: Hex;
  readonly piece: SiegePieceId;
  readonly kind: "wall" | "gate" | "tower";
  /** Which of the town's looks of that kind. */
  readonly index: number;
}

/**
 * The look of every hex of the wall line, top to bottom: the gate's hex a
 * gate, a tower's hex a tower, every other hex a wall section, its look
 * picked by the seed and never the same as the hex above when there is a
 * choice. A kind without looks falls back to a wall section.
 */
export function siegeHexLooks(
  seed: number,
  kinds: SiegeKinds,
  v: Pick<SiegeView, "pieces" | "towers">,
): SiegeHexLook[] {
  const out: SiegeHexLook[] = [];
  let prevWall = -1;
  for (const p of v.pieces)
    for (const hex of p.hexes) {
      const tower = v.towers.some(
        (t) => t.hex.col === hex.col && t.hex.row === hex.row,
      );
      let kind: SiegeHexLook["kind"] =
        p.kind === "gate" ? "gate" : tower ? "tower" : "wall";
      if (kind === "gate" && kinds.gates === 0) kind = "wall";
      if (kind === "tower" && kinds.towers === 0) kind = "wall";
      const count =
        kind === "tower"
          ? kinds.towers
          : kind === "gate"
            ? kinds.gates
            : kinds.walls;
      let index = count <= 0 ? 0 : (hashInts(seed, 81, hex.row) >>> 0) % count;
      if (kind === "wall") {
        if (index === prevWall && count > 1) index = (index + 1) % count;
        prevWall = index;
      }
      out.push({ hex, piece: p.id, kind, index });
    }
  return out;
}

/** The hex the catapult's stone strikes on a piece: its middle hex. */
export function pieceMiddle(p: { readonly hexes: readonly Hex[] }): Hex {
  return p.hexes[Math.floor((p.hexes.length - 1) / 2)] as Hex;
}

/** Where a hit lands: the face of the piece's middle hex. */
export function hitPoint(p: { readonly hexes: readonly Hex[] }): Point {
  const c = hexToStage(pieceMiddle(p));
  return { x: c.x - 6, y: c.y - 14 };
}

/**
 * Where a miss lands: short of the wall, on the hex before the piece's
 * middle (in the moat when there is one), a little off by the round.
 */
export function missPoint(
  p: { readonly hexes: readonly Hex[] },
  round: number,
): Point {
  const m = pieceMiddle(p);
  const c = hexToStage({ col: m.col - 1, row: m.row });
  const jx = ((hashInts(round, 83) >>> 0) % 17) - 8;
  return { x: c.x + jx, y: c.y + 6 };
}

/** The cup's place: the arm swings from back-and-low (0) to up-and-forward (1). */
export function catapultCup(arm: number): Point {
  const a = armAngle(arm);
  const pivot = { x: CATAPULT_X, y: CATAPULT_Y - 30 };
  return {
    x: Math.round(pivot.x + Math.cos(a) * ARM_LEN),
    y: Math.round(pivot.y + Math.sin(a) * ARM_LEN),
  };
}

const ARM_LEN = 30;
/** Screen angles (y down): cocked back and low, thrown up and forward. */
const ARM_REST = Math.PI * 0.8;
const ARM_THROWN = -Math.PI * 0.36;

function armAngle(arm: number): number {
  const k = Math.max(0, Math.min(1, arm));
  return ARM_REST + (ARM_THROWN - ARM_REST) * k;
}

/** Where the stone is at `t` along its flight: a high arc. */
export function boulderAt(from: Point, to: Point, t: number): Point {
  const k = Math.max(0, Math.min(1, t));
  const dx = to.x - from.x;
  const lift = Math.max(110, Math.abs(dx) * 0.38);
  return {
    x: from.x + dx * k,
    y: from.y + (to.y - from.y) * k - Math.sin(Math.PI * k) * lift,
  };
}

/** A tower archer's feet, on the tower of height `h` standing on `hex`. */
export function archerFeet(hex: Hex, h: number): Point {
  const c = hexToStage(hex);
  return { x: Math.round(c.x - 2), y: Math.round(c.y + SIEGE_FOOT - h * 0.42) };
}

/** Where a tower's arrow leaves: the archer's bow, facing the attackers. */
export function archerMuzzle(hex: Hex, h: number): Point {
  const f = archerFeet(hex, h);
  return { x: f.x - 11, y: f.y - 17 };
}

// ------------------------------------------------------------- painters

type Img = CanvasImageSource & {
  readonly width: number;
  readonly height: number;
};

/** The looks the wall line is drawn from (the town's, or procedural). */
export interface SiegeImages {
  readonly towers: readonly Img[];
  readonly walls: readonly Img[];
  readonly gates: readonly Img[];
}

function canvas(
  w: number,
  h: number,
): {
  c: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const ctx = c.getContext("2d");
  if (ctx) ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/** A filled disc of whole pixels (crisp edges). */
export function pixDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6));
    ctx.fillRect(x0 - w, y0 + dy, 2 * w + 1, 1);
  }
}

let fallback: SiegeImages | null = null;

/**
 * Plain stonework for a siege without town art (a hand-built setup): a
 * crenellated wall, an arched gate with a portcullis and a round tower.
 */
export function fallbackSiegeImages(): SiegeImages {
  if (fallback !== null) return fallback;
  const stone = (w: number, h: number, kind: "wall" | "gate" | "tower") => {
    const { c, ctx } = canvas(w, h);
    if (!ctx) return c;
    const top = 8;
    ctx.fillStyle = "#3a352e";
    ctx.fillRect(0, top, w, h - top);
    ctx.fillStyle = "#9a9488";
    ctx.fillRect(1, top + 1, w - 2, h - top - 2);
    // Merlons along the top.
    for (let x = 0; x + 7 <= w; x += 12) {
      ctx.fillStyle = "#3a352e";
      ctx.fillRect(x, 0, 8, top + 1);
      ctx.fillStyle = "#aaa498";
      ctx.fillRect(x + 1, 1, 6, top);
    }
    // Courses of blocks.
    ctx.fillStyle = "#6e695f";
    for (let y = top + 8, row = 0; y < h - 1; y += 8, row++) {
      ctx.fillRect(1, y, w - 2, 1);
      for (let x = (row % 2) * 7 + 3; x < w - 1; x += 14)
        ctx.fillRect(x, y - 7, 1, 7);
    }
    // Shade the left side, light the right.
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(1, top + 1, Math.round(w * 0.2), h - top - 2);
    if (kind === "gate") {
      const gw = Math.round(w * 0.46);
      const gx = Math.round((w - gw) / 2);
      const gy = Math.round(h * 0.38);
      ctx.fillStyle = "#3a352e";
      ctx.fillRect(gx - 1, gy - 1, gw + 2, h - gy);
      ctx.fillStyle = "#24190f";
      ctx.fillRect(gx, gy, gw, h - gy - 1);
      ctx.fillStyle = "#7a5530";
      for (let x = gx + 2; x < gx + gw; x += 5)
        ctx.fillRect(x, gy, 2, h - gy - 1);
      for (let y = gy + 4; y < h - 1; y += 7) ctx.fillRect(gx, y, gw, 1);
    }
    if (kind === "tower") {
      ctx.fillStyle = "#24190f";
      ctx.fillRect(Math.round(w / 2) - 2, 20, 4, 9);
      ctx.fillRect(Math.round(w / 2) - 2, 44, 4, 9);
    }
    return c;
  };
  fallback = {
    walls: [stone(58, 56, "wall")],
    gates: [stone(66, 68, "gate")],
    towers: [stone(52, 92, "tower")],
  };
  return fallback;
}

/** Opaque pixels of an image by luminance: dark, middle and light tones. */
function tones(img: Img): [string, string, string] {
  const { ctx } = canvas(img.width, img.height);
  const fallbackTones: [string, string, string] = [
    "#4a443c",
    "#8c867a",
    "#bdb6a8",
  ];
  if (!ctx) return fallbackTones;
  ctx.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, img.width, img.height).data;
  } catch {
    return fallbackTones;
  }
  const px: [number, number, number, number][] = [];
  for (let i = 0; i < data.length; i += 16) {
    if ((data[i + 3] as number) < 200) continue;
    const r = data[i] as number;
    const g = data[i + 1] as number;
    const b = data[i + 2] as number;
    px.push([0.3 * r + 0.59 * g + 0.11 * b, r, g, b]);
  }
  if (px.length < 8) return fallbackTones;
  px.sort((a, b) => a[0] - b[0]);
  const at = (k: number): string => {
    const p = px[Math.min(px.length - 1, Math.floor(px.length * k))] ?? [
      0, 128, 128, 128,
    ];
    return `rgb(${p[1]},${p[2]},${p[3]})`;
  };
  return [at(0.12), at(0.5), at(0.86)];
}

/** Each column's first opaque row (h when the column is empty). */
function columnTops(img: Img): number[] {
  const { ctx } = canvas(img.width, img.height);
  const tops: number[] = new Array<number>(img.width).fill(img.height);
  if (!ctx) return tops;
  ctx.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, img.width, img.height).data;
  } catch {
    return tops.fill(0);
  }
  for (let x = 0; x < img.width; x++)
    for (let y = 0; y < img.height; y++)
      if ((data[(y * img.width + x) * 4 + 3] as number) > 40) {
        tops[x] = y;
        break;
      }
  return tops;
}

const damagedCache = new WeakMap<object, Map<string, HTMLCanvasElement>>();

function cached(
  img: Img,
  key: string,
  make: () => HTMLCanvasElement,
): HTMLCanvasElement {
  let byKey = damagedCache.get(img);
  if (!byKey) {
    byKey = new Map();
    damagedCache.set(img, byKey);
  }
  let c = byKey.get(key);
  if (!c) {
    c = make();
    byKey.set(key, c);
  }
  return c;
}

function rand(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A piece after `level` hits (1 or 2): V-shaped bites knocked out of its
 * top, cracks running down from them, a darker cast at level 2. Cached.
 */
export function damagedImage(img: Img, level: 1 | 2, seed: number): Img {
  return cached(img, `d${level}:${seed}`, () => {
    const { c, ctx } = canvas(img.width, img.height);
    if (!ctx) return c;
    ctx.drawImage(img, 0, 0);
    const w = img.width;
    const h = img.height;
    const tops = columnTops(img);
    const r = rand(hashInts(seed, 85, level));
    const bites = level === 1 ? 1 : 2;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
    const starts: Point[] = [];
    for (let b = 0; b < bites; b++) {
      const cx = Math.round(w * (0.28 + 0.44 * r()) + (b === 1 ? w * 0.2 : 0));
      const half = Math.round(
        w * (level === 1 ? 0.17 : 0.22) * (0.8 + 0.4 * r()),
      );
      const depth = h * (level === 1 ? 0.2 : 0.36) * (0.75 + 0.5 * r());
      for (let x = cx - half; x <= cx + half; x++) {
        if (x < 0 || x >= w) continue;
        const k = 1 - Math.abs(x - cx) / Math.max(1, half);
        // Stepped like broken masonry: whole 3-px courses.
        const d = Math.floor((depth * k + (r() - 0.5) * 4) / 3) * 3;
        if (d > 0) ctx.fillRect(x, 0, 1, (tops[x] ?? 0) + d);
      }
      starts.push({ x: cx, y: (tops[cx] ?? 0) + Math.floor(depth) });
    }
    ctx.globalCompositeOperation = "source-atop";
    if (level === 2) {
      ctx.fillStyle = "rgba(20, 12, 4, 0.16)";
      ctx.fillRect(0, 0, w, h);
    }
    const cracks = level === 1 ? 2 : 4;
    for (let k = 0; k < cracks; k++) {
      const s = starts[k % starts.length] as Point;
      let x = s.x + Math.round((r() - 0.5) * 8);
      let y = s.y;
      const steps = Math.round(h * (0.2 + 0.25 * r()));
      for (let i = 0; i < steps; i++) {
        ctx.fillStyle = "rgba(18, 12, 6, 0.9)";
        ctx.fillRect(x, y, 1, 1);
        ctx.fillStyle = "rgba(255, 245, 220, 0.35)";
        ctx.fillRect(x + 1, y, 1, 1);
        y += 1;
        const turn = r();
        if (turn < 0.28) x -= 1;
        else if (turn > 0.72) x += 1;
      }
    }
    return c;
  });
}

/** The rubble's height above the piece's foot. */
export const RUBBLE_H = 30;

/**
 * A fallen piece: its stump (the bottom rows of its own art, broken off
 * raggedly) and a low heap of stones in its own colours. Cached.
 */
export function rubbleImage(img: Img, seed: number): Img {
  return cached(img, `r:${seed}`, () => {
    const w = Math.max(48, img.width);
    const h = RUBBLE_H;
    const { c, ctx } = canvas(w, h);
    if (!ctx) return c;
    const stump = Math.min(12, img.height);
    const ox = Math.round((w - img.width) / 2);
    ctx.drawImage(
      img,
      0,
      img.height - stump,
      img.width,
      stump,
      ox,
      h - stump,
      img.width,
      stump,
    );
    const r = rand(hashInts(seed, 86));
    ctx.globalCompositeOperation = "destination-out";
    for (let x = 0; x < w; x++) {
      const bite = Math.floor(r() * 7) + (x % 5 === 0 ? 3 : 0);
      ctx.fillRect(x, h - stump, 1, bite);
    }
    ctx.globalCompositeOperation = "source-over";
    const [dark, mid, light] = tones(img);
    // A dusty stain the heap lies on, the width of the hex.
    ctx.fillStyle = "rgba(40, 28, 14, 0.35)";
    for (let y = h - 7; y < h; y++) {
      const k = 1 - Math.abs(y - (h - 4)) / 4;
      const half = Math.round((w / 2 - 2) * (0.75 + 0.25 * k));
      ctx.fillRect(Math.round(w / 2 - half), y, half * 2, 1);
    }
    // Stones in a mound, back (high) to front (low).
    const stones: { x: number; top: number; s: number; tone: string }[] = [];
    for (let i = 0; i < 44; i++) {
      const u = (r() + r()) / 2 - 0.5;
      const x = Math.round(w / 2 + u * w * 0.9);
      const k = Math.max(0, 1 - Math.abs(u) * 2.1);
      const top = Math.round(h - 5 - r() * (h - 9) * k);
      const s = 3 + Math.floor(r() * 5);
      stones.push({ x, top, s, tone: i % 3 === 0 ? light : mid });
    }
    stones.sort((a, b) => a.top - b.top);
    for (const st of stones) {
      ctx.fillStyle = dark;
      ctx.fillRect(st.x - 1, st.top - 1, st.s + 2, st.s + 1);
      ctx.fillStyle = st.tone;
      ctx.fillRect(st.x, st.top, st.s, st.s - 1);
      ctx.fillStyle = light;
      ctx.fillRect(st.x, st.top, Math.max(1, st.s - 2), 1);
    }
    return c;
  });
}

/** Moat water: a dark bank, the water inset in it, a glint or two. */
export function drawMoat(
  ctx: CanvasRenderingContext2D,
  v: SiegeView,
  now: number,
  reduced: boolean,
): void {
  for (const h of v.moat) {
    path(ctx, hexCorners(h, 1.5));
    ctx.fillStyle = "#5b4a2c";
    ctx.fill();
    path(ctx, hexCorners(h, 4.5));
    ctx.fillStyle = "#2f6f96";
    ctx.fill();
    path(ctx, hexCorners(h, 9));
    ctx.fillStyle = "#3b86ad";
    ctx.fill();
    const c = hexToStage(h);
    // Ripples: short light strokes that drift a little.
    const phase = reduced ? 0 : Math.floor(now / 420) % 4;
    ctx.fillStyle = "rgba(210, 240, 255, 0.75)";
    for (let i = 0; i < 3; i++) {
      const x = Math.round(c.x - 12 + ((i * 11 + phase * 3) % 24));
      const y = Math.round(c.y - 10 + i * 9);
      ctx.fillRect(x, y, 5, 1);
      ctx.fillRect(x + 1, y - 1, 2, 1);
    }
    // The grid line over the water, as on any hex.
    path(ctx, hexCorners(h, 0.5));
    ctx.strokeStyle = "rgba(24, 32, 12, 0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (v.moat.length > 0) {
    // The causeway: the hex between the moat's two halves, a stone bridge.
    const gate = viewPiece(v, "gate");
    const g = gate ? pieceMiddle(gate) : null;
    if (g !== null) drawCauseway(ctx, { col: g.col - 1, row: g.row });
  }
}

function drawCauseway(ctx: CanvasRenderingContext2D, h: Hex): void {
  const c = hexToStage(h);
  const x0 = Math.round(c.x - HEX_SIZE * 0.86);
  const x1 = Math.round(c.x + HEX_SIZE * 0.86);
  const y0 = Math.round(c.y - 13);
  const y1 = Math.round(c.y + 13);
  ctx.fillStyle = "#4b3d26";
  ctx.fillRect(x0, y0 - 1, x1 - x0, y1 - y0 + 2);
  ctx.fillStyle = "#a08a64";
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = "#7d6a4a";
  for (let x = x0 + 3, i = 0; x < x1 - 2; x += 8, i++) {
    ctx.fillRect(x, y0, 1, y1 - y0);
    ctx.fillRect(x - 3, y0 + 8 + (i % 2) * 4, 7, 1);
  }
  // Kerbs along both edges.
  ctx.fillStyle = "#c9b68e";
  ctx.fillRect(x0, y0, x1 - x0, 2);
  ctx.fillStyle = "#3a2e1c";
  ctx.fillRect(x0, y1 - 2, x1 - x0, 2);
}

function path(ctx: CanvasRenderingContext2D, pts: readonly Point[]): void {
  ctx.beginPath();
  pts.forEach((p, i) =>
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y),
  );
  ctx.closePath();
}

/** The image of one hex's look. */
function lookImage(images: SiegeImages, l: SiegeHexLook): Img | null {
  const list =
    l.kind === "tower"
      ? images.towers
      : l.kind === "gate"
        ? images.gates
        : images.walls;
  return list[l.index] ?? list[0] ?? images.walls[0] ?? null;
}

/** A piece to draw in the back-to-front pass, with units and obstacles. */
export interface SiegeDrawable {
  readonly y: number;
  /** The sprite's box (stage pixels), for the units it hides. */
  readonly box: { x0: number; y0: number; x1: number; y1: number };
  draw(ctx: CanvasRenderingContext2D): void;
}

/**
 * The rubble of fallen pieces: drawn with the ground, under every stack
 * (stacks walk and stand on it).
 */
export function drawSiegeRubble(
  ctx: CanvasRenderingContext2D,
  v: SiegeView,
  images: SiegeImages,
  seed: number,
  now: number,
): void {
  for (const l of siegeHexLooks(seed, kindsOf(images), v)) {
    const p = viewPiece(v, l.piece);
    if (p === null || p.hp > 0) continue;
    const sinking = p.downT0 !== null && now - p.downT0 < CRUMBLE_MS;
    const img = lookImage(images, l);
    if (img === null) continue;
    const c = hexToStage(l.hex);
    const rub = rubbleImage(img, hashInts(seed, l.hex.row));
    const foot = Math.round(c.y + SIEGE_FOOT);
    // The heap rises as the piece sinks into it.
    const k = sinking
      ? Math.min(1, (now - (p.downT0 as number)) / CRUMBLE_MS)
      : 1;
    const shown = Math.max(1, Math.round(rub.height * k));
    ctx.drawImage(
      rub,
      0,
      rub.height - shown,
      rub.width,
      shown,
      Math.round(c.x - rub.width / 2),
      foot - shown,
      rub.width,
      shown,
    );
  }
}

function kindsOf(images: SiegeImages): SiegeKinds {
  return {
    towers: images.towers.length,
    walls: images.walls.length,
    gates: images.gates.length,
  };
}

/**
 * The standing pieces (and those still sinking) as drawables, each with
 * its damage look, a hit's shake and flash, and a tower's archer.
 */
export function siegeDrawables(
  v: SiegeView,
  images: SiegeImages,
  seed: number,
  now: number,
  reduced: boolean,
  defenderColour: { readonly chip: string; readonly edge: string },
): SiegeDrawable[] {
  const out: SiegeDrawable[] = [];
  for (const l of siegeHexLooks(seed, kindsOf(images), v)) {
    const p = viewPiece(v, l.piece);
    const base = lookImage(images, l);
    if (p === null || base === null) continue;
    const sinking = p.downT0 !== null && now - p.downT0 < CRUMBLE_MS;
    if (p.hp <= 0 && !sinking) continue;
    // A sinking piece keeps its last look (one hit from falling).
    const level = p.hp <= 0 ? (p.maxHp >= 3 ? 2 : 1) : damageLevel(p);
    const img =
      level === 0
        ? base
        : damagedImage(base, level, hashInts(seed, l.hex.row, l.kind.length));
    const c = hexToStage(l.hex);
    const foot = Math.round(c.y + SIEGE_FOOT);
    let dx = 0;
    let flash = 0;
    if (p.hitT0 !== null && now - p.hitT0 < SHAKE_MS && !reduced) {
      const k = (now - p.hitT0) / SHAKE_MS;
      dx = Math.round(Math.sin(k * Math.PI * 6) * 2 * (1 - k));
      flash = 1 - k;
    }
    const left = Math.round(c.x - img.width / 2) + dx;
    const top = foot - img.height;
    const tower = v.towers.find(
      (t) => t.hex.col === l.hex.col && t.hex.row === l.hex.row,
    );
    out.push({
      y: c.y + SIEGE_SORT,
      box: { x0: left, y0: top, x1: left + img.width, y1: foot },
      draw: (ctx) => {
        if (sinking) {
          // Sinks into its own dust: shorter each frame, cut at the foot.
          const k = Math.min(1, (now - (p.downT0 as number)) / CRUMBLE_MS);
          const drop = Math.round(img.height * k);
          const shown = img.height - drop;
          if (shown <= 0) return;
          ctx.save();
          ctx.globalAlpha = 1 - k * 0.5;
          ctx.drawImage(
            img,
            0,
            0,
            img.width,
            shown,
            left,
            top + drop,
            img.width,
            shown,
          );
          ctx.restore();
          return;
        }
        ctx.drawImage(img, left, top);
        if (flash > 0) {
          ctx.save();
          ctx.globalAlpha = flash * 0.6;
          ctx.drawImage(whiteOf(img), left, top);
          ctx.restore();
        }
        if (tower && p.hp > 0) {
          const shooting =
            tower.shotT0 !== null && now - tower.shotT0 < DRAW_MS;
          tower.muzzle = archerMuzzle(l.hex, base.height);
          drawArcher(
            ctx,
            archerFeet(l.hex, base.height),
            shooting,
            defenderColour,
          );
        }
      },
    });
  }
  return out;
}

function whiteOf(img: Img): Img {
  return cached(img, "white", () => {
    const { c, ctx } = canvas(img.width, img.height);
    if (!ctx) return c;
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#fff4dc";
    ctx.fillRect(0, 0, img.width, img.height);
    return c;
  });
}

/** The archer at rest: bow held up before it (cells of 2 x 2 px). */
const ARCHER_REST = [
  "....kkk....",
  "...kcccck..",
  "..kceeeck..",
  "..ksssck...",
  "..ksksck...",
  ".bkkccck...",
  "bwkccccck..",
  "bwkcecccck.",
  "bwkcccccck.",
  ".bkccccck..",
  "kgggggggggk",
  "kGGGGGGGGGk",
  "kgggggggggk",
  "kkkkkkkkkkk",
];

/** The archer drawing: the bow out front, the string at its cheek. */
const ARCHER_DRAW = [
  "....kkk....",
  "...kcccck..",
  "b.kceeeck..",
  "bw.ksssck..",
  "b.wksksck..",
  "paaaaskck..",
  "b.wkcccck..",
  "bw.kcecck..",
  "b.kcccccck.",
  "..kccccck..",
  "kgggggggggk",
  "kGGGGGGGGGk",
  "kgggggggggk",
  "kkkkkkkkkkk",
];

/** Archer cells are 2 x 2 px: a figure about a third of a stack's height. */
const ARCHER_CELL = 2;

/**
 * A tower's archer, facing the attackers (left): a hooded figure in the
 * defender's colour behind a stone parapet, its bow before it; drawing,
 * the bow is out front and an arrow nocked. `feet` is the parapet's foot.
 */
export function drawArcher(
  ctx: CanvasRenderingContext2D,
  feet: Point,
  drawing: boolean,
  colour: { readonly chip: string; readonly edge: string },
): void {
  const rows = drawing ? ARCHER_DRAW : ARCHER_REST;
  const n = ARCHER_CELL;
  const w = (rows[0] as string).length;
  const ox = Math.round(feet.x - (w * n) / 2);
  const oy = Math.round(feet.y - rows.length * n);
  const pal: Readonly<Record<string, string>> = {
    k: "#140e08",
    c: colour.chip,
    e: colour.edge,
    s: "#e8bf94",
    b: "#9a6a34",
    w: "#e9e2d0",
    a: "#6b4a24",
    p: "#dcdcdc",
    g: "#8d8070",
    G: "#b3a690",
  };
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const col = pal[row[c] as string];
      if (col === undefined) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + c * n, oy + r * n, n, n);
    }
  });
}

/**
 * The attacker's catapult beside its edge: a wheeled frame, its arm (0
 * cocked, 1 thrown) with a stone in the cup while cocked.
 */
export function drawCatapult(
  ctx: CanvasRenderingContext2D,
  arm: number,
  loaded: boolean,
): void {
  const x = CATAPULT_X;
  const y = CATAPULT_Y;
  const ink = "#1a1008";
  const wood = "#7a4f26";
  const light = "#a8743c";
  const dark = "#4e3116";
  // Shadow.
  ctx.fillStyle = "rgba(16, 20, 8, 0.28)";
  ctx.fillRect(x - 30, y - 2, 60, 4);
  ctx.fillRect(x - 26, y - 3, 52, 6);
  // Base beams.
  ctx.fillStyle = ink;
  ctx.fillRect(x - 29, y - 14, 58, 7);
  ctx.fillStyle = wood;
  ctx.fillRect(x - 28, y - 13, 56, 5);
  ctx.fillStyle = light;
  ctx.fillRect(x - 28, y - 13, 56, 1);
  // The A-frame and its crossbar (the arm stops against it).
  pixLine(ctx, x - 9, y - 12, x - 1, y - 33, 4, ink);
  pixLine(ctx, x + 9, y - 12, x + 1, y - 33, 4, ink);
  pixLine(ctx, x - 9, y - 12, x - 1, y - 33, 2, wood);
  pixLine(ctx, x + 9, y - 12, x + 1, y - 33, 2, wood);
  ctx.fillStyle = ink;
  ctx.fillRect(x + 5, y - 44, 5, 16);
  ctx.fillStyle = dark;
  ctx.fillRect(x + 6, y - 43, 3, 14);
  // The arm: the long end to the cup, a weight on the short end.
  const a = armAngle(arm);
  const px = x;
  const py = y - 30;
  const cx = Math.round(px + Math.cos(a) * ARM_LEN);
  const cy = Math.round(py + Math.sin(a) * ARM_LEN);
  const wx = Math.round(px - Math.cos(a) * 10);
  const wy = Math.round(py - Math.sin(a) * 10);
  pixLine(ctx, wx, wy, cx, cy, 4, ink);
  pixLine(ctx, wx, wy, cx, cy, 2, light);
  ctx.fillStyle = ink;
  ctx.fillRect(wx - 5, wy - 4, 10, 10);
  ctx.fillStyle = "#5e5a52";
  ctx.fillRect(wx - 4, wy - 3, 8, 8);
  ctx.fillStyle = "#7e7a70";
  ctx.fillRect(wx - 4, wy - 3, 8, 1);
  pixDisc(ctx, cx, cy, 4, ink);
  pixDisc(ctx, cx, cy, 3, dark);
  if (loaded) drawStone(ctx, cx, cy - 3, 3);
  // The pivot pin.
  ctx.fillStyle = ink;
  ctx.fillRect(px - 2, py - 2, 4, 4);
  ctx.fillStyle = "#c8c0a8";
  ctx.fillRect(px - 1, py - 1, 2, 2);
  // Wheels.
  for (const wxh of [x - 19, x + 19]) {
    pixDisc(ctx, wxh, y - 7, 7, ink);
    pixDisc(ctx, wxh, y - 7, 6, dark);
    pixDisc(ctx, wxh, y - 7, 4, wood);
    ctx.fillStyle = ink;
    ctx.fillRect(wxh - 1, y - 8, 2, 2);
    ctx.fillRect(wxh - 5, y - 7, 10, 1);
    ctx.fillRect(wxh, y - 12, 1, 10);
  }
}

/** A catapult stone of radius r. */
export function drawStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  pixDisc(ctx, x, y, r + 1, "#1a1612");
  pixDisc(ctx, x, y, r, "#8a847a");
  ctx.fillStyle = "#bdb6aa";
  ctx.fillRect(Math.round(x - r / 2) - 1, Math.round(y - r / 2) - 1, 2, 2);
  ctx.fillStyle = "#5c574f";
  ctx.fillRect(Math.round(x + r / 2) - 1, Math.round(y + r / 2) - 1, 2, 1);
}

/** The stone in flight and its shadow on the ground. */
export function drawBoulder(
  ctx: CanvasRenderingContext2D,
  b: NonNullable<SiegeView["boulder"]>,
): void {
  if (b.t <= 0 || b.t >= 1) return;
  const p = boulderAt(b.from, b.to, b.t);
  const gx = b.from.x + (b.to.x - b.from.x) * b.t;
  const gy = b.from.y + (b.to.y - b.from.y) * b.t + 18;
  ctx.fillStyle = "rgba(16, 20, 8, 0.25)";
  ctx.fillRect(Math.round(gx - 5), Math.round(gy), 10, 3);
  drawStone(ctx, p.x, p.y, 5);
}

/**
 * The catapult's next target (a small reticle over the piece) and, in the
 * aim mode, every piece that may be picked outlined hex by hex, the
 * pointed one bright.
 */
export function drawSiegeMarks(
  ctx: CanvasRenderingContext2D,
  v: SiegeView,
  now: number,
  reduced: boolean,
): void {
  const pick = v.pick;
  if (pick !== null) {
    const pulse = reduced ? 1 : Math.floor(now / 160) % 4 === 0 ? 2 : 1;
    for (const id of pick.pieces) {
      const p = viewPiece(v, id);
      if (p === null) continue;
      const hot = pick.hover === id;
      for (const h of p.hexes) {
        path(ctx, hexCorners(h, 2));
        ctx.fillStyle = hot
          ? "rgba(255, 214, 92, 0.28)"
          : "rgba(143, 245, 230, 0.12)";
        ctx.fill();
        ctx.strokeStyle = hot ? "#ffd65c" : "#8ff5e6";
        ctx.lineWidth = hot ? 3 : 1 + pulse * 0.5;
        ctx.stroke();
      }
    }
  }
  const next = v.next;
  if (next === null) return;
  const p = viewPiece(v, next.target);
  if (p === null || p.hp <= 0) return;
  const c = hexToStage(pieceMiddle(p));
  drawReticle(ctx, c.x, c.y - 4, next.aimed ? "#ff7a4a" : "#f2eee4");
}

function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
): void {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const ink = "#140e08";
  for (const [c, w] of [
    [ink, 3],
    [color, 1],
  ] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(cx + 0.5, cy + 0.5, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = c;
    const o = w === 3 ? 1 : 0;
    ctx.fillRect(cx - 11 - o, cy - o, 6 + 2 * o, 1 + 2 * o);
    ctx.fillRect(cx + 6 - o, cy - o, 6 + 2 * o, 1 + 2 * o);
    ctx.fillRect(cx - o, cy - 11 - o, 1 + 2 * o, 6 + 2 * o);
    ctx.fillRect(cx - o, cy + 6 - o, 1 + 2 * o, 6 + 2 * o);
  }
}

/** Whether a catapult stone is in the cup (not mid-throw). */
export function catapultLoaded(v: SiegeView): boolean {
  return v.boulder === null && v.arm < 0.3 && v.pieces.some((p) => p.hp > 0);
}
