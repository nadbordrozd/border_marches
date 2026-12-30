#!/usr/bin/env node
/* global console, process */
// Painted screens put together from accepted masters (bead
// border_marches-bzc.322.1; docs/art/classes/ui.md). A PixelLab picture is at
// most 512 x 512 pixels' worth, a screen is larger, and its parts have to sit
// on exact pixels: a layout, art/ui/<name>.json, cuts pieces out of masters
// and sets them side by side, 1:1. Nothing is scaled or turned.
//
//   node tools/art/painted-ui.mjs bake [<name>...] [--raw]   writes public/assets/ui/...
//   node tools/art/painted-ui.mjs validate                   the files are what the layouts give
//                                                            (also run by studio-art.mjs validate)
//
// --raw reads a piece that is not accepted yet from the raw takes (to try a
// layout out); such a file does not validate.
//
// A layout: { "size": [w, h], "background": "#hex"?, "output": "public/...webp",
//             "pieces": { name: piece }, "layers": [layer] }
// A piece:  { "from": "<set>/<id>#<n>", "cols": [span...], "rows": [span...],
//             "tone": [r, g, b]?, "round": true?, "clear": ["#hex"...]?, "within": [[x, y, w, h]...]? }
//   A span is [a, b) of the master, or [a, b, n]: that stretch repeated until
//   it is n long (forth and back, so a grain or a shine has no jump); the
//   spans follow one another. No spans: the whole side. "tone" multiplies the
//   colours, "round" cuts an ellipse out, "clear" makes those colours, and
//   any within 24 of one, transparent where they touch the piece's edge (only
//   inside the "within" boxes, when there are any).
// A layer:  { "piece": name, "at": [x, y], "grid": [nx, ny, dx, dy]? }
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig, readJson, writeFileAtomic } from "./lib/common.mjs";
import { blank, composite, decodePng, encodePng, parseColour, pixelSha256 } from "./lib/png.mjs";
import { decodeWebpLossless } from "./lib/webp.mjs";

const cfg = loadConfig();
const LAYOUTS = path.join(cfg.dataDir, "ui");

/** The source columns (or rows) of a list of spans, one per output pixel. */
export function spanPixels(spans, side) {
  if (spans === undefined) return Array.from({ length: side }, (_, i) => i);
  return spans.flatMap(([a, b, n = b - a]) => {
    const w = b - a;
    if (w < 1 || a < 0 || b > side) throw new Error(`span [${a}, ${b}] is outside 0..${side}`);
    return Array.from({ length: n }, (_, i) => {
      const k = Math.floor(i / w);
      return k % 2 === 0 ? a + (i % w) : b - 1 - (i % w);
    });
  });
}

/** One piece cut out of its master. */
export function cutPiece(src, piece) {
  const xs = spanPixels(piece.cols, src.width);
  const ys = spanPixels(piece.rows, src.height);
  const out = blank(xs.length, ys.length);
  const [r, g, b] = piece.tone ?? [1, 1, 1];
  const cx = (xs.length - 1) / 2;
  const cy = (ys.length - 1) / 2;
  ys.forEach((sy, y) =>
    xs.forEach((sx, x) => {
      if (piece.round && ((x - cx) / (cx + 0.5)) ** 2 + ((y - cy) / (cy + 0.5)) ** 2 > 1) return;
      const s = (sy * src.width + sx) * 4;
      const d = (y * xs.length + x) * 4;
      out.data[d] = Math.min(255, Math.round(src.data[s] * r));
      out.data[d + 1] = Math.min(255, Math.round(src.data[s + 1] * g));
      out.data[d + 2] = Math.min(255, Math.round(src.data[s + 2] * b));
      out.data[d + 3] = src.data[s + 3];
    }),
  );
  if (piece.clear !== undefined) clearEdge(out, piece.clear.map(parseColour), piece.within);
  return out;
}

/** Makes `colours` transparent, from the raster's edge inwards. */
function clearEdge(raster, colours, within) {
  const { width: w, height: h, data } = raster;
  const like = (i) => data[i * 4 + 3] > 0 && colours.some((c) => [0, 1, 2].every((k) => Math.abs(data[i * 4 + k] - c[k]) <= 24));
  const inside = (x, y) => within === undefined || within.some(([bx, by, bw, bh]) => x >= bx && x < bx + bw && y >= by && y < by + bh);
  const queue = [];
  for (let x = 0; x < w; x++) queue.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y++) queue.push([0, y], [w - 1, y]);
  while (queue.length > 0) {
    const [x, y] = queue.pop();
    if (x < 0 || y < 0 || x >= w || y >= h || !inside(x, y) || !like(y * w + x)) continue;
    data.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 4);
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
}

function master(from, raw) {
  const m = /^([^/]+)\/([^#]+)#(\d+)$/.exec(from);
  if (m === null) throw new Error(`"${from}" is not <set>/<id>#<n>`);
  const name = path.join(m[1], `${m[2]}-${m[3]}.png`);
  const files = [path.join(cfg.dataDir, "masters", name), ...(raw ? [path.join(cfg.rawDir, name)] : [])];
  const file = files.find((f) => fs.existsSync(f));
  if (file === undefined) throw new Error(`${from} is not an accepted master`);
  return decodePng(fs.readFileSync(file));
}

/** The whole picture of a layout. */
function paint(layout, raw = false) {
  const sources = new Map();
  const cut = new Map();
  const pieceOf = (name) => {
    if (!cut.has(name)) {
      const piece = layout.pieces[name];
      if (piece === undefined) throw new Error(`no piece "${name}"`);
      if (!sources.has(piece.from)) sources.set(piece.from, master(piece.from, raw));
      cut.set(name, cutPiece(sources.get(piece.from), piece));
    }
    return cut.get(name);
  };
  const out = blank(...layout.size, layout.background === undefined ? [0, 0, 0, 0] : parseColour(layout.background));
  for (const layer of layout.layers) {
    const piece = pieceOf(layer.piece);
    const [nx, ny, dx, dy] = layer.grid ?? [1, 1, 0, 0];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) composite(out, piece, layer.at[0] + i * dx, layer.at[1] + j * dy);
  }
  return out;
}

function encode(raster) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "painted-ui-"));
  try {
    const from = path.join(dir, "in.png");
    const to = path.join(dir, "out.webp");
    fs.writeFileSync(from, encodePng(raster));
    execFileSync("cwebp", ["-quiet", "-lossless", "-z", "6", "-metadata", "none", from, "-o", to]);
    return fs.readFileSync(to);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const names = () => fs.readdirSync(LAYOUTS).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();

function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const raw = process.argv.includes("--raw");
  const command = args.shift();
  if (command !== "bake" && command !== "validate") throw new Error("painted-ui.mjs bake [<name>...] [--raw] | validate");
  let files = 0;
  for (const name of args.length > 0 ? args : names()) {
    const list = [readJson(path.join(LAYOUTS, `${name}.json`))].flat();
    for (const layout of list) {
      const file = path.join(cfg.root, layout.output);
      const raster = paint(layout, raw);
      const same = fs.existsSync(file) && pixelSha256(decodeWebpLossless(fs.readFileSync(file))) === pixelSha256(raster);
      files += 1;
      if (same) continue;
      if (command === "validate") throw new Error(`${layout.output} is not what art/ui/${name}.json gives: node tools/art/painted-ui.mjs bake ${name}`);
      writeFileAtomic(file, encode(raster));
      console.log(`wrote ${layout.output} ${raster.width}x${raster.height} ${fs.statSync(file).size} bytes`);
    }
  }
  console.log(`painted-ui: ${files} file(s) ${command === "bake" ? "baked" : "verified"}`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
