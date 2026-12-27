#!/usr/bin/env node
// Strips of frames of a painted town's moving parts (bead
// border_marches-bzc.283): motion is judged from frames, not from one still.
// Draws the same pixels as the town screen (src/assets/panorama-life.ts).
//
//   node tools/art/town-life-strip.mjs --faction humans --crop 540,280,240,70
//        [--from 100] [--step 4] [--frames 8] [--scale 3] [--columns 2]
//        [--town start|full|coastal] [--without <building>,...] [--out strip.png]
//
// A frame is 1/7 s: a step of 4 over 8 frames shows about 4 seconds. The
// crop is in land pixels (all of the land when left out). Reads only files
// under public/; no network.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { blank, composite, crop, decodePng, encodePng, scaleNearest } from "./lib/png.mjs";
import { castShadows, SHADOW_RGB } from "../../src/assets/panorama-shadow.ts";
import { landLayers, livingSprite, smokeLayer } from "../../src/assets/panorama-life.ts";
import { PANORAMA_ASSETS, panoramaLayout, panoramaScene } from "../../src/assets/town-panorama.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback;
};
const faction = flag("faction", "humans");
const layout = panoramaLayout(faction);
if (layout?.life === undefined) throw new Error(`no moving parts for ${faction}`);
const [from, step, frames, scale, columns] = [
  ["from", 100],
  ["step", 4],
  ["frames", 8],
  ["scale", 3],
  ["columns", 2],
].map(([name, fallback]) => Number(flag(name, fallback)));
const town = flag("town", "coastal");
const without = flag("without", "").split(",");
const out = path.resolve(flag("out", path.join(ROOT, ".orchestration", "screens", "town-life", `${faction}.png`)));

const load = (key) => {
  const asset = PANORAMA_ASSETS.find((a) => a.key === key);
  if (asset === undefined) throw new Error(`no panorama file for ${key}`);
  return decodePng(fs.readFileSync(path.join(ROOT, "public", asset.path)));
};
const pixels = (r) => ({ w: r.width, h: r.height, data: r.data });

const built =
  town === "start"
    ? ["village-hall", "tavern"]
    : layout.slots.flatMap((s) => s.stages.map((st) => st.building)).filter((b) => !without.includes(b));
const land = load(`panorama-${faction}-panorama`);
const placed = panoramaScene(layout, built, { coastal: town === "coastal" }).map((piece) => {
  const sprite = load(piece.key);
  const name = piece.key.slice(`panorama-${faction}-`.length);
  return {
    sprite,
    left: Math.round(piece.x - sprite.width / 2),
    top: piece.y - sprite.height,
    smoke: smokeLayer(layout.life, name),
    living: livingSprite(layout.life, name, pixels(sprite)),
  };
});
const shade = castShadows(land.width, land.height, placed.map(({ sprite, left, top }) => ({ left, top, w: sprite.width, h: sprite.height })));
const moving = landLayers(layout.life, pixels(land), (x, y) => shade[y * land.width + x] > 40);
const dark = layout.shadow ?? SHADOW_RGB;
for (let i = 0; i < shade.length; i += 1)
  for (let k = 0; k < 3; k += 1) land.data[i * 4 + k] = Math.round(land.data[i * 4 + k] + ((dark[k] - land.data[i * 4 + k]) * shade[i]) / 255);

function lay(canvas, layer, tick, dx = 0, dy = 0) {
  layer.draw(tick, (x, y, w, colour, alpha) => {
    const rgb = parseInt(colour.slice(1), 16);
    const row = layer.box[1] + dy + y;
    for (let col = layer.box[0] + dx + x; col < layer.box[0] + dx + x + w; col += 1) {
      if (row < 0 || col < 0 || row >= canvas.height || col >= canvas.width) continue;
      const i = (row * canvas.width + col) * 4;
      for (let k = 0; k < 3; k += 1) canvas.data[i + k] = Math.round(canvas.data[i + k] * (1 - alpha) + ((rgb >> (16 - 8 * k)) & 255) * alpha);
    }
  });
}

function frame(tick) {
  const canvas = { ...land, data: new Uint8Array(land.data) };
  for (const layer of moving) lay(canvas, layer, tick);
  for (const p of placed) {
    const data = p.living?.frame(tick);
    if (data != null) p.shown = { ...p.sprite, data };
    composite(canvas, p.shown ?? p.sprite, p.left, p.top);
    if (p.smoke !== null) lay(canvas, p.smoke, tick, p.left, p.top);
  }
  return canvas;
}

const [x, y, w, h] = flag("crop", `0,0,${land.width},${land.height}`).split(",").map(Number);
const gap = 4;
const rows = Math.ceil(frames / columns);
const strip = blank(columns * (w * scale + gap) - gap, rows * (h * scale + gap) - gap, [255, 255, 255, 255]);
for (let i = 0; i < frames; i += 1) {
  const shot = scaleNearest(crop(frame(from + i * step), x, y, w, h), scale);
  composite(strip, shot, (i % columns) * (w * scale + gap), Math.floor(i / columns) * (h * scale + gap));
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, encodePng(strip));
console.log(`${out} (${strip.width} x ${strip.height}, frames ${from} to ${from + (frames - 1) * step})`);
