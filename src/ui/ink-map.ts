/**
 * Land drawn in ink on parchment, in torn pieces (bead bzc.325.2): the
 * pictures of the treasure map. The land is the game's own drawing of it
 * (MapView.drawLand); here its pixels become brown ink with a thin wash of
 * the ground's colour, and each piece gets its own torn edge. Pure pixel
 * work, one art pixel to a pixel (tests/ui/treasure-map.test.ts).
 */
import { hashUnit } from "../render/map/hash.ts";

type Rgb = readonly [number, number, number];

/** The sheet's own parchment, a little lighter where the ink is. */
const PAPER: Rgb = [226, 196, 140];
const INK: Rgb = [58, 34, 18];
/** The bright fibres along a tear. */
const FIBRE: Rgb = [250, 232, 190];

/** How much of a pixel's blue goes onto the paper, by channel. */
const WATER: Rgb = [-0.22, 0.05, 0.5];

/** Pixels over which the land's own brightness is evened out. */
const EVEN = 20;

/** The mean of `v` over a square of `r` pixels each way, at every pixel. */
function boxMean(
  v: Float32Array,
  w: number,
  h: number,
  r: number,
): Float32Array {
  const pass = (
    from: Float32Array,
    n: number,
    lines: number,
    step: number,
    jump: number,
  ): Float32Array => {
    const out = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) {
      const at = (i: number): number =>
        from[l * jump + Math.min(n - 1, Math.max(0, i)) * step] ?? 0;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        out[l * jump + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    return out;
  };
  return pass(pass(v, w, h, 1, w), h, w, w, 1);
}

/**
 * RGBA pixels of land as an ink drawing: what is darker than the land
 * round it is ink, the rest is paper, faintly washed with the land's hue.
 * A see-through pixel (off the map) stays see-through. `sheet` is the colour
 * of the paper it is drawn on, `wash` how much of the hue it keeps.
 */
export function inkLand(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  { sheet = PAPER, wash = 0.42 }: { sheet?: Rgb; wash?: number } = {},
): Uint8ClampedArray<ArrayBuffer> {
  const light = new Float32Array(w * h);
  for (let i = 0; i < light.length; i++)
    light[i] =
      (0.3 * (rgba[i * 4] ?? 0) +
        0.59 * (rgba[i * 4 + 1] ?? 0) +
        0.11 * (rgba[i * 4 + 2] ?? 0)) /
      255;
  const even = boxMean(boxMean(light, w, h, EVEN), w, h, EVEN);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < light.length; i++) {
    const l = light[i] ?? 0;
    const mean = even[i] ?? 0;
    const step = l - mean;
    // Six strengths of ink, so it looks laid on with a pen, not faded.
    const dark = Math.max(0, -step * 2.7) + Math.max(0, 0.17 - l) * 2.4;
    const ink = Math.round(Math.min(0.94, dark) * 6) / 6;
    const lift = 0.86 + 0.26 * Math.min(0.55, mean) + Math.max(0, step) * 0.5;
    // Water stays blue on the yellow paper.
    const blue = Math.max(0, (rgba[i * 4 + 2] ?? 0) - (rgba[i * 4] ?? 0));
    for (let c = 0; c < 3; c++) {
      const hue = (rgba[i * 4 + c] ?? 0) - l * 255;
      const paper =
        (sheet[c] ?? 0) * Math.min(1.08, lift) +
        hue * wash +
        blue * (WATER[c] ?? 0);
      out[i * 4 + c] = paper + ((INK[c] ?? 0) - paper) * ink;
    }
    out[i * 4 + 3] = (rgba[i * 4 + 3] ?? 0) < 128 ? 0 : 255;
  }
  return out;
}

/**
 * RGBA pixels of a building as a pen drawing on `sheet`: a firm outline, its
 * shades in six strengths of ink, and `wash` (0 to 1) of its own colours.
 * `faint` thins the ink of what is still far off.
 */
export function inkSprite(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  sheet: Rgb,
  { wash, faint = false }: { readonly wash: number; readonly faint?: boolean },
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(w * h * 4);
  const solid = (x: number, y: number): boolean =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < h &&
    (rgba[(y * w + x) * 4 + 3] ?? 0) >= 128;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4;
      const own = [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0] as const;
      const l = (0.3 * own[0] + 0.59 * own[1] + 0.11 * own[2]) / 255;
      const rim =
        !solid(x - 1, y) ||
        !solid(x + 1, y) ||
        !solid(x, y - 1) ||
        !solid(x, y + 1);
      const shade = Math.round(Math.max(0, 0.92 - l * 1.5) * 6) / 6;
      const ink = (rim ? 0.95 : shade * 0.8) * (faint ? 0.5 : 1);
      for (let c = 0; c < 3; c++) {
        const drawn = (sheet[c] ?? 0) + ((INK[c] ?? 0) - (sheet[c] ?? 0)) * ink;
        out[i + c] = drawn + ((own[c] ?? 0) - drawn) * wash;
      }
      out[i + 3] = 255;
    }
  return out;
}

/** Lets a drawing run out unevenly into the paper, `deep` pixels from its edge. */
export function fadeOut(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  deep: number,
): void {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (edge >= deep) continue;
      const here = edge / deep + noise(x, y, 17, 5) * 0.3 - 0.12;
      // Five strengths, as the ink has steps too.
      const part = Math.round(Math.min(1, Math.max(0, here)) * 5) / 5;
      const i = (y * w + x) * 4 + 3;
      rgba[i] = (rgba[i] ?? 0) * part;
    }
}

/** The torn map: `n` x `n` cells of `cell` px, `pad` px of room round it. */
export interface TornGrid {
  readonly n: number;
  readonly cell: number;
  readonly pad: number;
  /** Pixels per side: n * cell + 2 * pad. */
  readonly side: number;
  /** Which cell's piece each pixel is on, or -1 (none). */
  readonly owner: Int16Array;
}

/** Smooth noise in [-1, 1] with bumps `size` px wide. */
function noise(x: number, y: number, size: number, salt: number): number {
  const gx = Math.floor(x / size);
  const gy = Math.floor(y / size);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const fx = ease(x / size - gx);
  const fy = ease(y / size - gy);
  const at = (dx: number, dy: number): number =>
    hashUnit(gx + dx, gy + dy, salt);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx;
  const low = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return (top + (low - top) * fy) * 2 - 1;
}

/** Tears the grid along its cells' edges, ragged but fitting. */
export function tornGrid(
  n: number,
  cell: number,
  pad: number,
  salt: number,
): TornGrid {
  const side = n * cell + 2 * pad;
  const owner = new Int16Array(side * side).fill(-1);
  const shift = (x: number, y: number, s: number): number =>
    noise(x, y, 23, s) * 8 + noise(x, y, 7, s + 1) * 3 + noise(x, y, 2, s + 2);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const cx = Math.floor((x - pad + shift(x, y, salt)) / cell);
      const cy = Math.floor((y - pad + shift(x, y, salt + 10)) / cell);
      if (cx >= 0 && cy >= 0 && cx < n && cy < n)
        owner[y * side + x] = cy * n + cx;
    }
  return { n, cell, pad, side, owner };
}

/**
 * The pieces `shown` (cell indices, each with the number of its share) as
 * RGBA pixels of the whole grid: ink land inside, bright fibres along the
 * torn edges, a thin crease where two finds meet. `box`: only this part of
 * the grid is worked out, the rest stays empty.
 */
export function tornPieces(
  grid: TornGrid,
  land: Uint8ClampedArray,
  shown: ReadonlyMap<number, number>,
  box = { x: 0, y: 0, w: grid.side, h: grid.side },
): Uint8ClampedArray<ArrayBuffer> {
  const { side, pad, owner } = grid;
  const inner = side - 2 * pad;
  const out = new Uint8ClampedArray(side * side * 4);
  const share = new Int16Array(side * side).fill(-1);
  for (let i = 0; i < owner.length; i++)
    share[i] = shown.get(owner[i] ?? -1) ?? -1;
  const clamp = (v: number): number => Math.min(inner - 1, Math.max(0, v));
  for (let y = box.y; y < box.y + box.h; y++)
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = y * side + x;
      const mine = share[i] ?? -1;
      if (mine < 0) continue;
      const at = (dx: number, dy: number): number =>
        x + dx < 0 || y + dy < 0 || x + dx >= side || y + dy >= side
          ? -1
          : (share[i + dy * side + dx] ?? -1);
      const from = (clamp(y - pad) * inner + clamp(x - pad)) * 4;
      if ((land[from + 3] ?? 0) === 0) continue;
      const open = (d: number): boolean =>
        at(d, 0) < 0 || at(-d, 0) < 0 || at(0, d) < 0 || at(0, -d) < 0;
      const fibre = open(1) ? 1 : open(2) ? 0.55 : 0;
      const crease = at(1, 0) !== mine || at(0, 1) !== mine;
      for (let c = 0; c < 3; c++) {
        const v = land[from + c] ?? 0;
        out[i * 4 + c] =
          fibre > 0 ? v + ((FIBRE[c] ?? 0) - v) * fibre : crease ? v * 0.8 : v;
      }
      out[i * 4 + 3] = 255;
    }
  return out;
}

/** The cells side by side in groups: each falls into place as one scrap. */
export function scraps(cells: readonly number[], n: number): number[][] {
  const left = new Set(cells);
  const out: number[][] = [];
  for (const first of cells) {
    if (!left.delete(first)) continue;
    const group = [first];
    for (const c of group)
      for (const [near, joined] of [
        [c - 1, c % n > 0],
        [c + 1, c % n < n - 1],
        [c - n, true],
        [c + n, true],
      ] as const)
        if (joined && left.delete(near)) group.push(near);
    out.push(group);
  }
  return out;
}
