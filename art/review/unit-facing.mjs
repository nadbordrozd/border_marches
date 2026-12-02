#!/usr/bin/env node
// Battle facing review (bead border_marches-bzc.232, ART_DIRECTION.md
// section 8): every creature's battle sprite, and every hero class's mounted
// sprite, faces right; the battle mirrors a stack that faces left. Whether a
// picture faces right takes an eye, so the table art/review/unit-facing.json
// records, per sprite, the facing someone saw on the sheet and the pixel hash
// of the file they saw. tests/assets/unit-facing.test.ts fails when a sprite
// changes or a creature has no entry, until it is looked at again here.
//
//   node art/review/unit-facing.mjs sheet <out.png>       every table sprite: as drawn (the attacker) and mirrored (the defender), x2
//   node art/review/unit-facing.mjs check                 list sprites whose pixels changed since they were recorded
//   node art/review/unit-facing.mjs record <key>... [--facing right|left|front]
//                                                         after looking at the sheet: record the current pixels
//
// A sprite found facing left is fixed at its source (a flipX step in its
// set's outputs, then bake), never by recording "left".
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drawText, textWidth } from "../../tools/art/lib/font.mjs";
import { blank, checker, composite, decodePng, encodePng, flipX, parseColour, pixelSha256, scaleNearest } from "../../tools/art/lib/png.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tableFile = path.join(root, "art/review/unit-facing.json");
const spriteFile = (key) => path.join(root, "public/assets/units", `${key}.png`);

function readTable() {
  return JSON.parse(fs.readFileSync(tableFile, "utf8"));
}

function writeTable(table) {
  const sprites = Object.fromEntries(Object.entries(table.sprites).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(tableFile, `${JSON.stringify({ ...table, sprites }, null, 2)}\n`);
}

function pixels(key) {
  return pixelSha256(decodePng(fs.readFileSync(spriteFile(key))));
}

function changed(table) {
  return Object.entries(table.sprites)
    .filter(([key, e]) => !fs.existsSync(spriteFile(key)) || pixels(key) !== e.pixels)
    .map(([key]) => key);
}

const INK = parseColour("#101114");
const RED = parseColour("#8b0d0d");
const SHEET_BG = parseColour("#8f949b");
const CHECK = [parseColour("#f2f2f2"), parseColour("#d9dbe0")];

function sheet(out) {
  if (!out?.endsWith(".png")) throw new Error("sheet wants an output .png path");
  const table = readTable();
  const stale = new Set(changed(table));
  const keys = Object.keys(table.sprites);
  const scale = 2;
  const cellW = 2 * 88 * scale + 12;
  const cellH = 104 * scale + 22;
  const cols = 6;
  const pad = 8;
  const rows = Math.ceil(keys.length / cols);
  const raster = blank(pad + cols * (cellW + pad), pad + rows * (cellH + pad), SHEET_BG);
  keys.forEach((key, i) => {
    const x = pad + (i % cols) * (cellW + pad);
    const y = pad + Math.floor(i / cols) * (cellH + pad);
    const entry = table.sprites[key];
    const label = `${key} ${entry.facing}${stale.has(key) ? " CHANGED" : ""}`;
    drawText(raster, label.slice(0, Math.floor(cellW / 6)), x, y, stale.has(key) ? RED : INK);
    if (!fs.existsSync(spriteFile(key))) return;
    const sprite = decodePng(fs.readFileSync(spriteFile(key)));
    const big = scaleNearest(sprite, scale);
    const flipped = scaleNearest(flipX(sprite), scale);
    // As drawn (the attacker, facing right), then mirrored (the defender).
    const half = (cellW - 4) / 2;
    for (const [n, img] of [big, flipped].entries()) {
      const bx = x + n * (half + 4);
      composite(raster, checker(half, cellH - 12, ...CHECK), bx, y + 10);
      composite(raster, img, bx + Math.floor((half - img.width) / 2), y + 10 + (cellH - 12 - img.height));
    }
    drawText(raster, ">", x + half - textWidth(">") - 2, y + 12, INK);
    drawText(raster, "<", x + half + 6, y + 12, INK);
  });
  fs.writeFileSync(path.resolve(out), encodePng(raster));
  console.log(`wrote ${out}: ${keys.length} sprite(s), as drawn then mirrored; ${stale.size} changed since recorded`);
}

function check() {
  const table = readTable();
  const stale = changed(table);
  for (const key of stale) console.log(`CHANGED ${key}: look at it on the sheet, then record it`);
  const wrong = Object.entries(table.sprites).filter(([, e]) => e.facing !== "right");
  for (const [key, e] of wrong) console.log(`FACING ${key} is recorded as ${e.facing}: fix it at its source`);
  console.log(`${Object.keys(table.sprites).length} sprite(s), ${stale.length} changed, ${wrong.length} not facing right`);
  if (stale.length || wrong.length) process.exit(1);
}

function record(args) {
  const at = args.indexOf("--facing");
  const facing = at >= 0 ? args[at + 1] : "right";
  if (!["right", "left", "front"].includes(facing)) throw new Error(`--facing wants right, left or front, not ${facing}`);
  const keys = args.filter((_, i) => at < 0 || (i !== at && i !== at + 1));
  if (keys.length === 0) throw new Error("record wants sprite keys");
  const table = readTable();
  for (const key of keys) {
    if (!fs.existsSync(spriteFile(key))) throw new Error(`no sprite public/assets/units/${key}.png`);
    table.sprites[key] = { facing, pixels: pixels(key) };
    console.log(`recorded ${key}: ${facing}`);
  }
  writeTable(table);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "sheet") sheet(rest[0]);
else if (command === "check") check();
else if (command === "record") record(rest);
else {
  console.error("usage: unit-facing.mjs sheet <out.png> | check | record <key>... [--facing right|left|front]");
  process.exit(1);
}
