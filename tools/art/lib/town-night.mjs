// Two output steps of the Restless's painted land (bead border_marches-bzc.282),
// whose cliff was painted higher than the sketch asked and whose mist ended in a
// straight edge. Deterministic: seeded by the step.
import { parseColour } from "./png.mjs";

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

/**
 * `add` rows of night sky above a land with a moon, where `stretchRows` would
 * stretch it. The rings of its halo go on round `moon` [x, y]: a pixel takes the
 * colour of row `row` at the same distance from it. A `cloud` [from, to] cut by
 * the top edge runs out to a tip.
 */
export function skyAbove(src, { add, moon: [mx, my], row = 2, cloud, seed = 1 }) {
  const { width: W, height: H, data } = src;
  const out = { width: W, height: H + add, data: new Uint8Array(W * (H + add) * 4) };
  out.data.set(data, W * add * 4);
  const pixel = (x, y) => data.subarray((y * W + x) * 4, (y * W + x) * 4 + 4);
  const plain = pixel(Math.round(mx + 180), row);
  for (let y = 0; y < add; y += 1)
    for (let x = 0; x < W; x += 1) {
      const up = add - y;
      const d = Math.hypot(x - mx, up + my);
      const at = Math.round(mx + Math.sqrt(Math.max(0, d * d - (my - row) ** 2)));
      let c = d < 160 ? pixel(at, row) : plain;
      if (d > 130 && hash(x, y, seed) > 0.9985) c = [214, 208, 236, 255];
      if (cloud !== undefined) {
        const [from, to] = [cloud[0] + up * 2.6 + noise(up / 2, 1, seed) * 8, cloud[1] - up * 1.7 + noise(up / 2, 2, seed) * 8];
        if (x >= from && x <= to) c = pixel(Math.round(cloud[0] + ((x - from) / (to - from)) * (cloud[1] - cloud[0])), 0);
      }
      out.data.set(c, (y * W + x) * 4);
    }
  return out;
}

/** Mist of `colour` thinning out to the right over the ground of a box; the grass and rock lighter than `below` stay. */
export function thinMist(src, { x: x0, y: y0, width, height, colour, below = 104, seed = 1 }) {
  const out = { ...src, data: new Uint8Array(src.data) };
  const mist = parseColour(colour);
  for (let y = y0; y < y0 + height; y += 1)
    for (let x = x0; x < x0 + width; x += 1) {
      const i = (y * src.width + x) * 4;
      const [r, g, b] = src.data.subarray(i, i + 3);
      if (r > 84 || g > below || r > g * 0.95) continue;
      const near = 1 - (x - x0) / width, deep = Math.min(1, (y0 + height - y) / (height * 0.5));
      const t = Math.round(Math.max(0, Math.min(1, near * 1.15 * deep + (noise(x / 9, y / 3, seed) - 0.5) * 0.5)) * 5) / 5;
      for (let k = 0; k < 3; k += 1) out.data[i + k] = Math.round(src.data[i + k] + (mist[k] - src.data[i + k]) * t * 0.9);
    }
  return out;
}
