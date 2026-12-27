#!/usr/bin/env node
// The style image of a painted land in another light than the Realm's gold
// (beads border_marches-bzc.280 and bzc.282): art/refs/town-panorama/
// painted-style.png recoloured, its brushwork untouched, so PixelLab may take
// the palette as well as the detail from it (with color_palette off the lands
// came back as flat as their sketches).
//
//   node tools/art/town-style.mjs [<faction>]   -> art/refs/town-panorama/<faction>/style.png
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./lib/png.mjs";
import { LIGHTS } from "./lib/town-light.mjs";

const REFS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../art/refs/town-panorama");
const wanted = process.argv[2];
if (wanted !== undefined && LIGHTS[wanted] === undefined) throw new Error(`no light for ${wanted}: ${Object.keys(LIGHTS).join(", ")}`);
for (const [faction, light] of Object.entries(LIGHTS)) {
  if (wanted !== undefined && faction !== wanted) continue;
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
      const water = light.water !== undefined && y > 235 && x > 400 && b >= r;
      // The sky's yellow glow is its brightest part: darken the sky towards the top.
      let c = light.rock(lum);
      if (sky) c = light.sky(lum * (0.42 + (y / 95) * 0.62));
      else if (grass || flowers) c = light.grass(Math.min(1, lum * 1.12));
      else if (earth && !cliff) c = light.earth(lum);
      else if (water) c = light.water(lum);
      data.set(c, i);
    }
  fs.writeFileSync(path.join(REFS, faction, "style.png"), encodePng(img));
  console.log(`wrote art/refs/town-panorama/${faction}/style.png`);
}
