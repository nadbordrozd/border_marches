// The `earth` output step of a painted town land (bead border_marches-bzc.280):
// PixelLab leaves some bare plots as two-tone blobs, like the sketch it was
// given. This works the trampled earth in place: the blobs' contrast is
// lowered towards the earth's mean and grain, pebbles and small ruts are laid
// over it (over lamplit earth too, whose colour stays). Only earth-coloured
// pixels change: rims, frost, snow and rock stay as painted. Deterministic:
// seeded by the step.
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

/** `mean` the earth's middle colour, `keep` the share of the blobs' contrast left, `from` the first row looked at. */
export function workEarth(src, { mean, keep = 0.5, from = 0, seed = 1 }) {
  const out = { ...src, data: new Uint8Array(src.data) };
  const { width: W, height: H, data } = src;
  const M = parseColour(mean);
  /** 1 earth, 2 lamplit earth, 0 anything else. */
  const earth = (x, y) => {
    if (x < 0 || x >= W || y < from || y >= H) return 0;
    const [r, g, b] = data.subarray((y * W + x) * 4, (y * W + x) * 4 + 3);
    if (r <= 70 || r <= b * 1.12 || g < b * 0.98) return 0;
    if (r >= b * 1.5) return r < 190 ? 2 : 0;
    return r < 150 ? 1 : 0;
  };
  // Inside the earth only: the painted rim and thin brown things (posts) keep their pixels.
  const deep = (x, y) => earth(x, y) && earth(x - 2, y) && earth(x + 2, y) && earth(x, y - 1) && earth(x, y + 1);
  for (let y = from; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      if (!deep(x, y)) continue;
      const lit = earth(x, y) === 2;
      const i = (y * W + x) * 4;
      const soft = (noise(x / 9, y / 4, seed) - 0.5) * 20;
      const grain = (noise(x / 2.2, y / 1.3, seed + 1) - 0.5) * 22 + (hash(x, y, seed + 2) - 0.5) * 8;
      const rut = Math.abs(noise(x / 16, y / 3.2, seed + 3) - 0.5) < 0.022 ? -15 : 0;
      const pebble = hash(x >> 1, y, seed + 4) < 0.02 ? 24 : hash(x >> 1, y - 1, seed + 4) < 0.02 ? -20 : 0;
      for (let k = 0; k < 3; k += 1) out.data[i + k] = Math.max(0, Math.min(255, Math.round((lit ? data[i + k] : M[k] + (data[i + k] - M[k]) * keep) + soft + grain + rut + pebble)));
    }
  return out;
}
