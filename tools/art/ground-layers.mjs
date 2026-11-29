// Drawn layers of the ground bake (bead bzc.178): features a patch-bombed
// take cannot give, because the bomber cuts every long line at its region
// seams, drawn on the same torus so the texture still tiles. A ground in
// art/bake/grounds.json lists them in `layers`, applied in order over the
// bombed grain; tools/art/ground-bake.mjs then moves the result back to the
// ground's `mean`. Deterministic (hashes and the ground's salt only), so
// `validate` re-derives the files pixel for pixel.
//
//   cracks    polygonal plates of dried earth: a warped Voronoi network,
//             each edge with its own width, some healed (two plates grow
//             into one), a lit lip on the side facing the low sun at the
//             bottom left and a shaded one opposite, a tone per plate
//   hairlines a finer, broken network of faint cracks inside the plates
//   grain     sandy speckle, lighter and darker grains
//   patches   soft-edged broad patches of another tint (dithered)
//   ripples   shallow wind ripples, a light crest beside a shaded trough
//   stones    small angular stones with a lit side and a cast shadow
//   craters   small shallow impact craters
//   sprinkles short sugar strands in a few colours (bead bzc.193); with
//             `angle` also burnt stubble, twigs and reed blades (bzc.199)
//   flecks    single grains of given colours, gathered in clumps (ash
//             flecks, duckweed; bead bzc.199)
//   pools     small sunken pools of standing water with a wet margin, a
//             sheen and floating weed (bead bzc.199, the swamp)

const modulo = (v, by) => ((v % by) + by) % by;

function hash(a, b, c) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Value noise in 0..1 with `n` lattice cells across `period` px, periodic. */
function noise(period, n, salt) {
  const spacing = period / n;
  return (x, y) => {
    const fx = x / spacing;
    const fy = y / spacing;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const at = (i, j) => hash(modulo(i, n), modulo(j, n), salt);
    const top = at(x0, y0) * (1 - ux) + at(x0 + 1, y0) * ux;
    const bottom = at(x0, y0 + 1) * (1 - ux) + at(x0 + 1, y0 + 1) * ux;
    return top * (1 - uy) + bottom * uy;
  };
}

const lattice = (period, px) => Math.max(1, Math.round(period / px));

function parseHex(hex) {
  const v = Number.parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** The unit vector toward the light: the low sun at the bottom left. */
const LIGHT = [-0.6, 0.8];

/** Mixes colour into the pixel at index o by `a`. */
function mix(rgb, o, colour, a) {
  for (let c = 0; c < 3; c += 1) rgb[o + c] += (colour[c] - rgb[o + c]) * a;
}

function scale(rgb, o, k) {
  if (Array.isArray(k)) for (let c = 0; c < 3; c += 1) rgb[o + c] *= k[c];
  else for (let c = 0; c < 3; c += 1) rgb[o + c] *= k;
}

/**
 * A jittered grid of sites on the torus and the nearest-site / nearest-edge
 * query at a (warped) point: the two sites, and the distance to their
 * bisector (the Voronoi edge).
 */
function voronoi(period, spacing, jitter, salt) {
  const g = Math.round(period / spacing);
  if (g * spacing !== period) throw new Error(`spacing ${spacing} does not divide ${period}`);
  const jx = new Float64Array(g * g);
  const jy = new Float64Array(g * g);
  for (let j = 0; j < g; j += 1)
    for (let i = 0; i < g; i += 1) {
      jx[j * g + i] = (i + 0.5 + (hash(i, j, salt + 1) - 0.5) * jitter) * spacing;
      jy[j * g + i] = (j + 0.5 + (hash(i, j, salt + 2) - 0.5) * jitter) * spacing;
    }
  const id = (cx, cy) => modulo(cy, g) * g + modulo(cx, g);
  const pos = (cx, cy) => {
    const k = id(cx, cy);
    return [jx[k] + Math.floor(cx / g) * period, jy[k] + Math.floor(cy / g) * period];
  };
  /** `open(a, b)`: whether the edge between two site ids is drawn at all. */
  const at = (x, y, open) => {
    const gx = Math.floor(x / spacing);
    const gy = Math.floor(y / spacing);
    let best = Infinity;
    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    for (let dy = -2; dy <= 2; dy += 1)
      for (let dx = -2; dx <= 2; dx += 1) {
        const p = pos(gx + dx, gy + dy);
        const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
        if (d < best) {
          best = d;
          mx = gx + dx;
          my = gy + dy;
          [sx, sy] = p;
        }
      }
    const site = id(mx, my);
    let edge = Infinity;
    let second = Infinity;
    let other = site;
    let nx = 0;
    let ny = 0;
    for (let dy = -2; dy <= 2; dy += 1)
      for (let dx = -2; dx <= 2; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const neighbour = id(mx + dx, my + dy);
        if (open !== undefined && !open(site, neighbour)) continue;
        const p = pos(mx + dx, my + dy);
        let ux = p[0] - sx;
        let uy = p[1] - sy;
        const len = Math.sqrt(ux * ux + uy * uy);
        ux /= len;
        uy /= len;
        const d = ((sx + p[0]) / 2 - x) * ux + ((sy + p[1]) / 2 - y) * uy;
        if (d < edge) {
          second = edge;
          edge = d;
          other = neighbour;
          nx = ux;
          ny = uy;
        } else if (d < second) second = d;
      }
    return { site, other, edge, second, nx, ny, dx: x - sx, dy: y - sy };
  };
  return { g, at };
}

/** A domain warp of `amp` px at two scales, periodic. */
function warper(period, [amp, wide, fine], salt) {
  const a = noise(period, lattice(period, wide), salt + 1);
  const b = noise(period, lattice(period, wide), salt + 2);
  const c = noise(period, lattice(period, fine), salt + 3);
  const d = noise(period, lattice(period, fine), salt + 4);
  return (x, y) => [
    x + amp * ((a(x, y) - 0.5) * 1.6 + (c(x, y) - 0.5) * 0.6),
    y + amp * ((b(x, y) - 0.5) * 1.6 + (d(x, y) - 0.5) * 0.6),
  ];
}

const LAYERS = {
  cracks(rgb, period, o, salt) {
    const net = voronoi(period, o.spacing, o.jitter ?? 0.8, salt);
    const warp = warper(period, o.warp ?? [5, 40, 12], salt + 10);
    const pairHash = (a, b, s) => hash(Math.min(a, b), Math.max(a, b), salt + s);
    // Healed edges: the two plates are one (and share a tone).
    const healed = o.healed ?? 0;
    const open = (a, b) => pairHash(a, b, 20) >= healed;
    const parent = Array.from({ length: net.g * net.g }, (_, k) => k);
    const root = (k) => {
      while (parent[k] !== k) {
        parent[k] = parent[parent[k]];
        k = parent[k];
      }
      return k;
    };
    for (let j = 0; j < net.g; j += 1)
      for (let i = 0; i < net.g; i += 1)
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const a = j * net.g + i;
          const b = modulo(j + dy, net.g) * net.g + modulo(i + dx, net.g);
          if (!open(a, b)) parent[root(a)] = root(b);
        }
    const tints = (o.tints ?? [[1, 1, 1]]).map((t) => t);
    const zone = noise(period, lattice(period, o.zone ?? 160), salt + 30);
    const thick = noise(period, lattice(period, 26), salt + 31);
    const colour = parseHex(o.colour);
    const core = parseHex(o.core ?? o.colour);
    const lip = parseHex(o.lip);
    const [wMin, wMax] = o.width;
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const i = (y * period + x) * 3;
        const [qx, qy] = warp(x, y);
        const hit = net.at(qx, qy, open);
        const plate = root(hit.site);
        // The plate's own tone: a tint picked by the plate, leaning to the
        // broad zone it lies in, and a small brightness step.
        const pick = Math.min(
          tints.length - 1,
          Math.max(0, Math.floor((zone(x, y) * 1.8 - 0.4 + (hash(plate, 1, salt + 32) - 0.5) * 0.7) * tints.length)),
        );
        scale(rgb, i, tints[pick]);
        scale(rgb, i, 1 + (hash(plate, 2, salt + 33) - 0.5) * 2 * (o.step ?? 0));
        // A shallow dish or dome: lighter toward the lit side.
        const toward = (hit.dx * LIGHT[0] + hit.dy * LIGHT[1]) / o.spacing;
        scale(rgb, i, 1 + (o.dome ?? 0) * Math.max(-0.8, Math.min(0.8, toward)));
        const own = pairHash(hit.site, hit.other, 40);
        const half = (wMin + (wMax - wMin) * thick(x, y)) * (0.55 + 0.9 * own);
        // Hard pixel steps, a soft pixel at the side; junctions a touch wider.
        const d = hit.edge + (hit.second - hit.edge < 2 ? -0.5 : 0);
        if (d < half) {
          mix(rgb, i, d < half - 0.9 ? core : colour, o.alpha ?? 1);
          continue;
        }
        if (d < half + 0.7) {
          mix(rgb, i, colour, (o.alpha ?? 1) * 0.45);
          continue;
        }
        const lit = hit.nx * LIGHT[0] + hit.ny * LIGHT[1];
        const into = d - half;
        if (lit > 0.2 && into < (o.lipWidth ?? 2)) mix(rgb, i, lip, (o.lipAlpha ?? 0.6) * Math.min(1, lit * 1.4) * (into < 1 ? 1 : 0.55));
        else if (lit < -0.2 && into < (o.shadeWidth ?? 2)) scale(rgb, i, 1 - (o.shade ?? 0.08) * (into < 1 ? 1 : 0.5));
      }
  },

  hairlines(rgb, period, o, salt) {
    const net = voronoi(period, o.spacing, o.jitter ?? 0.85, salt);
    const warp = warper(period, o.warp ?? [3, 20, 7], salt + 10);
    const keep = noise(period, lattice(period, o.mask ?? 44), salt + 11);
    const colour = parseHex(o.colour);
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        if (keep(x, y) < 1 - (o.share ?? 0.4)) continue;
        const [qx, qy] = warp(x, y);
        if (net.at(qx, qy).edge < (o.width ?? 0.6)) mix(rgb, (y * period + x) * 3, colour, o.alpha ?? 0.4);
      }
  },

  grain(rgb, period, o, salt) {
    // Sandy speckle in `size` px grains: some a step lighter, some darker.
    const size = o.size ?? 2;
    const n = Math.round(period / size);
    const slow = noise(period, lattice(period, o.clump ?? 9), salt + 1);
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        // Grains lean on a slant, so they never line up as a grid.
        const gx = modulo(Math.floor((x + Math.floor(y / size)) / size), n);
        const v = hash(gx, Math.floor(y / size), salt) * 0.6 + slow(x, y) * 0.4;
        const share = o.share ?? 0.22;
        if (v > 1 - share) scale(rgb, (y * period + x) * 3, 1 + o.light);
        else if (v < share) scale(rgb, (y * period + x) * 3, 1 - o.dark);
      }
  },

  patches(rgb, period, o, salt) {
    const warp = warper(period, [o.size * 0.3, o.size * 0.5, 14], salt);
    const a = noise(period, lattice(period, o.size), salt + 5);
    const b = noise(period, lattice(period, o.size / 2.7), salt + 6);
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const [qx, qy] = warp(x, y);
        const v = a(qx, qy) * 0.7 + b(qx, qy) * 0.3;
        if (v + (bayer(x, y) - 0.5) * (o.dither ?? 0.06) > (o.cut ?? 0.6)) scale(rgb, (y * period + x) * 3, o.tint);
      }
  },

  ripples(rgb, period, o, salt) {
    // Whole numbers of waves across the period, so they tile.
    const [kx, ky] = o.waves;
    const warp = warper(period, o.warp ?? [16, 120, 40], salt);
    const patch = noise(period, lattice(period, o.mask ?? 130), salt + 5);
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const strength = Math.min(1, Math.max(0, (patch(x, y) - (o.bare ?? 0.35)) * 3));
        if (strength <= 0) continue;
        const [qx, qy] = warp(x, y);
        const phase = modulo((kx * qx + ky * qy) / period, 1);
        const i = (y * period + x) * 3;
        const dither = (bayer(x, y) - 0.5) * 0.08;
        if (phase + dither < 0.16) scale(rgb, i, 1 + o.light * strength);
        else if (phase + dither < 0.34) scale(rgb, i, 1 - o.dark * strength);
      }
  },

  stones(rgb, period, o, salt) {
    const colour = parseHex(o.colour);
    const light = parseHex(o.light);
    const dark = parseHex(o.dark);
    const clump = noise(period, lattice(period, o.clump ?? 90), salt + 50);
    const [rMin, rMax] = o.size;
    let placed = 0;
    for (let k = 0; placed < o.count && k < o.count * 8; k += 1) {
      const cx = Math.floor(hash(k, 1, salt) * period);
      const cy = Math.floor(hash(k, 2, salt) * period);
      // Stones gather in drifts.
      if (hash(k, 3, salt) > clump(cx, cy) * 1.6 - 0.2) continue;
      placed += 1;
      // Mostly small ones.
      const t = hash(k, 4, salt);
      const r = rMin + (rMax - rMin) * t * t * t;
      const squash = 0.65 + 0.25 * hash(k, 5, salt);
      const lean = hash(k, 6, salt) - 0.5;
      const inside = (dx, dy) => {
        const ex = dx + lean * dy;
        const ey = dy / squash;
        // An angular outline: between a circle and a diamond.
        return Math.sqrt(ex * ex + ey * ey) * 0.45 + (Math.abs(ex) + Math.abs(ey)) * 0.45 <= r;
      };
      const reach = Math.ceil(r * 2) + 2;
      const shadow = Math.max(1, Math.round(r * 0.6));
      for (let dy = -reach; dy <= reach; dy += 1)
        for (let dx = -reach; dx <= reach; dx += 1) {
          const i = (modulo(cy + dy, period) * period + modulo(cx + dx, period)) * 3;
          if (inside(dx, dy)) {
            const lit = (dx * LIGHT[0] + dy * LIGHT[1]) / Math.max(1, r);
            mix(rgb, i, lit > 0.25 ? light : lit < -0.35 ? dark : colour, o.alpha ?? 1);
          } else if (inside(dx - shadow, dy + shadow) || inside(dx - 1, dy + 1)) {
            // Cast to the upper right, away from the sun.
            scale(rgb, i, 1 - (o.shadow ?? 0.25));
          }
        }
    }
  },

  sprinkles(rgb, period, o, salt) {
    // Short sugar strands at any angle, each one of `colours`, with a one
    // pixel shadow away from the sun (bead bzc.193, the chocolate ground).
    const colours = o.colours.map(parseHex);
    const [lMin, lMax] = o.length;
    const clump = noise(period, lattice(period, o.clump ?? 120), salt + 50);
    let placed = 0;
    for (let k = 0; placed < o.count && k < o.count * 8; k += 1) {
      const cx = Math.floor(hash(k, 1, salt) * period);
      const cy = Math.floor(hash(k, 2, salt) * period);
      if (hash(k, 3, salt) > clump(cx, cy) * 1.4) continue;
      placed += 1;
      // `angle` [min, max] in degrees (0 runs east, 90 south); else any.
      const angle =
        o.angle === undefined
          ? hash(k, 4, salt) * Math.PI
          : ((o.angle[0] + (o.angle[1] - o.angle[0]) * hash(k, 4, salt)) * Math.PI) / 180;
      const length = lMin + (lMax - lMin) * hash(k, 5, salt);
      const colour = colours[Math.floor(hash(k, 6, salt) * colours.length)];
      const thick = o.thick ?? 2;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const cells = new Set();
      for (let t = 0; t <= length; t += 0.5)
        for (let w = 0; w < thick; w += 1)
          cells.add(`${Math.round(cx + ux * t - uy * w * 0.9)},${Math.round(cy + uy * t + ux * w * 0.9)}`);
      for (const cell of cells) {
        const [x, y] = cell.split(",").map(Number);
        if (!cells.has(`${x + 1},${y - 1}`))
          scale(rgb, (modulo(y - 1, period) * period + modulo(x + 1, period)) * 3, 1 - (o.shadow ?? 0.18));
      }
      for (const cell of cells) {
        const [x, y] = cell.split(",").map(Number);
        mix(rgb, (modulo(y, period) * period + modulo(x, period)) * 3, colour, o.alpha ?? 1);
      }
    }
  },

  flecks(rgb, period, o, salt) {
    // Grains of `size` px in one of `colours`, gathered by a slow clump
    // field, so they lie in drifts and leave bare ground between: none
    // where the field is under `bare`, up to `share` where it is highest.
    const colours = o.colours.map(parseHex);
    const size = o.size ?? 1;
    const n = Math.round(period / size);
    const clump = noise(period, lattice(period, o.clump ?? 70), salt + 50);
    const bare = o.bare ?? 0.4;
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const gx = modulo(Math.floor(x / size), n);
        const gy = modulo(Math.floor(y / size), n);
        const c = clump(gx * size, gy * size);
        if (hash(gx, gy, salt) > o.share * Math.max(0, (c - bare) / (1 - bare))) continue;
        mix(rgb, (y * period + x) * 3, colours[Math.floor(hash(gx, gy, salt + 7) * colours.length)], o.alpha ?? 1);
      }
  },

  pools(rgb, period, o, salt) {
    // Where a warped slow field passes `cut`: water, darker toward the
    // middle, ringed by a margin of wet mud (`rim`, in field units, so the
    // margin is wider where the pool's edge is gentle). A light sheen in
    // short level streaks, the far (upper) shore's reflection a darker
    // band, and specks of floating weed.
    const warp = warper(period, [o.size * 0.35, o.size * 0.6, 12], salt);
    const a = noise(period, lattice(period, o.size), salt + 5);
    const b = noise(period, lattice(period, o.size / 2.5), salt + 6);
    const field = new Float64Array(period * period);
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const [qx, qy] = warp(x, y);
        field[y * period + x] = a(qx, qy) * 0.65 + b(qx, qy) * 0.35;
      }
    const water = parseHex(o.colour);
    const deep = parseHex(o.deep ?? o.colour);
    const bank = parseHex(o.bank);
    const sheen = parseHex(o.sheen ?? "#ffffff");
    const weed = o.weed === undefined ? null : { colours: o.weed.colours.map(parseHex), share: o.weed.share };
    const rim = o.rim ?? 0.03;
    const cut = o.cut;
    const at = (x, y) => field[modulo(y, period) * period + modulo(x, period)];
    for (let y = 0; y < period; y += 1)
      for (let x = 0; x < period; x += 1) {
        const v = field[y * period + x] + (bayer(x, y) - 0.5) * (o.dither ?? 0.01);
        const i = (y * period + x) * 3;
        if (v < cut - rim) continue;
        if (v < cut) {
          mix(rgb, i, bank, (o.bankAlpha ?? 0.55) * (0.5 + 0.5 * (v - cut + rim) / rim));
          continue;
        }
        const depth = Math.min(1, (v - cut) / (o.depth ?? 0.06));
        const c = [0, 1, 2].map((k) => water[k] + (deep[k] - water[k]) * depth);
        mix(rgb, i, c, o.alpha ?? 1);
        // The shore line: one darker pixel where the ground is just above.
        if (at(x, y - 1) < cut || at(x, y - 2) < cut) {
          mix(rgb, i, bank, 0.7);
          continue;
        }
        // The lit near shore: a pale lip where the ground is just below.
        if (at(x, y + 1) < cut) {
          mix(rgb, i, sheen, (o.lip ?? 0.35));
          continue;
        }
        if (weed !== null && hash(x, y, salt + 9) < weed.share * (0.4 + depth)) {
          mix(rgb, i, weed.colours[Math.floor(hash(x, y, salt + 10) * weed.colours.length)], 1);
          continue;
        }
        const len = o.streak ?? 5;
        const sx = Math.floor((x + hash(y, 3, salt) * len) / len);
        if (depth > 0.25 && hash(sx, y, salt + 11) < (o.sheenShare ?? 0.04)) mix(rgb, i, sheen, o.sheenAlpha ?? 0.45);
      }
  },

  craters(rgb, period, o, salt) {
    const [rMin, rMax] = o.size;
    const taken = [];
    for (let k = 0; taken.length < o.count && k < o.count * 40; k += 1) {
      const cx = hash(k, 1, salt) * period;
      const cy = hash(k, 2, salt) * period;
      const t = hash(k, 3, salt);
      const r = rMin + (rMax - rMin) * t * t;
      const clear = taken.every(([ax, ay, ar]) => {
        const dx = modulo(cx - ax + period / 2, period) - period / 2;
        const dy = modulo(cy - ay + period / 2, period) - period / 2;
        return Math.sqrt(dx * dx + dy * dy) > (o.apart ?? 90) + r + ar;
      });
      if (!clear) continue;
      taken.push([cx, cy, r]);
      const reach = Math.ceil(r * 1.6);
      for (let dy = -reach; dy <= reach; dy += 1)
        for (let dx = -reach; dx <= reach; dx += 1) {
          const x = Math.round(cx) + dx;
          const y = Math.round(cy) + dy;
          // Seen a little from the front: wider than deep.
          const ey = dy / 0.72;
          const d = Math.sqrt(dx * dx + ey * ey) / (r * (1 + 0.16 * (hash(Math.round(Math.atan2(ey, dx) * 3), k, salt + 4) - 0.5)));
          if (d > 1.45) continue;
          const len = Math.max(1e-6, Math.sqrt(dx * dx + ey * ey));
          const lit = (dx / len) * LIGHT[0] + (ey / len) * LIGHT[1];
          const i = (modulo(y, period) * period + modulo(x, period)) * 3;
          if (d < 0.82) {
            // The bowl: the wall away from the sun catches it.
            scale(rgb, i, 1 - o.depth * (0.45 + 0.55 * lit * d));
          } else if (d < 1.12) {
            // The rim: bright toward the sun outside, ragged.
            scale(rgb, i, 1 + o.rim * (0.6 + 0.4 * Math.abs(lit)) * (lit > -0.2 ? 1 : 0.5));
          } else if (bayer(x, y) < (1.45 - d) * 2) {
            scale(rgb, i, 1 + (lit < -0.3 ? -o.rim * 0.7 : o.rim * 0.35));
          }
        }
    }
  },
};

/**
 * Applies a ground's layers to its baked RGBA pixels in place. Each layer
 * takes its own salt from the ground's (and its `salt`, to try another).
 */
export function applyLayers(data, period, layers, salt) {
  const rgb = new Float64Array(period * period * 3);
  for (let p = 0; p < period * period; p += 1) for (let c = 0; c < 3; c += 1) rgb[p * 3 + c] = data[p * 4 + c];
  layers.forEach((layer, k) => {
    const draw = LAYERS[layer.type];
    if (draw === undefined) throw new Error(`unknown ground layer ${layer.type}`);
    draw(rgb, period, layer, (salt * 97 + 1000 * (k + 1) + (layer.salt ?? 0)) | 0);
  });
  return rgb;
}

/** The layered pixels moved so their mean is `mean` again, into `data`. */
export function recentre(data, rgb, mean) {
  const target = parseHex(mean);
  const n = rgb.length / 3;
  const sum = [0, 0, 0];
  for (let p = 0; p < n; p += 1) for (let c = 0; c < 3; c += 1) sum[c] += rgb[p * 3 + c] / n;
  const out = new Uint8ClampedArray(data.length);
  for (let p = 0; p < n; p += 1) {
    for (let c = 0; c < 3; c += 1) out[p * 4 + c] = rgb[p * 3 + c] * (target[c] / sum[c]);
    out[p * 4 + 3] = 255;
  }
  data.set(out);
}
