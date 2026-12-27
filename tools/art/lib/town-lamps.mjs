// The `lampGlow` output step of a painted land (bead border_marches-bzc.283):
// the Deepforge's lanterns were painted with their light as flat pink and
// orange patches with hard edges. This takes the patches off (pink snow back
// to the snow's own blues, orange earth back to earth) and lays each lamp's
// light again as a pool that is warm in the middle and thins out to nothing,
// in a few steps broken up pixel by pixel. Snow and earth only: outlines,
// posts and lanterns (`keep`) stay as painted. Deterministic: seeded.
import { parseColour } from "./png.mjs";

const hash = (x, y, s) => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const STEPS = 7;

/**
 * `within` boxes hold the patches; `lamps` are pools [x, y, rx, ry, strength];
 * `snow` is [light, shade], `earth` its middle colour, `warm` the lit
 * [snow, earth]; `keep` and `road` boxes: posts and lanterns, and pink that
 * lies on the road.
 */
export function lampGlow(src, { within, lamps, snow, earth, warm, keep = [], road = [], seed = 1 }) {
  const out = { ...src, data: new Uint8Array(src.data) };
  const [light, shade, soil, warmSnow, warmEarth] = [...snow, earth, ...warm].map((c) => parseColour(c));
  const inside = (boxes, x, y) => boxes.some(([bx, by, w, h]) => x >= bx && y >= by && x < bx + w && y < by + h);
  const bright = (r, g, b) => (r * 3 + g * 6 + b) / 10;
  const soilBright = bright(...soil);
  for (let y = 0; y < src.height; y += 1)
    for (let x = 0; x < src.width; x += 1) {
      if (!inside(within, x, y) || inside(keep, x, y)) continue;
      const i = (y * src.width + x) * 4;
      let [r, g, b] = src.data.subarray(i, i + 3);
      const lit = bright(r, g, b);
      const pink = lit > 150 && r > g + 4 && b > r * 0.76 && b < r + 24;
      const cold = b > r + 12 && lit > 95;
      const onRoad = inside(road, x, y);
      let ground = null;
      if (pink && !onRoad) {
        ground = "snow";
        [r, g, b] = lit > 212 ? light : shade;
      } else if (cold && !onRoad) ground = "snow";
      else if (lit > 62 && (onRoad || r >= b)) {
        ground = "earth";
        // Orange earth, or pink on the road, as plain earth of its own grain.
        if (r > b * 1.35 || onRoad) {
          const k = (soilBright + (lit - soilBright) * (onRoad ? 0.1 : 0.45)) / soilBright;
          [r, g, b] = soil.slice(0, 3).map((c) => c * k);
        }
      }
      if (ground === null) continue;
      let glow = 0;
      for (const [cx, cy, rx, ry, strength = 1] of lamps) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (d < 1) glow = Math.max(glow, strength * (1 - d * d) ** 1.5);
      }
      glow = Math.floor(glow * STEPS + hash(x >> 1, y, seed)) / STEPS;
      const to = ground === "snow" ? warmSnow : warmEarth;
      const own = [r, g, b];
      for (let k = 0; k < 3; k += 1) out.data[i + k] = Math.round(own[k] + (to[k] - own[k]) * Math.min(1, glow) * 0.8);
    }
  return out;
}
