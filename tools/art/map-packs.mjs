#!/usr/bin/env node
/* global console, process */
// The packed map art (bead bzc.284): the adventure map's 1,460 images as a
// few lossless WebP files, so a first load is some 20 requests and a third
// of the bytes. Everything here is derived from the PNGs under public/,
// which stay as they are; nothing is an art source.
//
//   node tools/art/map-packs.mjs pack       after any change to a map sprite,
//                                           a ground, or the list of them
//   node tools/art/map-packs.mjs validate   zero dependencies; also run by
//                                           `studio-art.mjs validate`
//
// `pack` asks the game what it draws (src/render/map/packs.ts mapPackList,
// loaded through Vite), lays the sprites of each sheet out on shelves and
// encodes sheets and ground textures with `cwebp -lossless` (libwebp:
// `brew install webp`, `apt-get install webp`). It writes
//
//   public/assets/packed/<name>.webp   the files the game loads
//   art/bake/map-packs.json            the recipe: each file's PNGs, places
//   src/assets/map-packs.json          the game's index of the same
//
// A file whose pixels are already right is kept, so its bytes (and the
// address the game asks for, which carries their hash) change only with the
// art. `validate` decodes every PNG and every packed file and compares the
// pixels (fully transparent ones count as equal), so no encoder is needed to
// check. That the recipe lists what the game draws is checked by
// tests/render/map-packs.test.ts.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig, readJson, sha256, writeFileAtomic } from "./lib/common.mjs";
import { blank, decodePng, encodePng, pixelSha256 } from "./lib/png.mjs";
import { decodeWebpLossless } from "./lib/webp.mjs";

const cfg = loadConfig();
const RECIPE = path.join(cfg.dataDir, "bake", "map-packs.json");
const INDEX = path.join(cfg.root, "src/assets/map-packs.json");
const PUBLIC = path.join(cfg.root, "public");
const OUT = "assets/packed";
const SHEET_WIDTH = 1024;

const png = (file) => decodePng(fs.readFileSync(path.join(PUBLIC, file)));

/** Places the sprites on shelves, tallest first; the same list, the same sheet. */
function layOut(sprites) {
  const sorted = [...sprites].sort((a, b) => b.h - a.h || (a.path < b.path ? -1 : 1));
  let x = 0;
  let y = 0;
  let shelf = 0;
  const placed = sorted.map((s) => {
    if (s.w > SHEET_WIDTH) throw new Error(`${s.path} is wider than a sheet`);
    if (x + s.w > SHEET_WIDTH) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    shelf = Math.max(shelf, s.h);
    const at = { key: s.key, path: s.path, x, y, w: s.w, h: s.h };
    x += s.w;
    return at;
  });
  return { width: SHEET_WIDTH, height: y + shelf, sprites: placed };
}

/** What a packed file must show. */
function derive(file) {
  if (file.source !== undefined) return png(file.source);
  const sheet = blank(file.width, file.height);
  for (const s of file.sprites) {
    const src = png(s.path);
    if (src.width !== s.w || src.height !== s.h) throw new Error(`${s.path} is ${src.width}x${src.height}, packed as ${s.w}x${s.h}`);
    for (let row = 0; row < s.h; row += 1)
      sheet.data.set(src.data.subarray(row * s.w * 4, (row + 1) * s.w * 4), ((s.y + row) * file.width + s.x) * 4);
  }
  return sheet;
}

/** The game's index of a recipe, with each file's size and hash. */
function indexOf(recipe) {
  const files = {};
  for (const [name, file] of Object.entries(recipe.files)) {
    const bytes = fs.readFileSync(path.join(PUBLIC, file.output));
    files[name] = {
      path: file.output,
      hash: sha256(bytes).slice(0, 10),
      bytes: bytes.length,
      ...(file.source === undefined ? { sprites: Object.fromEntries(file.sprites.map((s) => [s.key, [s.x, s.y, s.w, s.h]])) } : { source: file.source }),
    };
  }
  return { files };
}

/** One line per file or sprite, so a change reads well in a diff. */
const text = (value, deep) =>
  `${JSON.stringify(value, null, 1).replace(/\n\s+/g, (gap) => (gap.length - 2 >= deep ? " " : gap)).replace(/\n( *)([}\]])/g, (all, indent, end) => (indent.length >= deep - 1 && indent.length > 0 ? ` ${end}` : all))}\n`;

function encode(raster) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "map-packs-"));
  try {
    const from = path.join(dir, "in.png");
    const to = path.join(dir, "out.webp");
    fs.writeFileSync(from, encodePng(raster));
    try {
      execFileSync("cwebp", ["-quiet", "-lossless", "-z", "9", "-metadata", "none", from, "-o", to]);
    } catch (error) {
      if (error.code === "ENOENT") throw new Error("cwebp is not installed: brew install webp (or apt-get install webp)");
      throw error;
    }
    return fs.readFileSync(to);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const shows = (target, raster) => {
  try {
    return pixelSha256(decodeWebpLossless(fs.readFileSync(target))) === pixelSha256(raster);
  } catch {
    return false;
  }
};

async function pack() {
  const { runnerImport } = await import("vite");
  const { module } = await runnerImport(path.join(cfg.root, "src/render/map/packs.ts"), { root: cfg.root, configFile: false, logLevel: "error" });
  const { sheets, textures } = module.mapPackList();
  const files = {};
  for (const [name, sprites] of Object.entries(sheets)) files[name] = { output: `${OUT}/${name}.webp`, ...layOut(sprites) };
  for (const t of textures) files[t.key] = { output: `${OUT}/${t.key}.webp`, source: t.path };
  let written = 0;
  for (const file of Object.values(files)) {
    const target = path.join(PUBLIC, file.output);
    const raster = derive(file);
    if (shows(target, raster)) continue;
    const bytes = encode(raster);
    writeFileAtomic(target, bytes);
    written += 1;
    console.log(`packed public/${file.output} (${raster.width}x${raster.height}, ${bytes.length} bytes)`);
  }
  const wanted = new Set(Object.values(files).map((f) => path.basename(f.output)));
  for (const name of fs.readdirSync(path.join(PUBLIC, OUT)))
    if (!wanted.has(name)) {
      fs.rmSync(path.join(PUBLIC, OUT, name));
      console.log(`removed public/${OUT}/${name}`);
    }
  writeFileAtomic(RECIPE, text({ files }, 5));
  writeFileAtomic(INDEX, text(indexOf({ files }), 4));
  console.log(`${written} file(s) written`);
}

function validate() {
  const problems = [];
  const recipe = readJson(RECIPE);
  let sprites = 0;
  for (const file of Object.values(recipe.files)) {
    try {
      if (!shows(path.join(PUBLIC, file.output), derive(file))) problems.push(`public/${file.output} does not show its PNGs`);
      sprites += file.sprites?.length ?? 1;
    } catch (error) {
      problems.push(`public/${file.output}: ${error.message}`);
    }
  }
  try {
    if (JSON.stringify(readJson(INDEX)) !== JSON.stringify(indexOf(recipe))) problems.push("src/assets/map-packs.json is not the index of art/bake/map-packs.json");
  } catch (error) {
    problems.push(`src/assets/map-packs.json: ${error.message}`);
  }
  if (problems.length > 0) {
    for (const p of problems) console.log(`FAIL ${p}`);
    console.log(`${problems.length} problem(s): run node tools/art/map-packs.mjs pack`);
    process.exit(1);
  }
  console.log(`ok: ${Object.keys(recipe.files).length} packed map file(s) show their ${sprites} PNG(s)`);
}

const [command] = process.argv.slice(2);
if (command === "pack") await pack();
else if (command === "validate") validate();
else {
  console.log("usage: node tools/art/map-packs.mjs pack | validate");
  process.exit(command === undefined ? 0 : 1);
}
