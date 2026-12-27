#!/usr/bin/env node
// The Restless land's second reference (bead border_marches-bzc.282). The first
// take from the plain sketch (land-d) had the right sky, moon, trees and bridge,
// but kept the sketch's flat rock, grass, plots and water. PixelLab copies the
// surfaces it is shown, so this lays painted ones over that take: the cliffs,
// grass and earth of the finished golden lands, recoloured to the night, and
// dark water with broken moonlight. The next take repaints the whole.
//
//   node tools/art/town-collage.mjs    -> art/refs/town-panorama/undead/collage.png
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./lib/png.mjs";
import { LIGHTS } from "./lib/town-light.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file) => decodePng(fs.readFileSync(path.join(ROOT, file)));
const land = read("art/masters/town-painted-undead/land-d-0.png");
const gold = read("art/refs/town-panorama/painted-style.png");
const realm = read("public/assets/towns/panorama/humans/panorama.png");
const { width: W, height: H } = land;
const night = LIGHTS.undead;

const hash = (x, y, s) => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const noise = (x, y, s) => {
  const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y);
  return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v;
};
const rgb = (img, x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
const lum = ([r, g, b]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
const hex = (c) => [...c].map((v) => v.toString(16).padStart(2, "0")).join("");
const isGrass = ([r, g, b]) => g >= r * 0.93 && g > b * 1.15;

// ---- what each pixel of the take is, by its few flat colours
const KIND = {};
const name = (kind, colours) => colours.split(" ").forEach((c) => (KIND[c] = kind));
name("grass", "31565b 416f6a 1e3647 223e4c 264651 365e60");
name("earth", "836e7e 69566a");
name("rim", "33293f");
name("water", "34356b 958dbd 292251 a2a1c9");
name("rock", "6d5f94 8379aa a2a1c9 9690b1 4d4a78 493e6d 262348 2d2b50 18123a 403b5a 5c5878 a9a9d4 44416b 292251");
name("paving", "9690b1 5c5878 6c6c88 a9a9d4 7e8298");
const RIDGE = (x, y) => y > 66 && y < 218 && x > (y < 150 ? 442 : 424);
const RIVER = (x, y) => y > 98 && x > 45 && x < 228;
const SQUARE = (x, y) => Math.hypot((x - 396) / 56, (y - 239) / 19) < 1;
const kind = (x, y) => {
  if (x < 0 || y < 100 || x >= W || y >= H) return null;
  if (SQUARE(x, y)) return "square";
  const c = hex(rgb(land, x, y));
  if (RIVER(x, y) && ["34356b", "958dbd", "a2a1c9", "a9a9d4", "9690b1"].includes(c)) return "water";
  const k = KIND[c] ?? null;
  if (["4c7382", "466b87", "4e7b94", "3e5b78"].includes(c) && x < 482) return null; // mist
  if (k === "grass" || k === "earth" || k === "rim") return k;
  // The take's crystal ridge, its spires and the ground behind them, all but the edge tree.
  if (y >= 104 && RIDGE(x, y) && !(x > 690 && y > 196)) return "rock";
  if (y >= 104 && x > 482 && y < 150) return "rock";
  return null;
};

// ---- detail lifted from the painted pictures: a patch's light minus its own mean
const patches = (img, rects, ok) => {
  const all = rects.map(([x, y, w, h]) => {
    let sum = 0, n = 0;
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) { const c = rgb(img, x + i, y + j); if (ok(c)) { sum += lum(c); n += 1; } }
    return { img, x, y, w, h, mean: sum / n, ok };
  });
  return (px, py, seed) => {
    // Blocks of 26 x 14 px, their edges ragged, each from another place of the patches.
    const jx = px + (noise(px / 5, py / 3, seed) - 0.5) * 18, jy = py + (noise(px / 5, py / 3, seed + 1) - 0.5) * 12;
    const bx = Math.floor(jx / 26), by = Math.floor(jy / 14);
    const p = all[Math.floor(hash(bx, by, seed + 2) * all.length)];
    const ox = Math.floor(hash(bx, by, seed + 3) * p.w), oy = Math.floor(hash(bx, by, seed + 4) * p.h);
    const c = rgb(p.img, p.x + ((px + ox) % p.w), p.y + ((py + oy) % p.h));
    return p.ok(c) ? lum(c) - p.mean : 0;
  };
};
const grassAt = patches(realm, [[330, 262, 60, 60], [440, 262, 90, 24], [220, 250, 90, 32], [165, 170, 90, 40], [590, 180, 60, 24]], isGrass);
const earthAt = patches(gold, [[165, 252, 70, 34], [485, 208, 60, 20]], (c) => !isGrass(c) && lum(c) < 0.7);

const out = { width: W, height: H, data: new Uint8Array(land.data) };
const put = (x, y, c) => {
  if (x >= 0 && y >= 0 && x < W && y < H) out.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
};
const grass = (x, y) => {
  const broad = noise(x / 60, y / 22, 11) * 0.7 + noise(x / 18, y / 9, 12) * 0.3;
  const far = Math.max(0, 1 - (y - 100) / 60);
  return night.grass(0.4 + (broad - 0.5) * 0.3 + far * 0.03 + grassAt(x, y, 20) * 1.05);
};
for (let y = 0; y < H; y += 1)
  for (let x = 0; x < W; x += 1) {
    const k = kind(x, y);
    if (k === "grass" || k === "rock") put(x, y, grass(x, y));
    else if (k === "earth") put(x, y, night.earth(0.42 + (noise(x / 30, y / 12, 31) - 0.5) * 0.12 + earthAt(x, y, 30) * 0.8));
    else if (k === "rim") put(x, y, hash(x >> 1, y >> 1, 40) > 0.5 ? grass(x, y) : night.earth(0.2 + hash(x, y, 41) * 0.12));
    else if (k === "water") {
      // Long ripples; the moon's path glitters down the middle of the stream.
      const ripple = noise(x / 11, y / 1.7, 50) * 0.6 + noise(x / 4, y / 1.2, 51) * 0.4;
      const glint = ripple > 0.66 && hash(x >> 3, y, 52) > 0.45;
      put(x, y, night.water(glint ? 0.62 + (ripple - 0.66) * 2 : 0.14 + ripple * 0.3));
    } else if (k === "square") {
      // Worn flagstones of many sizes.
      let a = 9, b = 9, who = 0;
      const u = x / 9, v = y / 5;
      for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) {
        const cx = Math.floor(u) + i, cy = Math.floor(v) + j;
        const d = Math.hypot(u - cx - 0.15 - hash(cx, cy, 60) * 0.7, v - cy - 0.15 - hash(cx, cy, 61) * 0.7);
        if (d < a) { b = a; a = d; who = hash(cx, cy, 62); } else if (d < b) b = d;
      }
      put(x, y, b - a < 0.13 ? night.rock(0.2) : night.rock(0.5 + who * 0.14 - a * 0.12 + (hash(x, y, 63) - 0.5) * 0.06));
    }
  }

// ---- the cliffs: [picture, mask polygon in it, offset to the land, lift]
const inside = (x, y, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
// Sky, mountains and firs where the take's spires stood, from beside them.
for (const [from, poly] of [[36, [[440, 106], [452, 94], [462, 98], [469, 80], [478, 90], [488, 106]]], [-50, [[742, 106], [754, 96], [762, 62], [772, 62], [W, 80], [W, 106]]]])
  for (let y = 60; y < 104; y += 1) for (let x = 436; x < W; x += 1) if (inside(x + 0.5, y + 0.5, poly)) put(x, y, rgb(land, x + from, y));
const stamp = (img, poly, dx, dy, lift) => {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += 1)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) {
      if (!inside(x + 0.5, y + 0.5, poly)) continue;
      const c = rgb(img, x, y), [X, Y] = [x + dx, y + dy];
      const k = kind(X, Y);
      if (k === "earth" || k === "square") continue;
      put(X, Y, isGrass(c) && lum(c) < 0.55 ? night.grass(lum(c) * 0.95) : night.rock(lum(c) * lift));
    }
};
stamp(realm, [[303, 112], [330, 116], [372, 128], [410, 131], [414, 160], [410, 186], [372, 190], [330, 180], [287, 172], [292, 150]], 383, 36, 0.95);
stamp(gold, [[262, 138], [283, 122], [300, 100], [312, 68], [330, 74], [360, 82], [364, 90], [410, 98], [440, 95], [478, 100], [482, 104], [505, 114], [546, 121], [540, 143], [510, 150], [480, 151], [460, 145], [440, 141], [402, 150], [360, 154], [340, 151], [300, 146]], 162, 62, 1.12);

fs.writeFileSync(path.join(ROOT, "art/refs/town-panorama/undead/collage.png"), encodePng(out));
console.log("wrote art/refs/town-panorama/undead/collage.png");
