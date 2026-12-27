// Zero-dependency decoder of lossless WebP (the VP8L bitstream), so that
// `validate` can prove that a shipped .webp holds exactly the pixels of the
// PNGs it was packed from (tools/art/map-packs.mjs). Follows the "WebP
// Lossless Bitstream Specification". Lossy and animated files are refused.
// Rasters are { width, height, data: Uint8Array RGBA }, as in png.mjs.

const ORDER = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
/** The nearby pixels of the short distance codes 1..120, as x, y pairs. */
// prettier-ignore
const NEAR = [
  0,1, 1,0, 1,1, -1,1, 0,2, 2,0, 1,2, -1,2, 2,1, -2,1, 2,2, -2,2, 0,3, 3,0, 1,3, -1,3, 3,1, -3,1, 2,3, -2,3,
  3,2, -3,2, 0,4, 4,0, 1,4, -1,4, 4,1, -4,1, 3,3, -3,3, 2,4, -2,4, 4,2, -4,2, 0,5, 3,4, -3,4, 4,3, -4,3, 5,0,
  1,5, -1,5, 5,1, -5,1, 2,5, -2,5, 5,2, -5,2, 4,4, -4,4, 3,5, -3,5, 5,3, -5,3, 0,6, 6,0, 1,6, -1,6, 6,1, -6,1,
  2,6, -2,6, 6,2, -6,2, 4,5, -4,5, 5,4, -5,4, 3,6, -3,6, 6,3, -6,3, 0,7, 7,0, 1,7, -1,7, 5,5, -5,5, 7,1, -7,1,
  4,6, -4,6, 6,4, -6,4, 2,7, -2,7, 7,2, -7,2, 3,7, -3,7, 7,3, -7,3, 5,6, -5,6, 6,5, -6,5, 8,0, 4,7, -4,7, 7,4,
  -7,4, 8,1, 8,2, 6,6, -6,6, 8,3, 5,7, -5,7, 7,5, -7,5, 8,4, 6,7, -6,7, 7,6, -7,6, 8,5, 7,7, -7,7, 8,6, 8,7,
];
const FAST = 9;

class Bits {
  constructor(bytes) {
    this.bytes = bytes;
    this.at = 0;
    this.held = 0;
    this.count = 0;
  }
  /** Keeps at least 16 bits at hand (zeros past the end). */
  fill() {
    while (this.count <= 16) {
      this.held |= (this.bytes[this.at++] ?? 0) << this.count;
      this.count += 8;
    }
  }
  read(n) {
    if (n === 0) return 0;
    if (n > 16) return this.read(16) + this.read(n - 16) * 65536;
    this.fill();
    const v = this.held & ((1 << n) - 1);
    this.held >>>= n;
    this.count -= n;
    return v;
  }
}

/** A canonical prefix code from its code lengths. */
function makeCode(lengths) {
  const used = [];
  for (let s = 0; s < lengths.length; s += 1) if (lengths[s] > 0) used.push(s);
  if (used.length === 0) return { only: 0 };
  if (used.length === 1) return { only: used[0] };
  const counts = new Uint16Array(16);
  for (const s of used) counts[lengths[s]] += 1;
  const next = new Uint16Array(17);
  for (let l = 1; l < 16; l += 1) next[l + 1] = (next[l] + counts[l]) << 1;
  const start = new Uint16Array(17);
  for (let l = 1; l < 16; l += 1) start[l + 1] = start[l] + counts[l];
  const symbols = new Uint16Array(used.length);
  const fast = new Int32Array(1 << FAST).fill(-1);
  const place = start.slice();
  for (const s of used) {
    const l = lengths[s];
    symbols[place[l]++] = s;
    const code = next[l]++;
    if (l > FAST) continue;
    let back = 0;
    for (let k = 0; k < l; k += 1) back |= ((code >> k) & 1) << (l - 1 - k);
    for (let k = back; k < 1 << FAST; k += 1 << l) fast[k] = (s << 4) | l;
  }
  return { only: -1, counts, symbols, fast };
}

function readSymbol(bits, code) {
  if (code.only >= 0) return code.only;
  bits.fill();
  const hit = code.fast[bits.held & ((1 << FAST) - 1)];
  if (hit >= 0) {
    const l = hit & 15;
    bits.held >>>= l;
    bits.count -= l;
    return hit >> 4;
  }
  let value = 0;
  let first = 0;
  let index = 0;
  for (let l = 1; l < 16; l += 1) {
    value |= (bits.held >>> (l - 1)) & 1;
    const n = code.counts[l];
    if (value - n < first) {
      bits.held >>>= l;
      bits.count -= l;
      return code.symbols[index + value - first];
    }
    index += n;
    first = (first + n) << 1;
    value <<= 1;
  }
  throw new Error("WebP: bad prefix code");
}

function readCode(bits, size) {
  const lengths = new Uint8Array(size);
  if (bits.read(1) === 1) {
    const two = bits.read(1);
    lengths[bits.read(bits.read(1) === 1 ? 8 : 1)] = 1;
    if (two) lengths[bits.read(8)] = 1;
    return makeCode(lengths);
  }
  const meta = new Uint8Array(19);
  const n = 4 + bits.read(4);
  for (let k = 0; k < n; k += 1) meta[ORDER[k]] = bits.read(3);
  const lengthCode = makeCode(meta);
  let left = bits.read(1) === 1 ? 2 + bits.read(2 + 2 * bits.read(3)) : size;
  let previous = 8;
  for (let s = 0; s < size && left > 0; left -= 1) {
    const l = readSymbol(bits, lengthCode);
    if (l < 16) {
      lengths[s++] = l;
      if (l > 0) previous = l;
      continue;
    }
    const value = l === 16 ? previous : 0;
    const times = l === 16 ? 3 + bits.read(2) : l === 17 ? 3 + bits.read(3) : 11 + bits.read(7);
    for (let k = 0; k < times && s < size; k += 1) lengths[s++] = value;
  }
  return makeCode(lengths);
}

const share = (size, bits) => (size + (1 << bits) - 1) >> bits;

/** An entropy-coded image, as ARGB words. */
function readImage(bits, width, height, main) {
  const cacheBits = bits.read(1) === 1 ? bits.read(4) : 0;
  const cache = new Uint32Array(cacheBits > 0 ? 1 << cacheBits : 0);
  let groupBits = 0;
  let groupOf = null;
  let groups = 1;
  if (main && bits.read(1) === 1) {
    groupBits = bits.read(3) + 2;
    groupOf = readImage(bits, share(width, groupBits), share(height, groupBits), false).map((v) => (v >>> 8) & 0xffff);
    for (const g of groupOf) groups = Math.max(groups, g + 1);
  }
  const codes = Array.from({ length: groups }, () => [280 + cache.length, 256, 256, 256, 40].map((size) => readCode(bits, size)));
  const across = share(width, groupBits);
  const out = new Uint32Array(width * height);
  const keep = (argb) => {
    if (cacheBits > 0) cache[Math.imul(0x1e35a7bd, argb) >>> (32 - cacheBits)] = argb;
  };
  const amount = (code) => {
    if (code < 4) return code + 1;
    const extra = (code - 2) >> 1;
    return ((2 + (code & 1)) << extra) + bits.read(extra) + 1;
  };
  for (let p = 0; p < out.length; ) {
    const x = p % width;
    const y = (p - x) / width;
    const group = codes[groupOf === null ? 0 : groupOf[(y >> groupBits) * across + (x >> groupBits)]];
    const s = readSymbol(bits, group[0]);
    if (s < 256) {
      const r = readSymbol(bits, group[1]);
      const b = readSymbol(bits, group[2]);
      const a = readSymbol(bits, group[3]);
      out[p] = ((a << 24) | (r << 16) | (s << 8) | b) >>> 0;
      keep(out[p++]);
    } else if (s < 280) {
      const length = amount(s - 256);
      let distance = amount(readSymbol(bits, group[4]));
      if (distance > 120) distance -= 120;
      else distance = Math.max(1, NEAR[distance * 2 - 2] + NEAR[distance * 2 - 1] * width);
      if (distance > p || p + length > out.length) throw new Error("WebP: bad back reference");
      for (let k = 0; k < length; k += 1, p += 1) {
        out[p] = out[p - distance];
        keep(out[p]);
      }
    } else {
      out[p] = cache[s - 280];
      keep(out[p++]);
    }
  }
  return out;
}

/** Channel-wise sum of two ARGB words. */
const add = (a, b) => ((((a & 0xff00ff00) >>> 0) + ((b & 0xff00ff00) >>> 0)) & 0xff00ff00 | ((a & 0x00ff00ff) + (b & 0x00ff00ff)) & 0x00ff00ff) >>> 0;
const half = (a, b) => ((((a ^ b) & 0xfefefefe) >>> 1) + (a & b)) >>> 0;
const channel = (v, k) => (v >>> k) & 255;
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const perChannel = (f) => ((f(24) << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;

function predict(mode, L, T, TL, TR) {
  switch (mode) {
    case 1: return L;
    case 2: return T;
    case 3: return TR;
    case 4: return TL;
    case 5: return half(half(L, TR), T);
    case 6: return half(L, TL);
    case 7: return half(L, T);
    case 8: return half(TL, T);
    case 9: return half(T, TR);
    case 10: return half(half(L, TL), half(T, TR));
    case 11: {
      let toL = 0;
      let toT = 0;
      for (const k of [0, 8, 16, 24]) {
        toL += Math.abs(channel(T, k) - channel(TL, k));
        toT += Math.abs(channel(L, k) - channel(TL, k));
      }
      return toL < toT ? L : T;
    }
    case 12: return perChannel((k) => clamp(channel(L, k) + channel(T, k) - channel(TL, k)));
    case 13: {
      const mid = half(L, T);
      return perChannel((k) => clamp(channel(mid, k) + Math.trunc((channel(mid, k) - channel(TL, k)) / 2)));
    }
    default: return 0xff000000;
  }
}

const signed = (v) => (v << 24) >> 24;

/** Undoes one transform; returns the image at its width before it. */
function undo(t, px, height) {
  const { width } = t;
  if (t.kind === 2) {
    for (let p = 0; p < px.length; p += 1) {
      const g = channel(px[p], 8);
      px[p] = ((px[p] & 0xff00ff00) | ((px[p] & 0x00ff00ff) + ((g << 16) | g)) & 0x00ff00ff) >>> 0;
    }
    return px;
  }
  if (t.kind === 3) {
    const out = new Uint32Array(width * height);
    const packed = share(width, t.bits);
    const depth = 8 >> t.bits;
    for (let y = 0; y < height; y += 1)
      for (let x = 0; x < width; x += 1) {
        const word = channel(px[y * packed + (x >> t.bits)], 8);
        out[y * width + x] = t.data[(word >> ((x & ((1 << t.bits) - 1)) * depth)) & ((1 << depth) - 1)] ?? 0;
      }
    return out;
  }
  const across = share(width, t.bits);
  for (let y = 0, p = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1, p += 1) {
      const e = t.data[(y >> t.bits) * across + (x >> t.bits)];
      if (t.kind === 0) {
        const from =
          y === 0 ? (x === 0 ? 0xff000000 : px[p - 1])
          : x === 0 ? px[p - width]
          : predict(channel(e, 8) & 15, px[p - 1], px[p - width], px[p - width - 1], px[p - width + 1]);
        px[p] = add(px[p], from);
      } else {
        const g = signed(channel(px[p], 8));
        const r = (channel(px[p], 16) + ((signed(channel(e, 0)) * g) >> 5)) & 255;
        const b = (channel(px[p], 0) + ((signed(channel(e, 8)) * g) >> 5) + ((signed(channel(e, 16)) * signed(r)) >> 5)) & 255;
        px[p] = ((px[p] & 0xff00ff00) | (r << 16) | b) >>> 0;
      }
    }
  return px;
}

export function decodeWebpLossless(buf) {
  if (buf.toString("latin1", 0, 4) !== "RIFF" || buf.toString("latin1", 8, 12) !== "WEBP") throw new Error("not a WebP file");
  let at = 12;
  while (at + 8 <= buf.length && buf.toString("latin1", at, at + 4) !== "VP8L") {
    if (["VP8 ", "ANIM", "ALPH"].includes(buf.toString("latin1", at, at + 4))) throw new Error("not a lossless WebP file");
    at += 8 + buf.readUInt32LE(at + 4) + (buf.readUInt32LE(at + 4) & 1);
  }
  if (at + 8 > buf.length) throw new Error("WebP without image data");
  const bits = new Bits(buf.subarray(at + 8, at + 8 + buf.readUInt32LE(at + 4)));
  if (bits.read(8) !== 0x2f) throw new Error("WebP: bad VP8L signature");
  const width = bits.read(14) + 1;
  const height = bits.read(14) + 1;
  bits.read(1);
  if (bits.read(3) !== 0) throw new Error("WebP: unknown VP8L version");
  const transforms = [];
  let coded = width;
  while (bits.read(1) === 1) {
    const t = { kind: bits.read(2), width: coded, bits: 0, data: null };
    if (t.kind < 2) {
      t.bits = bits.read(3) + 2;
      t.data = readImage(bits, share(coded, t.bits), share(height, t.bits), false);
    } else if (t.kind === 3) {
      const size = bits.read(8) + 1;
      t.data = readImage(bits, size, 1, false);
      for (let k = 1; k < size; k += 1) t.data[k] = add(t.data[k], t.data[k - 1]);
      t.bits = size <= 2 ? 3 : size <= 4 ? 2 : size <= 16 ? 1 : 0;
      coded = share(coded, t.bits);
    }
    transforms.push(t);
  }
  let px = readImage(bits, coded, height, true);
  for (const t of transforms.reverse()) px = undo(t, px, height);
  const data = new Uint8Array(width * height * 4);
  for (let p = 0; p < px.length; p += 1) {
    data[p * 4] = channel(px[p], 16);
    data[p * 4 + 1] = channel(px[p], 8);
    data[p * 4 + 2] = channel(px[p], 0);
    data[p * 4 + 3] = channel(px[p], 24);
  }
  return { width, height, data };
}
