#!/usr/bin/env node
// The style image of the Deepforge's painted land (bead border_marches-bzc.280):
// art/refs/town-panorama/painted-style.png recoloured to a snowy blue dusk, its
// brushwork untouched, so PixelLab may take the palette as well as the detail
// from it (with color_palette off the land came back as flat as the sketch).
//
//   node tools/art/town-cold-style.mjs    -> art/refs/town-panorama/dwarves/style.png
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng, parseColour } from "./lib/png.mjs";

const REFS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../art/refs/town-panorama");
const ramp = (stops) => {
  const at = stops.map(([t, c]) => [t, parseColour(c)]);
  return (v) => {
    const i = Math.max(1, at.findIndex(([t]) => t >= v));
    const [a, ca] = at[i - 1], [b, cb] = at[i];
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return [0, 1, 2].map((n) => Math.round(ca[n] + (cb[n] - ca[n]) * k));
  };
};
const SNOW = ramp([[0, "#101a33"], [0.18, "#22385a"], [0.32, "#48659a"], [0.48, "#89a1cf"], [0.62, "#bfd0ec"], [1, "#f4f8ff"]]);
const EARTH = ramp([[0, "#1d1a22"], [0.3, "#4d423f"], [0.55, "#85725f"], [0.75, "#b19a80"], [1, "#e9dcc8"]]);
const ROCK = ramp([[0, "#161d38"], [0.3, "#3c4767"], [0.55, "#7584a8"], [0.8, "#b6c4e0"], [1, "#f4f8ff"]]);
const SKY = ramp([[0, "#1c2a55"], [0.4, "#3a4f86"], [0.62, "#6f7db0"], [0.8, "#b793ad"], [0.92, "#eab196"], [1, "#ffdcb0"]]);

const img = decodePng(fs.readFileSync(path.join(REFS, "painted-style.png")));
const { width: W, height: H, data } = img;
for (let y = 0; y < H; y += 1)
  for (let x = 0; x < W; x += 1) {
    const i = (y * W + x) * 4;
    const [r, g, b] = data.subarray(i, i + 3);
    const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const grass = g >= r * 0.93 && g > b * 1.15;
    const sky = y < 60 || (y < 95 && x < 280 && lum > 0.55) || (!grass && lum > 0.42 && y < (x > 440 || x < 312 ? 100 : 68));
    const flowers = r > b * 1.3 && lum >= (y < 165 && x < 340 ? 0.5 : 0.66);
    const earth = r > g * 1.12 && r > b * 1.35 && !flowers;
    const cliff = y > 60 && y < 155 && x > 265 && x < 560;
    // The sky's yellow glow is its brightest part: darken the sky towards the top.
    const c = sky ? SKY(lum * (0.42 + (y / 95) * 0.62)) : grass || flowers ? SNOW(Math.min(1, lum * 1.12)) : earth && !cliff ? EARTH(lum) : ROCK(lum);
    data.set(c, i);
  }
fs.writeFileSync(path.join(REFS, "dwarves", "style.png"), encodePng(img));
