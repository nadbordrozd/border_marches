/**
 * The open water's texture (bead border_marches-bzc.206,
 * docs/art/classes/grounds.md "Water"). Before it the sea was two 80 px
 * tiles (public/assets/terrain/water), a flat blue with a few pale tick
 * marks sampled per cell, so the same ticks repeated in a grid over every
 * sea. The water is now painted per world pixel, like the grounds' drift:
 *
 * - **tone**: a soft depth drift over a few cells, cut into three flat
 *   tones of the water's colour with a single-pixel ordered-dither edge
 *   (ART_DIRECTION: no blur, no gradient);
 * - **crests**: short broken wave crests in irregular rows. Each row is a
 *   band {@link SEA_WAVES}.row px high, bent by a slow warp that its
 *   neighbours share (so the rows swell together); each row is cut into
 *   slots, offset per row, and a slot holds one crest or none. A crest is a
 *   pale arc, one pixel thick, its middle one pixel higher than its ends,
 *   a darker pixel line under the raised middle, and a bright fleck on the
 *   long ones. How many slots hold a crest follows a slow "chop" field and
 *   long swell bands, so some water is calm and some choppy, and nothing
 *   repeats over a sea.
 *
 * Shallow and deep water share the pattern; each pixel's colour is the
 * shallow palette's and the deep one's mixed by the shelf's depth share
 * (ground.ts waterDepthShare), so the shelf, the shore and the stream
 * mouths join the open sea without a seam. A lake (calm) keeps a third of
 * the crests.
 *
 * Review switch: `?sea=` picks a candidate of the bead's experiment (the
 * old tiles, A, B or C); without it the map draws {@link SEA_STYLE}.
 *
 *   ?sea=old   the two tiles per depth, as before bzc.206
 *   ?sea=a     swell: tone drift, crests in irregular rows (static), the
 *              old random glints
 *   ?sea=b     swell, its glints running along the crests (animated)
 *   ?sea=c     painterly wavelets: a finer four-tone mottle and dense
 *              clusters of tiny wavelets, the old random glints
 *
 * The naval battlefield (render/battle/naval.ts) paints its sea hexes with
 * the same texture (the deep palette); `?sea=old` there keeps the swell.
 *
 * Everything is a pure function of world pixels, so chunks agree and a
 * map always draws the same. A painter given its rectangle rasterises the
 * crests that reach it and samples the tone nodes once (a chunk costs about
 * a tenth more than the tiles did).
 */
import { CELL_PX } from "../../assets/manifest";
import { bayer, valueNoise } from "./ground-noise";
import { hash4, hashUnit } from "./hash";

const CELL = CELL_PX;

export type Rgb = readonly [number, number, number];

/** The candidates of bead bzc.206 (see the module comment). */
export type SeaStyle = "old" | "a" | "b" | "c";

/** The game's water: candidate B (picked in bead bzc.206). */
export const SEA_STYLE: SeaStyle = "b";

/** A water palette: three tones, the shade under a crest, the crest, its fleck. */
export interface SeaPalette {
  readonly dark: Rgb;
  readonly base: Rgb;
  readonly light: Rgb;
  readonly trough: Rgb;
  readonly crest: Rgb;
  readonly bright: Rgb;
  /** Wavelet style only: the darkest tone of its mottle. */
  readonly deepest: Rgb;
}

/** The palettes of the swell (A, B) and the wavelets (C), shallow and deep. */
export const SEA_PALETTES: Readonly<
  Record<"swell" | "wavelet", { shallow: SeaPalette; deep: SeaPalette }>
> = {
  swell: {
    deep: {
      deepest: [52, 101, 149],
      dark: [57, 108, 156],
      base: [63, 116, 163],
      light: [70, 125, 170],
      trough: [49, 96, 143],
      crest: [124, 172, 210],
      bright: [190, 222, 242],
    },
    shallow: {
      deepest: [128, 198, 210],
      dark: [136, 205, 216],
      base: [143, 211, 220],
      light: [151, 217, 225],
      trough: [126, 196, 210],
      crest: [188, 235, 239],
      bright: [222, 247, 248],
    },
  },
  wavelet: {
    deep: {
      deepest: [51, 100, 150],
      dark: [57, 108, 157],
      base: [62, 115, 164],
      light: [72, 127, 174],
      trough: [42, 86, 134],
      crest: [118, 166, 207],
      bright: [176, 212, 236],
    },
    shallow: {
      deepest: [126, 196, 209],
      dark: [134, 203, 215],
      base: [143, 211, 220],
      light: [153, 219, 226],
      trough: [120, 189, 204],
      crest: [178, 228, 233],
      bright: [210, 242, 244],
    },
  },
};

/** The crest layout of each textured style. */
export const SEA_WAVES = {
  swell: {
    /** Row height (px) and slot width (px) of the crest grid. */
    row: 14,
    slot: 26,
    /** Crest length range (px). */
    len: [5, 15] as const,
    /** The rows' warp: amplitudes (px) and noise spacings (px). */
    warp: [7, 2.5] as const,
    warpSpacing: [190, 61] as const,
    /** Share of slots holding a crest: at the calmest and the choppiest. */
    density: [0.14, 0.62] as const,
    /** The chop field's noise spacing (px). */
    chopSpacing: 260,
    /** The swell bands: wavelength (px) and how much they add to the chop. */
    swellLength: 230,
    swellShare: 0.35,
    /** A crest this long or longer has a bright fleck. */
    fleck: 11,
  },
  wavelet: {
    row: 7,
    slot: 11,
    len: [2, 5] as const,
    warp: [2, 1] as const,
    warpSpacing: [70, 23] as const,
    density: [0.06, 0.78] as const,
    chopSpacing: 46,
    swellLength: 180,
    swellShare: 0.2,
    fleck: 99,
  },
} as const;

/** The tone field: noise spacings (px), weights and the cut levels. */
export const SEA_TONE = {
  spacing: [210, 66] as const,
  weight: [0.62, 0.38] as const,
  /** Below `low` the dark tone, above `high` the light one. */
  low: 0.4,
  high: 0.6,
  dither: 0.09,
  /** A lake keeps this share of the crests. */
  calm: 0.35,
} as const;

/** What a water pixel shows. */
export const SEA_FEATURE = {
  base: 0,
  dark: 1,
  light: 2,
  trough: 3,
  crest: 4,
  bright: 5,
  deepest: 6,
} as const;
export type SeaFeature = (typeof SEA_FEATURE)[keyof typeof SEA_FEATURE];

const FEATURE_KEYS: readonly (keyof SeaPalette)[] = [
  "base",
  "dark",
  "light",
  "trough",
  "crest",
  "bright",
  "deepest",
];

let current: SeaStyle | null = null;

/** The style a query string asks for, or SEA_STYLE. Pure. */
export function parseSeaStyle(search: string): SeaStyle {
  try {
    const v = new URLSearchParams(search).get("sea");
    if (v === "old" || v === "a" || v === "b" || v === "c") return v;
  } catch {
    // no query
  }
  return SEA_STYLE;
}

/** This page load's sea style (SEA_STYLE outside a browser or without `?sea=`). */
export function seaStyle(): SeaStyle {
  if (current === null) {
    let search: string;
    try {
      search = typeof location === "undefined" ? "" : location.search;
    } catch {
      search = "";
    }
    current = parseSeaStyle(search);
  }
  return current;
}

/** Sets the style (tests). */
export function setSeaStyle(style: SeaStyle | null): void {
  current = style;
}

/**
 * The painted texture of a style (the battle's sea has no tiles): the
 * wavelets for C, else the swell.
 */
export function seaTextureStyle(style: SeaStyle): "a" | "c" {
  return style === "c" ? "c" : "a";
}

type Waves = (typeof SEA_WAVES)[keyof typeof SEA_WAVES];

const wavesOf = (style: SeaStyle): Waves =>
  style === "c" ? SEA_WAVES.wavelet : SEA_WAVES.swell;

/** The vertical warp (px) of crest row `r` at world column `wx`. */
function rowWarp(waves: Waves, wx: number, r: number, salt: number): number {
  const y = r * waves.row;
  return (
    waves.warp[0] *
      (2 * valueNoise(wx, y, waves.warpSpacing[0], salt + 11) - 1) +
    waves.warp[1] * (2 * valueNoise(wx, y, waves.warpSpacing[1], salt + 12) - 1)
  );
}

/** How choppy the water is round (wx, wy): 0 calm to 1 choppy. */
export function seaChop(style: SeaStyle, wx: number, wy: number): number {
  const waves = wavesOf(style);
  const chop = valueNoise(wx, wy, waves.chopSpacing, 0x5e1);
  // Long swell bands across the sea, bent by the noise so they never run
  // straight: where a band rises the crests crowd.
  const bend = 2.4 * valueNoise(wx, wy, 300, 0x5e2);
  const band =
    0.5 +
    0.5 *
      Math.sin(
        ((wy * 0.92 + wx * 0.39) / waves.swellLength) * 2 * Math.PI + bend,
      );
  const v = chop * (1 - waves.swellShare) + band * waves.swellShare;
  return Math.min(1, Math.max(0, (v - 0.25) / 0.5));
}

/** One crest: its pixels and how they show. */
export interface Crest {
  /** World x of its first pixel; its length. */
  readonly x: number;
  readonly len: number;
  /** World y of its pale line at each of its columns. */
  readonly ys: readonly number[];
  /** Per column: 1 when the column is raised (the shade lies under it). */
  readonly lift: readonly number[];
  /** Columns (from x) of the bright fleck, or none. */
  readonly fleck: readonly number[];
  /** The crest's own hash. */
  readonly seed: number;
  /** Whether a lake (calm water) keeps it too. */
  readonly calm: boolean;
}

/** The slot offset (px) of crest row `r`. */
const rowShift = (waves: Waves, r: number): number =>
  Math.floor(hashUnit(r, 0x5e3, 0x5e4) * waves.slot);

/**
 * The crest in slot `q` of row `r`, or null when the slot is empty
 * (`calm`: a lake's fewer crests). Pure.
 */
export function crestAt(
  style: SeaStyle,
  r: number,
  q: number,
  calm = false,
): Crest | null {
  const waves = wavesOf(style);
  const h = hash4(q, r, 0x5e5, style === "c" ? 7 : 3);
  const shift = rowShift(waves, r);
  const left = q * waves.slot - shift;
  const cx = left + waves.slot / 2;
  const cy = r * waves.row + waves.row / 2;
  const [d0, d1] = waves.density;
  const density = d0 + (d1 - d0) * seaChop(style, cx, cy);
  const p = (h & 0xffff) / 65536;
  const still = p < density * SEA_TONE.calm;
  if (p >= density || (calm && !still)) return null;
  const [l0, l1] = waves.len;
  const len = l0 + ((h >>> 16) % (l1 - l0 + 1));
  const x = left + 1 + ((h >>> 20) % Math.max(1, waves.slot - len - 1));
  // The pale line's row in the band: room for the lift above and the
  // shade below.
  const c = 3 + ((h >>> 25) % Math.max(1, waves.row - 5));
  const ys: number[] = [];
  const lift: number[] = [];
  for (let k = 0; k < len; k += 1) {
    const u = len === 1 ? 0.5 : k / (len - 1);
    const up =
      style === "c" ? (k === 0 ? 0 : 1) : len >= 7 && u > 0.18 && u < 0.82;
    lift.push(up ? 1 : 0);
    ys.push(
      r * waves.row +
        c -
        (up ? 1 : 0) -
        Math.round(rowWarp(waves, x + k, r, style === "c" ? 40 : 0)),
    );
  }
  const fleck: number[] = [];
  if (len >= waves.fleck) {
    const at = Math.floor(len * 0.35) + ((h >>> 28) % 2);
    fleck.push(at, at + 1);
  }
  return { x, len, ys, lift, fleck, seed: h, calm: still };
}

/** The swell's tone field is read from nodes this many px apart. */
export const TONE_STEP = 8;

/** The swell's tone field at a node (world px, multiples of TONE_STEP). */
function toneNode(wx: number, wy: number): number {
  return (
    SEA_TONE.weight[0] * valueNoise(wx, wy, SEA_TONE.spacing[0], 0x5f4) +
    SEA_TONE.weight[1] * valueNoise(wx, wy, SEA_TONE.spacing[1], 0x5f5)
  );
}

/** A painted rectangle's precomputed crests and tone nodes. */
interface SeaRect {
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
  /** Per pixel: the crest feature at sea and on a lake (0: none). */
  readonly sea: Uint8Array;
  readonly lake: Uint8Array;
  /** The tone nodes over the rectangle. */
  readonly gx0: number;
  readonly gy0: number;
  readonly cols: number;
  readonly nodes: Float32Array;
}

/**
 * Paints the water. Given a rectangle (world px), it rasterises the crests
 * reaching it and samples the tone nodes over it once, so a pixel costs a
 * look-up; outside it (or without one) each pixel is worked out alone, to
 * the same result.
 */
export class SeaPainter {
  private readonly waves: Waves;
  private readonly rect: SeaRect | null;

  constructor(
    readonly style: SeaStyle,
    rect?: { x0: number; y0: number; w: number; h: number },
  ) {
    this.waves = wavesOf(style);
    this.rect = rect === undefined ? null : this.prepare(rect);
  }

  private prepare(box: {
    x0: number;
    y0: number;
    w: number;
    h: number;
  }): SeaRect {
    const { x0, y0, w, h } = box;
    const sea = new Uint8Array(w * h);
    const lake = new Uint8Array(w * h);
    const W = this.waves;
    const reach = W.warp[0] + W.warp[1] + 2;
    const r0 = Math.floor((y0 - W.row - reach) / W.row);
    const r1 = Math.floor((y0 + h - 1 + reach) / W.row);
    const mark = (x: number, y: number, f: number, still: boolean): void => {
      const lx = x - x0;
      const ly = y - y0;
      if (lx < 0 || ly < 0 || lx >= w || ly >= h) return;
      const i = ly * w + lx;
      if (sea[i] === 0) sea[i] = f;
      if (still && lake[i] === 0) lake[i] = f;
    };
    // Rows in rising order, as feature() reads them: the first wins.
    for (let r = r0; r <= r1; r += 1) {
      const shift = rowShift(W, r);
      const q0 = Math.floor((x0 + shift) / W.slot);
      const q1 = Math.floor((x0 + w - 1 + shift) / W.slot);
      for (let q = q0; q <= q1; q += 1) {
        const c = crestAt(this.style, r, q);
        if (c === null) continue;
        for (let k = 0; k < c.len; k += 1) {
          const y = c.ys[k] ?? 0;
          const top = c.fleck.includes(k)
            ? SEA_FEATURE.bright
            : SEA_FEATURE.crest;
          mark(c.x + k, y, top, c.calm);
          if (c.lift[k] === 1) mark(c.x + k, y + 1, SEA_FEATURE.trough, c.calm);
        }
      }
    }
    const gx0 = Math.floor(x0 / TONE_STEP);
    const gy0 = Math.floor(y0 / TONE_STEP);
    const cols = Math.floor((x0 + w - 1) / TONE_STEP) + 2 - gx0;
    const rows = Math.floor((y0 + h - 1) / TONE_STEP) + 2 - gy0;
    const nodes = new Float32Array(cols * rows);
    if (this.style !== "c")
      for (let j = 0; j < rows; j += 1)
        for (let i = 0; i < cols; i += 1)
          nodes[j * cols + i] = toneNode(
            (gx0 + i) * TONE_STEP,
            (gy0 + j) * TONE_STEP,
          );
    return { x0, y0, w, h, sea, lake, gx0, gy0, cols, nodes };
  }

  /** The swell's tone field at (wx, wy): bilinear between its nodes. */
  private toneField(wx: number, wy: number): number {
    const gx = Math.floor(wx / TONE_STEP);
    const gy = Math.floor(wy / TONE_STEP);
    const tx = (wx - gx * TONE_STEP) / TONE_STEP;
    const ty = (wy - gy * TONE_STEP) / TONE_STEP;
    const R = this.rect;
    let a: number;
    let b: number;
    let c: number;
    let d: number;
    if (
      R !== null &&
      gx >= R.gx0 &&
      gy >= R.gy0 &&
      gx + 1 < R.gx0 + R.cols &&
      (gy + 1 - R.gy0) * R.cols < R.nodes.length
    ) {
      const o = (gy - R.gy0) * R.cols + (gx - R.gx0);
      a = R.nodes[o] ?? 0;
      b = R.nodes[o + 1] ?? 0;
      c = R.nodes[o + R.cols] ?? 0;
      d = R.nodes[o + R.cols + 1] ?? 0;
    } else {
      const n = (x: number, y: number): number =>
        Math.fround(toneNode(x * TONE_STEP, y * TONE_STEP));
      a = n(gx, gy);
      b = n(gx + 1, gy);
      c = n(gx, gy + 1);
      d = n(gx + 1, gy + 1);
    }
    const top = a + (b - a) * tx;
    const bottom = c + (d - c) * tx;
    // Float32 nodes either way, so both paths give the same value.
    return Math.fround(top + (bottom - top) * ty);
  }

  /** The tone of the water at (wx, wy). */
  tone(wx: number, wy: number): SeaFeature {
    if (this.style === "c") {
      const v =
        0.45 * valueNoise(wx, wy, 34, 0x5f1) +
        0.33 * valueNoise(wx, wy, 12, 0x5f2) +
        0.22 * valueNoise(wx, wy, 5, 0x5f3) +
        bayer(wx, wy) * 0.12;
      if (v < 0.3) return SEA_FEATURE.deepest;
      if (v < 0.42) return SEA_FEATURE.dark;
      if (v > 0.63) return SEA_FEATURE.light;
      return SEA_FEATURE.base;
    }
    const v = this.toneField(wx, wy) + bayer(wx, wy) * SEA_TONE.dither;
    if (v < SEA_TONE.low) return SEA_FEATURE.dark;
    if (v > SEA_TONE.high) return SEA_FEATURE.light;
    return SEA_FEATURE.base;
  }

  /** What the water shows at world pixel (wx, wy). */
  feature(wx: number, wy: number, calm = false): SeaFeature {
    const R = this.rect;
    if (R !== null) {
      const lx = wx - R.x0;
      const ly = wy - R.y0;
      if (lx >= 0 && ly >= 0 && lx < R.w && ly < R.h) {
        const f = (calm ? R.lake : R.sea)[ly * R.w + lx] ?? 0;
        return f !== 0 ? (f as SeaFeature) : this.tone(wx, wy);
      }
    }
    const w = this.waves;
    const reach = w.warp[0] + w.warp[1] + 2;
    const r0 = Math.floor((wy - w.row - reach) / w.row);
    const r1 = Math.floor((wy + reach) / w.row);
    for (let r = r0; r <= r1; r += 1) {
      const q = Math.floor((wx + rowShift(w, r)) / w.slot);
      const c = crestAt(this.style, r, q, calm);
      if (c === null) continue;
      const k = wx - c.x;
      if (k < 0 || k >= c.len) continue;
      const y = c.ys[k] ?? 0;
      if (wy === y)
        return c.fleck.includes(k) ? SEA_FEATURE.bright : SEA_FEATURE.crest;
      if (wy === y + 1 && c.lift[k] === 1) return SEA_FEATURE.trough;
    }
    return this.tone(wx, wy);
  }

  /** The colour of world pixel (wx, wy), `share` of the way to deep water. */
  colour(wx: number, wy: number, share: number, calm = false): Rgb {
    const f = this.feature(wx, wy, calm);
    const pal = SEA_PALETTES[this.style === "c" ? "wavelet" : "swell"];
    const key = FEATURE_KEYS[f] ?? "base";
    const a = pal.shallow[key];
    if (share <= 0) return a;
    const b = pal.deep[key];
    if (share >= 1) return b;
    return [
      a[0] + (b[0] - a[0]) * share,
      a[1] + (b[1] - a[1]) * share,
      a[2] + (b[2] - a[2]) * share,
    ];
  }
}

// ------------------------------------------------------------ crest glints

/** Candidate B's glints: light running along a crest. */
export const CREST_GLINT = {
  /** One cycle, ms. */
  periodMs: 2600,
  /** Share of crests lit in a cycle. */
  lit: 0.6,
  /** A crest this long or longer may glint. */
  minLen: 7,
  /** Share of the cycle the light takes to run along the crest. */
  run: 0.6,
  dim: "rgba(226, 243, 255, 0.55)",
  bright: "rgba(255, 255, 255, 0.9)",
} as const;

/** A crest that may glint: its pixels, world px. */
export interface CrestGlint {
  readonly points: readonly (readonly [number, number])[];
  /** Phase in [0, 1). */
  readonly phase: number;
  readonly seed: number;
}

/**
 * The crests whose middle lies in water cell (cx, cy) and that may glint
 * (before the shore and body checks).
 */
export function cellCrestGlints(
  style: SeaStyle,
  cx: number,
  cy: number,
  calm = false,
): CrestGlint[] {
  const waves = wavesOf(style);
  const out: CrestGlint[] = [];
  const x0 = cx * CELL;
  const y0 = cy * CELL;
  const r0 = Math.floor(y0 / waves.row) - 1;
  const r1 = Math.floor((y0 + CELL) / waves.row) + 1;
  for (let r = r0; r <= r1; r += 1) {
    const shift = rowShift(waves, r);
    const q0 = Math.floor((x0 + shift) / waves.slot) - 1;
    const q1 = Math.floor((x0 + CELL + shift) / waves.slot) + 1;
    for (let q = q0; q <= q1; q += 1) {
      const c = crestAt(style, r, q, calm);
      if (c === null || c.len < CREST_GLINT.minLen) continue;
      const mid = c.x + (c.len >> 1);
      const midY = c.ys[c.len >> 1] ?? 0;
      if (mid < x0 || mid >= x0 + CELL || midY < y0 || midY >= y0 + CELL)
        continue;
      out.push({
        points: c.ys.map((y, k) => [c.x + k, y] as const),
        phase: ((c.seed >>> 4) & 0xffff) / 65536,
        seed: c.seed,
      });
    }
  }
  return out;
}

/**
 * Which points of a crest glint are lit at time `t` (ms): the light runs
 * along the crest from its left end, a bright head with a dim tail, in a
 * cycle when a hash lets it. Indexes into `points`: [bright, dim].
 */
export function crestGlintLit(
  glint: CrestGlint,
  t: number,
): [readonly number[], readonly number[]] {
  const { periodMs, lit, run } = CREST_GLINT;
  const u = t / periodMs + glint.phase;
  const cycle = Math.floor(u);
  if (hashUnit(glint.seed | 0, cycle, 0x5e7) >= lit) return [[], []];
  const k = (u - cycle) / run;
  if (k >= 1) return [[], []];
  const n = glint.points.length;
  const head = Math.floor(k * (n + 3)) - 1;
  const bright: number[] = [];
  const dim: number[] = [];
  for (const i of [head, head - 1]) if (i >= 0 && i < n) bright.push(i);
  for (const i of [head + 1, head - 2, head - 3])
    if (i >= 0 && i < n) dim.push(i);
  return [bright, dim];
}
