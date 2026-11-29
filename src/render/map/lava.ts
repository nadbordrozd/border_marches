/**
 * Lava on the adventure map (bead bzc.183, docs/art/classes/grounds.md
 * "Lava lakes and streams"), drawn in code and painted with the ground
 * (ground.ts). This is the pure part.
 *
 * It must look hot and never like orange water, so nothing here is a flat
 * tint of the water look:
 *
 * - THE SURFACE is one tileable skin ({@link lavaTexture}) that changes with
 *   a slow heat field: dark cooling crust in uneven plates with dull red
 *   seams, red plates split by orange ones where it is warmer, and open
 *   swirling melt with rafts of crust where it is hottest;
 * - THE POOL ({@link lavaDepth}) is a pit: its far (north) wall of dark rock
 *   shows above the melt, a white-hot line where they meet, a broken black
 *   crust all round, and its light falls on the ground beyond;
 * - A STREAM runs along a stream's line (stream.ts): a yellow-hot thread
 *   with red edges and drifting flecks of crust, black banks and a glow;
 * - a road crosses on a little STONE bridge.
 *
 * Glowing pixels carry a pulse group from {@link LAVA_GROUP} up, so the
 * magma pulse of the volcanic ground (terrain-motion.ts) breathes over them
 * too, and stands still with the rest of the terrain motion.
 */
import { CELL_PX } from "../../assets/manifest";
import { fbm, bayer, valueNoise } from "./ground-noise";
import { hash4, hashUnit } from "./hash";
import { BRIDGE, LAVA_HALF, bridgeAt, streamDistance } from "./stream";
import type { Bridge, StreamSegment } from "./stream";

const CELL = CELL_PX;

type Rgb = readonly [number, number, number];

/** Pulse groups of lava pixels are this plus 0, 1 or 2. */
export const LAVA_GROUP = 4;

export const LAVA_LOOK = {
  /** Side of the tileable surface, px, and the pitch of its plates. */
  texture: 480,
  plate: 30,
  /** Height of the far wall of a pool, px. */
  wall: 12,
  /** Width of the black crust round a pool, px (ragged). */
  crust: 7,
  /** How far beyond the crust a pool's light falls, and how strongly. */
  glow: 22,
  glowAlpha: 0.42,
  glowColour: [255, 84, 18] as Rgb,
  /** Width of a stream's crust bank, and the reach of its glow beyond it. */
  bank: 4,
  streamGlow: 13,
  streamGlowAlpha: 0.38,
} as const;

/** The light running down a lava stream (slower than water's). */
export const LAVA_FLOW = {
  speed: 9,
  colour: "rgba(255, 240, 160, 0.9)",
} as const;

/** Furthest a lava stream colours a pixel from its line, world px. */
export const LAVA_REACH =
  LAVA_HALF.mouth + 1 + LAVA_LOOK.bank + LAVA_LOOK.streamGlow;

const COLOURS = {
  core: [255, 216, 82] as Rgb,
  seamHot: [255, 170, 32] as Rgb,
  seam: [246, 112, 12] as Rgb,
  seamCool: [226, 76, 10] as Rgb,
  edge: [206, 54, 8] as Rgb,
  edgeCool: [148, 36, 12] as Rgb,
  // Open melt, darkest first.
  melt: [
    [208, 52, 6],
    [234, 80, 8],
    [250, 116, 14],
    [255, 160, 28],
  ] as readonly Rgb[],
  // Warm plates, then the cold crust.
  warm: [
    [138, 30, 12],
    [170, 40, 10],
    [198, 52, 8],
  ] as readonly Rgb[],
  crust: [
    [70, 22, 22],
    [94, 28, 20],
    [120, 34, 16],
  ] as readonly Rgb[],
  rock: [44, 26, 26] as Rgb,
  rockDark: [24, 14, 16] as Rgb,
  rockLit: [80, 52, 46] as Rgb,
  lip: [176, 68, 30] as Rgb,
  // The far wall, top to bottom: rock, then rock lit by the melt below.
  wall: [
    [122, 76, 60],
    [104, 46, 32],
    [172, 62, 18],
  ] as readonly Rgb[],
} as const;

/** The tileable lava surface. */
export interface LavaTexture {
  readonly size: number;
  /** RGB, three bytes a pixel. */
  readonly data: Uint8ClampedArray;
  /** 1 on the burning heart of a seam. */
  readonly hot: Uint8Array;
}

/** Value noise that repeats every `size` px (lattice `spacing`). */
function tiled(
  x: number,
  y: number,
  spacing: number,
  size: number,
  salt: number,
): number {
  const n = size / spacing;
  const fx = x / spacing;
  const fy = y / spacing;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const ux = tx * tx * (3 - 2 * tx);
  const uy = ty * ty * (3 - 2 * ty);
  const at = (i: number, j: number): number =>
    hashUnit(((i % n) + n) % n, ((j % n) + n) % n, salt);
  const top = at(x0, y0) * (1 - ux) + at(x0 + 1, y0) * ux;
  const bottom = at(x0, y0 + 1) * (1 - ux) + at(x0 + 1, y0 + 1) * ux;
  return top * (1 - uy) + bottom * uy;
}

let textureMemo: LavaTexture | undefined;

/**
 * The lava surface, built once: a warped, strongly jittered Voronoi of
 * plates on a torus, many of its edges healed so that the plates differ in
 * size, under a slow heat field that says what is crust, what is cracked
 * and what is open melt.
 */
export function lavaTexture(): LavaTexture {
  if (textureMemo !== undefined) return textureMemo;
  const size = LAVA_LOOK.texture;
  const pitch = LAVA_LOOK.plate;
  const cells = size / pitch;
  const sites = new Float32Array(cells * cells * 2);
  for (let j = 0; j < cells; j += 1)
    for (let i = 0; i < cells; i += 1) {
      const k = (j * cells + i) * 2;
      sites[k] = (i + 1.05 * hashUnit(i, j, 0x1a7a)) * pitch;
      sites[k + 1] = (j + 1.05 * hashUnit(i, j, 0x1a7b)) * pitch;
    }
  const data = new Uint8ClampedArray(size * size * 3);
  const hot = new Uint8Array(size * size);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const px =
        x +
        22 * (tiled(x, y, 40, size, 0x11) - 0.5) +
        7 * (tiled(x, y, 10, size, 0x12) - 0.5);
      const py =
        y +
        22 * (tiled(x, y, 40, size, 0x13) - 0.5) +
        7 * (tiled(x, y, 10, size, 0x14) - 0.5);
      const ci = Math.floor(px / pitch);
      const cj = Math.floor(py / pitch);
      let first = Infinity;
      let second = Infinity;
      let plate = 0;
      let other = 0;
      for (let dj = -2; dj <= 2; dj += 1)
        for (let di = -2; di <= 2; di += 1) {
          const i = (((ci + di) % cells) + cells) % cells;
          const j = (((cj + dj) % cells) + cells) % cells;
          const k = (j * cells + i) * 2;
          const qx = (sites[k] ?? 0) + (ci + di - i) * pitch;
          const qy = (sites[k + 1] ?? 0) + (cj + dj - j) * pitch;
          const d = Math.hypot(px - qx, py - qy);
          if (d < first) {
            second = first;
            other = plate;
            first = d;
            plate = j * cells + i;
          } else if (d < second) {
            second = d;
            other = j * cells + i;
          }
        }
      const heat =
        0.68 * tiled(px, py, 96, size, 0x21) +
        0.32 * tiled(px, py, 48, size, 0x22);
      // A healed edge: two plates grown into one.
      const healed =
        hashUnit(Math.min(plate, other), Math.max(plate, other), 0x1a7d) <
        (heat < 0.42 ? 0.4 : 0.2);
      const edge = healed ? pitch : second - first;
      const own = hashUnit(plate, 7, 0x1a7c);
      const mottle =
        0.65 * tiled(x, y, 8, size, 0x23) + 0.35 * tiled(x, y, 4, size, 0x24);
      // Mottled plates, in slow lighter and darker patches.
      const lean = mottle + 0.5 * (tiled(x, y, 24, size, 0x25) - 0.5);
      const shade = lean < 0.4 ? 0 : lean < 0.68 ? 1 : 2;
      const o = y * size + x;
      let c: Rgb;
      if (heat > 0.61) {
        // Open melt: slow darker and brighter patches, a few thin ribbons
        // of white heat, and floes of crust ringed with fire.
        const wx = x + 36 * (tiled(x, y, 48, size, 0x31) - 0.5);
        const wy = y + 36 * (tiled(x, y, 48, size, 0x32) - 0.5);
        const fold =
          0.75 * tiled(wx, wy, 40, size, 0x33) +
          0.25 * tiled(wx, wy, 10, size, 0x34);
        const floe =
          0.68 * tiled(wx, wy, 24, size, 0x35) +
          0.32 * tiled(px, py, 8, size, 0x36);
        let level = fold < 0.4 ? 0 : fold > 0.66 ? 2 : 1;
        if (Math.abs(fold - 0.52) < 0.017) level = 2;
        if (Math.abs(fold - 0.74) < 0.025) level = 3;
        c = COLOURS.melt[level] ?? COLOURS.seam;
        if (level >= 2) hot[o] = 1;
        if (floe > 0.69) {
          c =
            (floe > 0.75 ? COLOURS.crust : COLOURS.warm)[shade] ?? COLOURS.rock;
          hot[o] = 0;
        } else if (floe > 0.655) {
          c = COLOURS.seamHot;
          hot[o] = 1;
        }
      } else {
        const cool = heat < 0.42;
        const warm = !cool && own + (heat - 0.5) * 3 > 0.5;
        const gape = cool ? 1.9 : 2.2 + 13 * Math.max(0, heat - 0.5);
        if (edge < gape * 0.5) {
          c = cool
            ? COLOURS.seamCool
            : heat > 0.55
              ? COLOURS.core
              : COLOURS.seamHot;
          if (!cool) hot[o] = 1;
        } else if (edge < gape) c = cool ? COLOURS.edge : COLOURS.seam;
        else if (edge < gape + 2.4) c = cool ? COLOURS.edgeCool : COLOURS.edge;
        else {
          const ramp = warm ? COLOURS.warm : COLOURS.crust;
          c = ramp[shade] ?? COLOURS.rock;
          // Sparks winking through the crust.
          if (hash4(x >> 1, y >> 1, 0x5a, 0x1a) % 331 === 0) c = COLOURS.seam;
        }
      }
      data[o * 3] = c[0];
      data[o * 3 + 1] = c[1];
      data[o * 3 + 2] = c[2];
    }
  textureMemo = { size, data, hot };
  return textureMemo;
}

/** The lava lakes of a map as the painter reads them. */
export interface LavaPools {
  readonly width: number;
  readonly height: number;
  /** 1 on a lava cell. */
  readonly mask: Uint8Array;
}

/**
 * Signed distance (px, roughly) of world pixel (wx, wy) from the shore of
 * the lava lakes: positive in the melt. The shore follows the contour of a
 * smooth field over the lava cells, broken by noise, so a lake has a shape
 * of its own and no cell corners.
 */
export function lavaDepth(pools: LavaPools, wx: number, wy: number): number {
  const { width, height, mask } = pools;
  const px = wx + 0.5;
  const py = wy + 0.5;
  const fx = (px - CELL / 2) / CELL;
  const fy = (py - CELL / 2) / CELL;
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fy);
  const tx = fx - i0;
  const ty = fy - j0;
  const at = (i: number, j: number): number =>
    mask[
      Math.min(height - 1, Math.max(0, j)) * width +
        Math.min(width - 1, Math.max(0, i))
    ] ?? 0;
  const a = at(i0, j0);
  const b = at(i0 + 1, j0);
  const c = at(i0, j0 + 1);
  const d = at(i0 + 1, j0 + 1);
  if (a + b + c + d === 0) return -CELL;
  if (a + b + c + d === 4) return CELL;
  const top = a + (b - a) * tx;
  const bottom = c + (d - c) * tx;
  const f = top + (bottom - top) * ty;
  const gx = ((b - a) * (1 - ty) + (d - c) * ty) / CELL;
  const gy = (bottom - top) / CELL;
  const level = 0.47 + 0.34 * (fbm(wx, wy, 34, 0x1a90, 2) - 0.5);
  const signed = (f - level) / Math.max(1 / CELL, Math.hypot(gx, gy));
  return Math.max(-CELL, Math.min(CELL, signed));
}

const paint = (out: Uint8ClampedArray, o: number, c: Rgb, alpha = 1): void => {
  if (alpha >= 1) {
    out[o] = c[0];
    out[o + 1] = c[1];
    out[o + 2] = c[2];
  } else {
    out[o] = (out[o] ?? 0) + (c[0] - (out[o] ?? 0)) * alpha;
    out[o + 1] = (out[o + 1] ?? 0) + (c[1] - (out[o + 1] ?? 0)) * alpha;
    out[o + 2] = (out[o + 2] ?? 0) + (c[2] - (out[o + 2] ?? 0)) * alpha;
  }
  out[o + 3] = 255;
};

/** The pulse group of a glowing pixel: patches of about a third of a cell. */
const pulseOf = (wx: number, wy: number): number =>
  LAVA_GROUP + (hash4(wx >> 5, wy >> 5, 0x9a, 0x1a) % 3);

/**
 * A broken black rock of the shores: little irregular stones with dark
 * joints, lit at the lower left (where the sun is).
 */
function crustRock(wx: number, wy: number): Rgb {
  const n = valueNoise(wx, wy, 5, 0x1a22);
  const lit = n - valueNoise(wx + 2, wy - 2, 5, 0x1a22);
  if (n < 0.34) return COLOURS.rockDark;
  return lit > 0.17 ? COLOURS.rockLit : COLOURS.rock;
}

/** The colour of the melt of a lake at (wx, wy); marks its pulse. */
function melt(
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  hot: Uint8Array | undefined,
): void {
  const tex = lavaTexture();
  const n = tex.size;
  const s = (((wy % n) + n) % n) * n + (((wx % n) + n) % n);
  out[o] = tex.data[s * 3] ?? 0;
  out[o + 1] = tex.data[s * 3 + 1] ?? 0;
  out[o + 2] = tex.data[s * 3 + 2] ?? 0;
  out[o + 3] = 255;
  if (hot !== undefined) hot[o >> 2] = tex.hot[s] === 1 ? pulseOf(wx, wy) : 0;
}

/** The colour of a lava stream `depth` px inside its edge. */
function thread(
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  depth: number,
  hot: Uint8Array | undefined,
): void {
  let c: Rgb;
  let glows = false;
  // Uneven flecks of crust, here and there.
  const fleck = fbm(wx, wy, 11, 0x1af1, 2);
  if (depth < 1.6) c = COLOURS.edgeCool;
  else if (depth > 2.4 && fleck > 0.72)
    c = fleck > 0.77 ? (COLOURS.crust[2] ?? COLOURS.rock) : COLOURS.edge;
  else if (depth < 3.4) c = COLOURS.edge;
  else {
    const n = fbm(wx, wy, 15, 0x1af2, 2) + 0.022 * (depth - 6);
    c = n > 0.63 ? COLOURS.core : n > 0.5 ? COLOURS.seamHot : COLOURS.seam;
    glows = n > 0.5;
  }
  paint(out, o, c);
  if (hot !== undefined) hot[o >> 2] = glows ? pulseOf(wx, wy) : 0;
}

/** Light thrown on the ground: `k` is 1 at the source, 0 at its reach. */
function light(
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  k: number,
  strength: number,
): void {
  if (k <= 0) return;
  // Four flat steps with a dithered edge (pixel art, never a gradient).
  const step = Math.round(Math.min(1, k) * 4 + bayer(wx, wy) * 0.9) / 4;
  if (step <= 0) return;
  paint(out, o, LAVA_LOOK.glowColour, strength * step);
}

/** The melt of a pool at depth >= 0: the far wall, the hot rim, the skin. */
function poolInside(
  pools: LavaPools,
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  depth: number,
  hot: Uint8Array | undefined,
): void {
  const { wall } = LAVA_LOOK;
  if (lavaDepth(pools, wx, wy - wall - 2) < 0) {
    // The far shore is above: how far below it are we?
    const third = wall / 3;
    const k =
      lavaDepth(pools, wx, wy - third) < 0
        ? 0
        : lavaDepth(pools, wx, wy - 2 * third) < 0
          ? 1
          : lavaDepth(pools, wx, wy - wall) < 0
            ? 2
            : 3;
    if (k < 3) {
      // Upright cracks and buttresses down the rock face.
      const column = hash4((wx + ((wy >> 2) & 1)) >> 2, 0x33, 7, 0x1a) % 6;
      paint(out, o, COLOURS.wall[k] ?? COLOURS.rock);
      if (column === 0) paint(out, o, COLOURS.rockDark, 0.6);
      else if (column === 1) paint(out, o, COLOURS.rockLit, 0.4);
      if (hot !== undefined) hot[o >> 2] = 0;
      return;
    }
    // White heat where the melt laps the wall.
    const lap = valueNoise(wx, wy, 13, 0x1a93) > 0.45;
    paint(out, o, lap ? COLOURS.core : COLOURS.seamHot);
    if (hot !== undefined) hot[o >> 2] = pulseOf(wx, wy);
    return;
  }
  if (depth < 3.4) {
    // The rim runs hot in stretches, not all the way round.
    const n = valueNoise(wx, wy, 15, 0x1a91);
    paint(
      out,
      o,
      n > 0.62 ? COLOURS.seamHot : n > 0.4 ? COLOURS.seam : COLOURS.edge,
    );
    if (hot !== undefined) hot[o >> 2] = n > 0.62 ? pulseOf(wx, wy) : 0;
    return;
  }
  melt(out, o, wx, wy, hot);
}

/**
 * Paints whatever lava shows at world pixel (wx, wy) over the ground
 * already at `out[o]`: a lake (`pools`, null where none is near) and the
 * lava streams' pieces that may reach (`flowing`). `hot` gets the pixel's
 * pulse group, 0 where lava or its crust hides the ground's own cracks.
 */
export function paintLava(
  pools: LavaPools | null,
  flowing: readonly StreamSegment[],
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  hot?: Uint8Array,
): void {
  const pool = pools === null ? -CELL : lavaDepth(pools, wx, wy);
  const stream =
    flowing.length === 0 ? Infinity : streamDistance(flowing, wx, wy);
  if (pools !== null && pool >= 0) {
    poolInside(pools, out, o, wx, wy, pool, hot);
    // A stream pours in over the rim and the wall.
    if (stream < -1.6 && (pool < 4 || lavaDepth(pools, wx, wy - 13) < 0))
      thread(out, o, wx, wy, -stream, hot);
    return;
  }
  if (stream < 0) {
    thread(out, o, wx, wy, -stream, hot);
    return;
  }
  const ragged = 3.5 * (valueNoise(wx, wy, 8, 0x1a92) - 0.5);
  if (pools !== null && pool > -(LAVA_LOOK.crust + ragged)) {
    // The near lip catches the light of the melt behind it.
    const near = lavaDepth(pools, wx, wy - 3) >= 0;
    paint(out, o, near && pool > -3.5 ? COLOURS.lip : crustRock(wx, wy));
    if (!near && pool > -1.6) paint(out, o, COLOURS.rockDark);
    if (hot !== undefined) hot[o >> 2] = 0;
    return;
  }
  if (stream < LAVA_LOOK.bank + ragged * 0.6) {
    paint(out, o, stream < 1.2 ? COLOURS.edgeCool : crustRock(wx, wy));
    if (hot !== undefined) hot[o >> 2] = 0;
    return;
  }
  const fromPool = 1 - (-pool - LAVA_LOOK.crust) / LAVA_LOOK.glow;
  const fromStream = 1 - (stream - LAVA_LOOK.bank) / LAVA_LOOK.streamGlow;
  const a = pools === null ? 0 : fromPool * LAVA_LOOK.glowAlpha;
  const b = fromStream * LAVA_LOOK.streamGlowAlpha;
  if (a >= b && a > 0) light(out, o, wx, wy, fromPool, LAVA_LOOK.glowAlpha);
  else if (b > 0) light(out, o, wx, wy, fromStream, LAVA_LOOK.streamGlowAlpha);
}

const STONE = {
  deck: [
    [162, 146, 134],
    [144, 128, 120],
  ] as readonly Rgb[],
  joint: [92, 78, 76] as Rgb,
  rail: [92, 80, 80] as Rgb,
  railLit: [176, 158, 142] as Rgb,
  under: [30, 14, 14] as Rgb,
} as const;

/** Paints the stone bridge `b` over world pixel (wx, wy) of `out`. */
export function paintStoneBridge(
  b: Bridge,
  out: Uint8ClampedArray,
  o: number,
  wx: number,
  wy: number,
  hot?: Uint8Array,
): void {
  const what = bridgeAt(b, wx, wy);
  if (what === "none") return;
  if (hot !== undefined) hot[o >> 2] = 0;
  if (what === "shadow") {
    paint(out, o, STONE.under, 0.55);
    return;
  }
  const dx = wx + 0.5 - b.x;
  const dy = wy + 0.5 - b.y;
  const along = dx * b.ux + dy * b.uy;
  const across = dy * b.ux - dx * b.uy;
  if (what === "rail") {
    // A parapet of squared stones, its top lit.
    const block = (((along + BRIDGE.length) % 9) + 9) % 9 < 1.3;
    const top = Math.abs(across) < BRIDGE.width - 1.2;
    paint(out, o, block ? STONE.joint : top ? STONE.railLit : STONE.rail);
    return;
  }
  const row = Math.floor((across + BRIDGE.width) / 6);
  const run = along + BRIDGE.length + (row % 2) * 4.5;
  const joint =
    (((across + BRIDGE.width) % 6) + 6) % 6 < 1 || ((run % 9) + 9) % 9 < 1.1;
  const shade = hash4(row, Math.floor(run / 9), 0x44, 0x1a) % 2;
  paint(out, o, joint ? STONE.joint : (STONE.deck[shade] ?? STONE.joint));
}
