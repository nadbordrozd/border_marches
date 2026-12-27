#!/usr/bin/env node
// The turned heroes on map ground (bead border_marches-bzc.290): one row per
// recipe of the set hero-turns, or per hero as the game draws it, clockwise
// from south-east, each at native size and x3, as the map seats them: the
// feet on one ground line, the ground shadow under them.
//
//   node art/review/hero-turns.mjs takes <out.png> [recipe id]...   takes to review (raw or masters); rejected ones crossed
//   node art/review/hero-turns.mjs game <out.png> [hero key]...     the files the game loads
//   node art/review/hero-turns.mjs measure                          the feet of the game's files, as src/assets/hero-turns.ts lists them
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../../tools/art/lib/common.mjs";
import { drawText } from "../../tools/art/lib/font.mjs";
import { blank, composite, crop, decodePng, encodePng, fillRect, parseColour, scaleNearest } from "../../tools/art/lib/png.mjs";
import { DIRECTIONS, directionsFrom } from "../../tools/art/lib/pixellab.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const cfg = loadConfig();
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const png = (file) => decodePng(fs.readFileSync(file));
const ORDER = directionsFrom("south-east");

/** contactY, foot and base extents: UnitFeet of src/assets/manifest.ts. */
function measure({ width, height, data }) {
  const opaque = (x, y) => data[(y * width + x) * 4 + 3] > 0;
  let contactY = height;
  while (contactY > 0 && ![...Array(width).keys()].some((x) => opaque(x, contactY - 1))) contactY -= 1;
  const extent = (rows) => {
    let l = width;
    let r = 0;
    for (let y = Math.max(0, contactY - rows); y < contactY; y += 1)
      for (let x = 0; x < width; x += 1)
        if (opaque(x, y)) {
          l = Math.min(l, x);
          r = Math.max(r, x + 1);
        }
    return [l, r];
  };
  return [contactY, ...extent(4), ...extent(14)];
}

const gameFile = (key, direction) => path.join(root, "public/assets/units", direction === "south-east" ? `${key}.png` : `turned/${key}-${direction}.png`);

function gameRows(keys) {
  const dir = path.join(root, "public/assets/units/turned");
  const all = [...new Set(fs.readdirSync(dir).map((f) => f.replace(new RegExp(`-(${[...DIRECTIONS].sort((a, b) => b.length - a.length).join("|")})\\.png$`), "")))].sort();
  return (keys.length ? keys : all).map((key) => ({ label: key, sprites: ORDER.map((d) => ({ note: d, raster: png(gameFile(key, d)) })) }));
}

function takeRows(ids) {
  const records = read("art/sets/hero-turns/records.json");
  const verdictFile = "art/sets/hero-turns/verdicts.json";
  const verdicts = fs.existsSync(path.join(root, verdictFile)) ? read(verdictFile) : {};
  return (ids.length ? ids : Object.keys(records)).map((id) => ({
    label: id,
    sprites: ORDER.map((d) => {
      const n = records[id].candidates.findIndex((c) => c.direction === d);
      const file = [path.join(cfg.dataDir, "masters/hero-turns", `${id}-${n}.png`), path.join(cfg.rawDir, "hero-turns", records[id].candidates[n].file)].find((f) => fs.existsSync(f));
      const verdict = verdicts[`${id}#${n}`]?.verdict;
      return { note: `${n} ${d}`, raster: png(file), rejected: verdict === "REJECTED" };
    }),
  }));
}

const INK = parseColour("#101114");
const RED = parseColour("#d01818");
const GROUND = ["grass", "snow", "wasteland", "sand"];

function sheet(out, rows) {
  const w = Math.max(...rows.flatMap((r) => r.sprites.map((s) => s.raster.width)));
  const h = Math.max(...rows.flatMap((r) => r.sprites.map((s) => s.raster.height)));
  const cellW = w * 3 + 8;
  const rowH = h * 4 + 34;
  const sheetRaster = blank(cellW * 8, rowH * rows.length, parseColour("#8f949b"));
  rows.forEach((row, r) => {
    const top = r * rowH;
    const ground = png(path.join(root, `public/assets/terrain/grounds/${GROUND[r % GROUND.length]}.png`));
    for (let y = 12; y < rowH - 2; y += ground.height)
      for (let x = 0; x < sheetRaster.width; x += ground.width) composite(sheetRaster, crop(ground, 0, 0, ground.width, Math.min(ground.height, rowH - 2 - y)), x, top + y);
    const base = measure(row.sprites[0].raster)[0];
    row.sprites.forEach((s, k) => {
      const x = k * cellW + 4;
      const drop = base - measure(s.raster)[0];
      composite(sheetRaster, s.raster, x + w, top + 14 + drop);
      composite(sheetRaster, scaleNearest(s.raster, 3), x, top + 20 + h + drop * 3);
      drawText(sheetRaster, k === 0 ? `${row.label} ${s.note}` : s.note, x, top + 2, INK);
      if (s.rejected) fillRect(sheetRaster, x, top + 16, w * 3, 4, RED);
    });
  });
  fs.writeFileSync(path.resolve(out), encodePng(sheetRaster));
  console.log(`wrote ${out} (${rows.length} row(s))`);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "takes") sheet(rest[0], takeRows(rest.slice(1)));
else if (command === "game") sheet(rest[0], gameRows(rest.slice(1)));
else if (command === "measure") {
  for (const { label, sprites } of gameRows([])) {
    console.log(`  "${label}": {`);
    for (const s of sprites.slice(1)) console.log(`    ${/-/.test(s.note) ? `"${s.note}"` : s.note}: [${measure(s.raster).join(", ")}],`);
    console.log("  },");
  }
} else console.log("usage: node art/review/hero-turns.mjs takes <out.png> [id]... | game <out.png> [key]... | measure");
