// Steps for ornamental frames (bead border_marches-bzc.322.2, the spell
// frames of set spell-frames-96): `hollow` opens a frame whose middle came
// back painted over, `gild` gives it the gold of a hero with rank.
import { parseColour } from "./png.mjs";

const alphaAt = (r, x, y) => (x < 0 || y < 0 || x >= r.width || y >= r.height ? 0 : r.data[(y * r.width + x) * 4 + 3]);
const copy = (r) => ({ ...r, data: Uint8Array.from(r.data) });

/** The pixels reached from the middle over those `open` lets through. */
function reached(r, open) {
  const seen = new Set();
  const stack = [[r.width >> 1, r.height >> 1]];
  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) continue;
    const k = y * r.width + x;
    if (seen.has(k) || !open(x, y)) continue;
    if (x === 0 || y === 0 || x === r.width - 1 || y === r.height - 1) throw new Error("the hole is not closed");
    seen.add(k);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return seen;
}

/** The transparent region reached from the middle: a set of y*w+x. */
export const holeOf = (r) => reached(r, (x, y) => alphaAt(r, x, y) < 128);

/** The box around a set of pixels. */
export function boundsOf(set, w) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const k of set) {
    const x = k % w, y = Math.floor(k / w);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/**
 * Clears the flat panel in the middle: every pixel reached from there whose
 * colour is within `near` of the middle's and is not the pure black of the
 * outline.
 */
export function hollow(src, { near = 12 } = {}) {
  const out = copy(src);
  const at = (x, y) => src.data.subarray((y * src.width + x) * 4, (y * src.width + x) * 4 + 4);
  const middle = at(src.width >> 1, src.height >> 1);
  const panel = reached(src, (x, y) => {
    const p = at(x, y);
    if (p[0] + p[1] + p[2] === 0) return false;
    return [0, 1, 2].every((c) => Math.abs(p[c] - middle[c]) <= near);
  });
  for (const k of panel) out.data.fill(0, k * 4, k * 4 + 4);
  return out;
}

const GOLD = parseColour("#e8b923");
const GOLD_LIGHT = parseColour("#fff0a8");
const GOLD_SHADOW = parseColour("#9a7208");
const GOLD_INK = parseColour("#3b2a05");

/**
 * The frame of a school the hero has rank in: a gold fillet lining the hole
 * (light on the left and bottom, shadow on the top and right, as the icon
 * frames), a gold rim `rim` pixels wide around the whole frame and a dark
 * ink line around that, so that it differs in outline and size too, not only
 * in colour.
 */
export function gild(src, { rim = 2 } = {}) {
  const out = copy(src);
  const w = src.width;
  const hole = holeOf(src);
  const put = (x, y, c) => out.data.set(c, (y * w + x) * 4);
  const tone = (left, right, top, bottom) =>
    (left || bottom) && !(right || top) ? GOLD_LIGHT : (right || top) && !(left || bottom) ? GOLD_SHADOW : GOLD;
  let left = hole;
  for (let ring = 0; ring < rim; ring += 1) {
    const edge = [];
    for (const k of left) {
      const x = k % w, y = Math.floor(k / w);
      const [l, r, t, b] = [k - 1, k + 1, k - w, k + w].map((n) => !left.has(n));
      if (l || r || t || b) edge.push([k, x, y, ring === 0 ? tone(l, r, t, b) : GOLD]);
    }
    left = new Set(left);
    for (const [k, x, y, c] of edge) {
      put(x, y, c);
      left.delete(k);
    }
  }
  // The same outwards, over what is transparent outside the hole.
  const opaque = new Uint8Array(w * src.height);
  for (let k = 0; k < opaque.length; k += 1) opaque[k] = src.data[k * 4 + 3] >= 128 || hole.has(k) ? 1 : 0;
  const is = (x, y) => x >= 0 && y >= 0 && x < w && y < src.height && opaque[y * w + x] === 1;
  for (let ring = 0; ring <= rim; ring += 1) {
    const edge = [];
    for (let y = 0; y < src.height; y += 1)
      for (let x = 0; x < w; x += 1) {
        if (is(x, y)) continue;
        const near = [is(x + 1, y), is(x - 1, y), is(x, y + 1), is(x, y - 1)];
        const corner = is(x + 1, y + 1) || is(x - 1, y + 1) || is(x + 1, y - 1) || is(x - 1, y - 1);
        if (!near.includes(true) && !(ring < rim && corner)) continue;
        edge.push([x, y, ring === rim ? GOLD_INK : ring === rim - 1 ? tone(...near) : GOLD]);
      }
    for (const [x, y, c] of edge) {
      put(x, y, c);
      opaque[y * w + x] = 1;
    }
  }
  return out;
}
