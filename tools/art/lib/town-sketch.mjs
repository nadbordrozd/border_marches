// The layout sketch of a painted town panorama (bead border_marches-bzc.274):
// a faction's town site (art/town-sites/<faction>.json) drawn as plain
// coloured shapes, the reference image that tells PixelLab where the plots,
// roads, square, crag, woods and river go. Deterministic: the same site
// gives the same pixels (seeded noise, no clock, no fonts).
import { blank, parseColour } from "./png.mjs";

const hash = (x, y, s) => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 982451653);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
/** Value noise, 0 to 1. */
const noise = (x, y, s) => {
  const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y);
  return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v;
};
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));

/** A smooth line through the points (Catmull-Rom), as short segments. */
export function spline(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < 12; k += 1) {
      const t = k / 12;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
    }
  }
  out.push(points.at(-1));
  return out;
}

const NEAR = 40;
/** The smooth line of a road or river, with the box to look near it. */
function route(points) {
  const line = spline(points);
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  line.box = [Math.min(...xs) - NEAR, Math.min(...ys) - NEAR, Math.max(...xs) + NEAR, Math.max(...ys) + NEAR];
  return line;
}

/** Distance from a point to a route, rows counted `squash` times (ground seen at a slant); 99 far from it. */
function toLine(x, y, line, squash) {
  const [x0, y0, x1, y1] = line.box;
  if (x < x0 || y < y0 || x > x1 || y > y1) return 99;
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i += 1) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, (y - ay - dy * t) * squash));
  }
  return best;
}

function inside(x, y, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Height of a ridge (points left to right) at a column. */
function ridgeAt(x, points) {
  for (let i = 0; i < points.length - 1; i += 1)
    if (x >= points[i][0] && x <= points[i + 1][0]) {
      const t = (x - points[i][0]) / (points[i + 1][0] - points[i][0] || 1);
      return points[i][1] + (points[i + 1][1] - points[i][1]) * t;
    }
  return Infinity;
}

/** The ellipse of bare earth under a building `w` wide whose bottom row is y. */
export function plotEllipse(x, y, w) {
  const rx = w * 0.56, ry = Math.max(9, w * 0.22);
  return { cx: x, cy: y - ry * 0.72, rx, ry };
}

/**
 * Surfaces of a "fine" site (`site.fine`): grass blades, cracked rock, worn
 * earth and stones in many tones instead of flat patches, because a take
 * copies what the sketch shows. `v` 0 (light) to 1 (dark) on a colour list.
 */
const ramp = (list, v, x, y) => {
  const t = Math.max(0, Math.min(0.999, v + ((x + y) % 2 ? 0.035 : -0.035))) * (list.length - 1);
  return mix(list[Math.floor(t)], list[Math.min(list.length - 1, Math.floor(t) + 1)], Math.round((t % 1) * 4) / 4);
};
const FINE = {
  grass: (x, y, s, list) => ramp(list, noise(x / 60, y / 24, s) * 0.55 + noise(x / 9, y / 4, s + 1) * 0.35 + noise(x / 1.4, y / 3.2, s + 2) * 0.5 - 0.2, x, y),
  earth: (x, y, s, list) => (hash(x, y, s + 3) > 0.985 ? list[0] : hash(x, y - 1, s + 3) > 0.985 ? list.at(-1) : ramp(list, noise(x / 14, y / 5, s + 4) * 0.4 + noise(x / 3, y / 1.6, s + 5) * 0.4, x, y)),
  rock: (x, y, s, list) => {
    const u = x / 15 + (noise(x / 20, y / 26, s + 6) - 0.5) * 1.3, col = Math.floor(u), f = u - col;
    const ledge = (y + hash(col, 1, s) * 22 + f * 5) / 19, step = ledge - Math.floor(ledge);
    const side = f < 0.12 ? 0.95 : f < 0.4 ? 0.08 : f < 0.7 ? 0.38 : 0.72;
    return ramp(list, side + (step < 0.14 ? -0.25 : step > 0.86 ? 0.3 : 0) + (hash(col, Math.floor(ledge), s) - 0.5) * 0.3 + (noise(x / 2, y / 3, s + 7) - 0.5) * 0.3, x, y);
  },
};

/** A bare crooked tree as strokes [x0, y0, x1, y1, width], trunk first. */
function bareTree(t, seed) {
  const out = [];
  const grow = (x, y, angle, len, w, n) => {
    const x1 = x + Math.cos(angle) * len, y1 = y - Math.sin(angle) * len;
    out.push([x, y, x1, y1, w]);
    if (n === 0) return;
    for (const side of [-1, 1]) grow(x1, y1, angle + side * (0.35 + hash(Math.round(x1), n * 2 + side, seed) * 0.6), len * 0.68, Math.max(1, w * 0.6), n - 1);
  };
  grow(t.x, t.y, Math.PI / 2 + (hash(Math.round(t.x), 9, seed) - 0.5) * 0.5, t.h * 0.42, Math.max(2, t.h / 11), 3);
  return out;
}

export function drawSketch(site) {
  const [W, H] = site.size;
  const out = blank(W, H);
  const put = (x, y, c) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    out.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
  };
  const cols = (list) => list.map(parseColour);
  const seed = site.seed ?? 1;
  const sky = cols(site.sky), ground = cols(site.ground), dirt = cols(site.dirt), paving = cols(site.paving);
  const horizon = (x) => site.horizon + (noise(x / 70, 3, seed) - 0.5) * 8;
  const roads = (site.roads ?? []).map((r) => ({ w: r.w, line: route(r.p) }));
  const plots = (site.plots ?? []).map(([, x, y, w]) => plotEllipse(x, y, w));
  const river = site.river ? { w: site.river.w, line: route(site.river.p), water: cols(site.river.water), bank: parseColour(site.river.bank) } : null;

  // Sky, far ridges (back to front), then the ground.
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const t = Math.min(0.999, y / site.horizon) * (sky.length - 1);
      put(x, y, mix(sky[Math.floor(t)], sky[Math.min(sky.length - 1, Math.floor(t) + 1)], t % 1));
    }
  // Loose shapes: a moon in the "sky" (behind the ridges), a bridge on the ground.
  const shapes = (where) => {
    for (const s of (site.shapes ?? []).filter((o) => (o.at ?? "ground") === where)) {
      const c = cols(s.colours);
      for (let y = 0; y < H; y += 1)
        for (let x = 0; x < W; x += 1) {
          if (s.poly ? !inside(x, y, s.poly) : Math.hypot((x - s.ellipse[0]) / s.ellipse[2], (y - s.ellipse[1]) / s.ellipse[3]) >= 1) continue;
          put(x, y, c[noise(x / 9, y / 7, seed + 90) > 0.6 ? c.length - 1 : 0]);
        }
      if (s.glow)
        for (let y = 0; y < H; y += 1)
          for (let x = 0; x < W; x += 1) {
            const away = Math.hypot(x - s.ellipse[0], y - s.ellipse[1]) - s.ellipse[2];
            if (away < 0 || away > s.glow || y >= H) continue;
            const at = (y * W + x) * 4, t = 0.55 * (1 - away / s.glow) ** 2 + ((x + y) % 2) * 0.03;
            put(x, y, mix([out.data[at], out.data[at + 1], out.data[at + 2]], c[0], t));
          }
    }
  };
  shapes("sky");
  for (const [n, r] of (site.ridges ?? []).entries()) {
    const [lit, dark, cap] = cols(r.colours);
    for (let x = 0; x < W; x += 1) {
      const top = ridgeAt(x, r.p) + (noise(x / 9, n, seed + 50) - 0.5) * 9;
      for (let y = Math.max(0, Math.round(top)); y < site.horizon + 12; y += 1) {
        const shade = noise(x / 14 + y / 9, y / 22, seed + 60 + n) > 0.52;
        const snow = cap !== undefined && y - top < (r.snow ?? 0) * (0.6 + noise(x / 5, n, seed + 70) * 0.8);
        put(x, y, snow ? (shade ? mix(cap, dark, 0.35) : cap) : shade ? dark : lit);
      }
    }
  }
  const crag = site.crag ? { ...site.crag, face: cols(site.crag.face), grass: cols(site.crag.grass) } : null;
  // A cake instead of cracked rock: `layers` ([colour, rows], top down, repeating), curving down by `sag` rows at the middle.
  const layers = (crag?.layers ?? []).map(([colour, rows]) => ({ colour: parseColour(colour), rows }));
  const span = layers.reduce((sum, l) => sum + l.rows, 0);
  const cake = span === 0 ? null : (x, y) => {
    const xs = crag.poly.map((p) => p[0]);
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const off = (x - (left + right) / 2) / ((right - left) / 2);
    let row = y - Math.min(...crag.top.map((p) => p[1])) + (crag.sag ?? 0) * off * off + (noise(x / 7, 5, seed + 81) - 0.5) * 3;
    row = ((row % span) + span) % span;
    return layers.find((l) => (row -= l.rows) < 0).colour;
  };
  const isWater = (x, y) => river !== null && toLine(x, y, river.line, 1.35) < river.w * (0.55 + 0.45 * ((y - site.horizon) / (H - site.horizon)));
  const onSite = (x, y, m) => plots.some((p) => Math.hypot((x - p.cx) / (p.rx + m), (y - p.cy) / (p.ry + m)) < 1) || roads.some((r) => toLine(x, y, r.line, 1.5) < r.w + m);
  for (let x = 0; x < W; x += 1)
    for (let y = Math.round(horizon(x)); y < H; y += 1) {
      const depth = (y - site.horizon) / (H - site.horizon);
      const patch = noise(x / 46, y / 20, seed + 5) * 0.7 + noise(x / 7, y / 4, seed + 6) * 0.3;
      let c = patch > 0.58 ? ground[0] : patch > 0.4 ? ground[1] : ground[2];
      if (site.fine) c = FINE.grass(x, y, seed, ground);
      c = mix(c, parseColour(site.haze), Math.max(0, 0.32 - depth * 1.4));
      const inCrag = crag !== null && inside(x, y, crag.poly);
      if (inCrag && !inside(x, y, crag.top)) {
        const crack = noise(x / 6, y / 26, seed + 80);
        c = crack > 0.62 ? crag.face[0] : crack > 0.38 ? crag.face[1] : crag.face[2];
        if (site.fine) c = FINE.rock(x, y, seed, crag.face);
        if (cake) c = cake(x, y);
      } else if (inCrag) c = site.fine ? FINE.grass(x, y, seed, crag.grass) : crag.grass[patch > 0.5 ? 0 : 1];
      const rough = (noise(x / 8, y / 5, seed + 9) - 0.5) * 6;
      const plot = Math.min(...plots.map((p) => (Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry) - 1) * p.ry), Infinity);
      const road = Math.min(...roads.map((r) => toLine(x, y, r.line, 1.5) - r.w * (0.6 + 0.4 * depth)), Infinity);
      const d = Math.min(plot, road) + rough * 0.6;
      if (d < 0) c = d > -1.6 ? dirt[2] : noise(x / 12, y / 5, seed + 20) > 0.55 ? dirt[0] : dirt[1];
      if (site.fine && d < 0) c = d > -1.6 ? dirt.at(-1) : FINE.earth(x, y, seed, dirt);
      if (site.square) {
        const [sx, sy, rx, ry] = site.square;
        if (Math.hypot((x - sx) / rx, (y - sy) / ry) < 1) {
          const row = Math.floor(y / 5), ox = (row & 1) * 4;
          c = (x + ox) % 9 === 0 || y % 5 === 0 ? paving[1] : paving[0];
          if (site.fine && c === paving[0]) c = mix(paving[0], paving[1], hash(row, Math.floor((x + ox) / 9), seed) * 0.6 + noise(x / 2, y / 2, seed) * 0.2);
        }
      }
      if (river !== null) {
        const w = river.w * (0.55 + 0.45 * depth);
        const e = toLine(x, y, river.line, 1.35) - w + rough * 0.7;
        if (e < 0) c = noise(x / 20, y / 3, seed + 40) > 0.6 ? river.water[0] : river.water[1];
        else if (e < 5) c = river.bank;
      }
      put(x, y, c);
    }

  shapes("ground");

  // Trees: a line of firs on the horizon, then the woods, back to front.
  const trees = [];
  if (site.treeline) {
    const { from, to, gap, y, colours, h, skip = [] } = site.treeline;
    for (let x = from, i = 0; x < to; x += gap * (0.7 + hash(i, 1, seed) * 0.7), i += 1)
      if (!skip.some(([a, b]) => x > a && x < b)) trees.push({ x, y: y + hash(i, 2, seed) * 8, h: h * (0.75 + hash(i, 3, seed) * 0.5), fir: true, c: cols(colours) });
  }
  for (const [n, wood] of (site.woods ?? []).entries()) {
    const c = cols(wood.colours);
    for (let i = 0, tries = 0; i < wood.n && tries < wood.n * 40; tries += 1) {
      const a = hash(tries, n, seed + 100) * Math.PI * 2, r = Math.sqrt(hash(tries, n, seed + 101));
      const x = wood.x + Math.cos(a) * r * wood.rx, y = wood.y + Math.sin(a) * r * wood.ry;
      if (y < site.horizon + 4 || onSite(x, y, 9) || isWater(x, y)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.6) < wood.gap)) continue;
      trees.push({ x, y, h: wood.h * (0.8 + hash(tries, n, seed + 102) * 0.4), fir: wood.fir === true, bare: wood.bare === true, c });
      i += 1;
    }
  }
  trees.sort((a, b) => a.y - b.y);
  for (const t of trees) {
    const [lit, mid, dark, trunk] = t.c;
    if (t.bare)
      for (const [x0, y0, x1, y1, w] of bareTree(t, seed))
        for (let k = 0, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); k <= n; k += 1)
          for (let i = 0; i < w; i += 1) put(Math.round(x0 + ((x1 - x0) * k) / (n || 1) - w / 2 + i), Math.round(y0 + ((y1 - y0) * k) / (n || 1)), i < w * 0.35 ? lit : mid);
    else if (t.fir)
      for (let k = 0; k < t.h; k += 1) {
        const half = (k / t.h) * t.h * 0.3 * (0.72 + ((k % 6) / 6) * 0.4);
        for (let x = -half; x <= half; x += 1) put(Math.round(t.x + x), Math.round(t.y - t.h + k), x < -half * 0.3 ? lit : x < half * 0.4 ? mid : dark);
      }
    else {
      const r = t.h * 0.42;
      for (let k = 0; k < t.h * 0.3; k += 1) for (let x = -1; x <= 1; x += 1) put(Math.round(t.x + x), Math.round(t.y - k), trunk ?? dark);
      for (let j = -r; j <= r; j += 1)
        for (let i = -r; i <= r; i += 1) {
          const d = Math.hypot(i, j) / r + (noise((t.x + i) / 4, (t.y + j) / 4, seed + 7) - 0.5) * 0.35;
          if (d < 1) {
            const light = (-i - j) / r + (noise((t.x + i) / 3, (t.y + j) / 3, seed + 8) - 0.5) * 0.9;
            put(Math.round(t.x + i), Math.round(t.y - t.h * 0.55 + j), light > 0.55 ? lit : light > -0.35 ? mid : dark);
          }
        }
    }
  }
  return out;
}
