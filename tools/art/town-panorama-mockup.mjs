#!/usr/bin/env node
// Composited mock-ups of the town panorama (bead border_marches-bzc.265):
// the faction's empty panorama with the sprites of a set of built
// buildings drawn at their slots, back to front, exactly as the town
// screen composes them (src/assets/town-panorama.ts panoramaScene).
//
//   node tools/art/town-panorama-mockup.mjs [--out <dir>] [--faction humans] [--scale 2]
//
// Writes <stage>.png (native) and <stage>-x<scale>.png for the stages
// "empty" (nothing built), "start" (the start buildings), "mid" (a mid-game
// town) and "full" (everything), plus "growth.png": the guild, the keep
// and the hall at each stage side by side on the panorama's ground.
// Reads only files under public/; no network.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { blank, composite, crop, decodePng, encodePng, scaleNearest } from "./lib/png.mjs";
import { panoramaLayout, panoramaScene, stageKey } from "../../src/assets/town-panorama.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback;
};
const faction = flag("faction", "humans");
const scale = Number(flag("scale", "2"));
const out = path.resolve(flag("out", path.join(ROOT, ".orchestration/screens/bzc265/mockups")));

const layout = panoramaLayout(faction);
if (layout === undefined) throw new Error(`no panorama layout for ${faction}`);

/** The file under public/ of an asset key the scene uses. */
function fileOf(key) {
  const pano = new RegExp(`^panorama-${faction}-(.+)$`).exec(key);
  if (pano !== null) return `assets/towns/panorama/${faction}/${pano[1]}.png`;
  const building = new RegExp(`^building-${faction}-(.+)$`).exec(key);
  if (building !== null) return `assets/towns/buildings/${faction}/${building[1]}.png`;
  return `assets/units/${key}.png`;
}

const cache = new Map();
function load(key) {
  if (!cache.has(key)) cache.set(key, decodePng(fs.readFileSync(path.join(ROOT, "public", fileOf(key)))));
  return cache.get(key);
}

/** The sprite cut to its opaque box, so its bottom row stands on the anchor. */
function trimmed(raster) {
  let minX = raster.width, minY = raster.height, maxX = -1, maxY = -1;
  for (let y = 0; y < raster.height; y += 1)
    for (let x = 0; x < raster.width; x += 1)
      if (raster.data[(y * raster.width + x) * 4 + 3] > 0) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
  return maxX < 0 ? raster : crop(raster, minX, minY, maxX - minX + 1, maxY - minY + 1);
}

function compose(built) {
  const canvas = decodePng(fs.readFileSync(path.join(ROOT, "public", fileOf(`panorama-${faction}-panorama`))));
  // As the town screen places them (src/ui/town-panorama.ts): a 64 px
  // town-screen sprite stands 2 px above its canvas foot.
  for (const piece of panoramaScene(layout, built)) {
    const sprite = load(piece.key);
    const lift = piece.key.startsWith("building-") ? 2 : 0;
    composite(canvas, sprite, Math.round(piece.x - sprite.width / 2), piece.y - sprite.height + lift);
  }
  return canvas;
}

const all = layout.slots.flatMap((s) => s.stages.map((st) => st.building));
const STAGES = {
  empty: [],
  start: ["village-hall", "tavern", "squires-hall"],
  mid: [
    "village-hall", "town-hall", "tavern", "squires-hall", "archery-range", "butts",
    "fort-1", "fort-2", "barracks", "marketplace", "magic-guild-1", "magic-guild-2",
  ],
  full: all,
};

fs.mkdirSync(out, { recursive: true });
for (const [stage, built] of Object.entries(STAGES)) {
  const raster = compose(built);
  fs.writeFileSync(path.join(out, `${stage}.png`), encodePng(raster));
  fs.writeFileSync(path.join(out, `${stage}-x${scale}.png`), encodePng(scaleNearest(raster, scale)));
  console.log(`${stage}: ${built.length} building(s) -> ${path.join(out, `${stage}-x${scale}.png`)}`);
}

// Growth: each family's stages side by side on a strip of the panorama's ground.
const families = layout.slots.filter((s) => s.stages.length > 1);
const strips = families.map((slot) => {
  const sprites = slot.stages.map((st) =>
    trimmed(load(stageKey(faction, st))),
  );
  const width = sprites.reduce((w, s) => w + s.width + 12, 12);
  const height = Math.max(...sprites.map((s) => s.height)) + 16;
  const pano = load(`panorama-${faction}-panorama`);
  const strip = blank(width, height);
  for (let x = 0; x < width; x += pano.width) composite(strip, crop(pano, 0, pano.height - height, Math.min(pano.width, width - x), height), x, 0);
  let left = 12;
  for (const s of sprites) {
    composite(strip, s, left, height - 8 - s.height);
    left += s.width + 12;
  }
  return strip;
});
const growth = blank(Math.max(...strips.map((s) => s.width)), strips.reduce((h, s) => h + s.height + 4, 0), [30, 33, 38, 255]);
let top = 0;
for (const s of strips) {
  composite(growth, s, 0, top);
  top += s.height + 4;
}
fs.writeFileSync(path.join(out, `growth-x${scale}.png`), encodePng(scaleNearest(growth, scale)));
console.log(`growth: ${families.map((f) => f.id).join(", ")} -> ${path.join(out, `growth-x${scale}.png`)}`);
