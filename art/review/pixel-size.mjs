#!/usr/bin/env node
// Effective pixel size of a raster (bead border_marches-bzc.179). PixelLab
// sometimes draws a take at a lower logical resolution and enlarges it inside
// the requested canvas (2x, or a fractional factor such as 7/3), so the
// sprite's "pixels" are bigger than the map's. Sprites are drawn 1:1, so the
// defect is in the art itself, and this finds it from the pixels.
//
// In art drawn on the canvas's own grid, colour edges fall on any column and
// row. In enlarged art they fall on a lattice of the enlargement's period.
// For each candidate period p the edge positions x are wrapped onto a circle
// of circumference p; `strength` is the length of their mean vector: near 0
// for native art, near 1 for an exact enlargement (a fractional factor with
// its rounding reads 0.5 to 0.8).
//
//   node art/review/pixel-size.mjs [png|directory ...]   (default: public/assets)
//
// Prints every raster that reads as enlarged; --all prints every raster.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { decodePng } from "../../tools/art/lib/png.mjs";

/** Thresholds of {@link pixelSize}'s verdict. */
export const PIXEL_SIZE = {
  /** Lattice strength from which a raster counts as enlarged (both axes). */
  strength: 0.4,
  /** Fewer colour edges than this on an axis: too little to judge. */
  minEdges: 60,
  /** Summed RGB difference from which two neighbours are an edge. */
  edge: 24,
};

/** Columns (axis "x") or rows (axis "y") where the colour changes. */
function edgePositions(raster, axis) {
  const { width: w, height: h, data: d } = raster;
  const out = [];
  const [long, across] = axis === "x" ? [w, h] : [h, w];
  for (let j = 0; j < across; j += 1)
    for (let i = 1; i < long; i += 1) {
      const a = (axis === "x" ? j * w + i - 1 : (i - 1) * w + j) * 4;
      const b = (axis === "x" ? j * w + i : i * w + j) * 4;
      const solidA = d[a + 3] >= 128;
      const solidB = d[b + 3] >= 128;
      if (!solidA && !solidB) continue;
      if (
        solidA !== solidB ||
        Math.abs(d[a] - d[b]) +
          Math.abs(d[a + 1] - d[b + 1]) +
          Math.abs(d[a + 2] - d[b + 2]) >
          PIXEL_SIZE.edge
      )
        out.push(i);
    }
  return out;
}

/**
 * The strongest lattice of the positions with a period of 2 to 4 pixels.
 * (Periods below 2 alias to these: 7/4 is 7/3 seen from the other side.)
 */
function lattice(positions) {
  const counts = new Map();
  for (const p of positions) counts.set(p, (counts.get(p) ?? 0) + 1);
  let best = { period: 1, strength: 0 };
  for (let step = 0; step <= 400; step += 1) {
    const period = 2 + step / 200;
    let c = 0;
    let s = 0;
    for (const [at, n] of counts) {
      c += n * Math.cos((2 * Math.PI * at) / period);
      s += n * Math.sin((2 * Math.PI * at) / period);
    }
    const strength = Math.hypot(c, s) / positions.length;
    if (strength > best.strength) best = { period, strength };
  }
  return best;
}

/**
 * The effective pixel size of a decoded raster: `size` is 1 for art drawn on
 * its own grid, else the enlargement's period (the weaker axis must still
 * show it); `strength` is that weaker axis's lattice strength.
 */
export function pixelSize(raster) {
  const xs = edgePositions(raster, "x");
  const ys = edgePositions(raster, "y");
  if (xs.length < PIXEL_SIZE.minEdges || ys.length < PIXEL_SIZE.minEdges)
    return { size: 1, strength: 0, judged: false };
  const x = lattice(xs);
  const y = lattice(ys);
  const weak = x.strength < y.strength ? x : y;
  const enlarged = weak.strength >= PIXEL_SIZE.strength;
  return {
    size: enlarged ? Math.round(weak.period * 100) / 100 : 1,
    strength: weak.strength,
    judged: true,
  };
}

/** {@link pixelSize} of a PNG file. */
export function pixelSizeOfFile(file) {
  return pixelSize(decodePng(fs.readFileSync(file)));
}

/** Every PNG under a file or directory, sorted. */
export function pngFiles(at) {
  if (!fs.statSync(at).isDirectory()) return at.endsWith(".png") ? [at] : [];
  return fs
    .readdirSync(at)
    .sort()
    .flatMap((name) => pngFiles(path.join(at, name)));
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const roots = args.filter((a) => a !== "--all");
  if (roots.length === 0) roots.push("public/assets");
  const files = roots.flatMap(pngFiles);
  let found = 0;
  for (const file of files) {
    const r = decodePng(fs.readFileSync(file));
    const m = pixelSize(r);
    if (m.size > 1) found += 1;
    if (all || m.size > 1)
      process.stdout.write(
        `${file} ${r.width}x${r.height} pixel=${m.size} strength=${m.strength.toFixed(2)}${m.judged ? "" : " (too few edges)"}\n`,
      );
  }
  process.stdout.write(`${found} of ${files.length} rasters read as enlarged\n`);
}
