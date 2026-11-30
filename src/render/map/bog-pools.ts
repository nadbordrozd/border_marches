/**
 * Bog pools (bead border_marches-bzc.205): small murky pools of standing
 * water scattered sparsely over the open swamp, where a bubble now and then
 * rises, swells and pops. Drawing only: no map data, rules, hit testing or
 * hover know them.
 *
 * - The pool is a code-drawn flat piece (a few looks): murky green-olive
 *   water in a rim of wet mud, a shadow under its far bank, a soft band of
 *   sheen and a few duckweed flecks, painted with the ground (map-view.ts
 *   `drawFlats`), under every shadow and sprite. It is small (32-40 px
 *   across, under half a cell) and darker than the ground: never a lake,
 *   an object or a thing to take.
 * - Its bubbles (bursts of one to three, each swelling to a 7 px dome and
 *   popping as a bright ring) are an overlay drawn over the cached chunk,
 *   only for the visible pools, at the terrain motion's frame rate; nothing
 *   moves when the terrain is still (reduced motion, the setting off). The
 *   swamp's scenery pools ({@link BUBBLING_SCENERY}) bubble the same way.
 *
 * Placement is a pure function of the map, so a game never changes it: a
 * hashed roll per open swamp cell (no road, stream, forest, rock, prop,
 * object or decoration, not beside loose loot), no two pools in touching
 * cells, the pool inside its cell with a margin, off the cell's middle
 * (where pickups and heroes stand), off the shore and the lava, and off
 * the lone trees. The scenery and the small doodads give way to a pool
 * ({@link clearScenery}, {@link clearDoodads}).
 */
import { CELL_PX } from "../../assets/manifest";
import type { GameMap, MapObject } from "../../core/map/types";
import { cellField } from "./ground";
import type { GroundLayout, PixelImage } from "./ground";
import { hash4, hashUnit } from "./hash";
import { lavaDepth } from "./lava";
import type { DoodadPlacement } from "./doodads";
import { bucketed, footprint, lootCells } from "./scenery";
import type { Box, Scenery } from "./scenery";

const CELL = CELL_PX;

export const BOG_POOL = {
  /** The looks: drawn size, px. */
  looks: [
    { w: 32, h: 16 },
    { w: 36, h: 17 },
    { w: 40, h: 19 },
    { w: 34, h: 16 },
  ],
  /** Chance an open swamp cell holds a pool (before the spacing). */
  share: 0.32,
  /** A pool keeps this far inside its cell, px. */
  margin: 8,
  /** A pool's middle keeps this far from its cell's middle, px. */
  offCentre: 20,
  /** Clear space kept round a pool by the doodads and the scenery, px. */
  pad: 3,
  /** The ground's mean colour (art/bake/grounds.json swamp). */
  ground: [84, 82, 54],
  bubble: {
    /** One cycle of a bubble slot, ms. */
    periodMs: 3200,
    /** Share of cycles in which a slot bubbles. */
    lit: 0.75,
    /** One bubble, from the bead to the last ripple, ms. */
    lifeMs: 840,
    /** A cycle's burst: one bubble below the first share, two below the second, else three, one after another. */
    burst: [0.3, 0.75],
    /** Slots per pool: two, three in a pool this wide or wider. */
    wide: 38,
    /** Bubble colours (CSS): the film, its rim, the highlight, the ripple. */
    film: "rgba(150, 172, 128, 0.6)",
    edge: "rgba(192, 210, 166, 0.95)",
    bright: "rgba(240, 248, 220, 1)",
    ripple: "rgba(168, 188, 144, 0.6)",
  },
} as const;

type Rgb = readonly [number, number, number];

/** A pool look as drawn: its pixels and where its bubbles may rise. */
export interface PoolArt {
  readonly image: PixelImage;
  /** Bubble slots in the image, px: every stage of a bubble is in water. */
  readonly slots: readonly (readonly [number, number])[];
}

/** A placed pool. */
export interface BogPool {
  readonly look: number;
  /** Drawn rectangle, world px; always the look's own size. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The cell its middle lies in. */
  readonly col: number;
  readonly row: number;
  /** Its bubble slots, world px. */
  readonly bubbles: readonly PoolBubble[];
}

/** A bubble slot of a placed pool. */
export interface PoolBubble {
  readonly x: number;
  readonly y: number;
  /** Phase in [0, 1). */
  readonly phase: number;
  /** A per-slot salt for the cycle draws. */
  readonly seed: number;
}

/** The image key of a pool look. */
export const poolKey = (look: number): string => `bog-pool-${look}`;

// ---------------------------------------------------------------- bubbles

/** How a bubble pixel is lit. */
export type BubbleTone = "film" | "edge" | "bright" | "ripple";

/** A pixel of a bubble: offset from its slot (or world px) and its tone. */
type Dot = readonly [number, number, BubbleTone];

/** The pixels of an ellipse of radii `rx`, `ry` round (0, 0). */
function ellipse(rx: number, ry: number): Set<string> {
  const out = new Set<string>();
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy += 1)
    for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx += 1)
      if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) out.add(`${dx},${dy}`);
  return out;
}

const cells = (set: Set<string>): [number, number][] =>
  [...set].map((k) => k.split(",").map(Number) as [number, number]);

/** Whether a pixel of `set` has a side neighbour outside it. */
const onBorder = (set: Set<string>, dx: number, dy: number): boolean =>
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([ax = 0, ay = 0]) => !set.has(`${dx + ax},${dy + ay}`));

/**
 * A bubble: a dome of film with a lighter rim and, if given, a highlight
 * pixel (at its lower left, where the light comes from).
 */
function bubbleDots(
  rx: number,
  ry: number,
  light?: readonly [number, number],
): Dot[] {
  const set = ellipse(rx, ry);
  return cells(set).map(([dx, dy]) => [
    dx,
    dy,
    light !== undefined && dx === light[0] && dy === light[1]
      ? "bright"
      : onBorder(set, dx, dy)
        ? "edge"
        : "film",
  ]);
}

/** A ring, broken in a few places. */
function ringDots(
  rx: number,
  ry: number,
  tone: BubbleTone,
  gap: number,
): Dot[] {
  const set = ellipse(rx, ry);
  return cells(set)
    .filter(([dx, dy]) => onBorder(set, dx, dy))
    .filter(([dx, dy]) => (((dx * 3 + dy * 7) % gap) + gap) % gap !== 0)
    .map(([dx, dy]) => [dx, dy, tone]);
}

/**
 * The stages of a bubble (offsets from its slot): a bead rising, the
 * swelling, the full bubble (7 x 7, lit at its lower left), the pop as a
 * short bright ring, and a wider ring of ripple.
 */
const STAGES: readonly (readonly Dot[])[] = [
  [],
  [
    [-1, -1, "film"],
    [0, -1, "film"],
    [-1, 0, "film"],
    [0, 0, "edge"],
  ],
  bubbleDots(2.5, 2.2, [-1, 1]),
  bubbleDots(3.6, 3.1, [-2, 1]),
  ringDots(4.6, 3.6, "bright", 5),
  ringDots(5.8, 4.2, "ripple", 4),
];

/** Where each stage ends in a bubble's life (shares of `lifeMs`). */
const STAGE_ENDS = [0.1, 0.28, 0.6, 0.76, 1] as const;

/**
 * The stage of a pool bubble at time `t` (ms): 0 none, 1 a bead, 2 a
 * swelling, 3 the bubble, 4 the pop, 5 the ripple. Each cycle a slot
 * bubbles or not by a hash, in a burst of one to three bubbles one after
 * another, so the pools stir out of step. Still (t <= 0): none.
 */
export function poolBubbleStage(slot: PoolBubble, t: number): number {
  if (t <= 0) return 0;
  const { periodMs, lit, lifeMs, burst } = BOG_POOL.bubble;
  const u = t / periodMs + slot.phase;
  const cycle = Math.floor(u);
  if (hashUnit(slot.seed | 0, cycle, 0xb0c) >= lit) return 0;
  const roll = hashUnit(slot.seed | 0, cycle, 0xb0d);
  const count = roll < burst[0] ? 1 : roll < burst[1] ? 2 : 3;
  const ms = (u - cycle) * periodMs;
  const bubble = Math.floor(ms / lifeMs);
  if (bubble >= count) return 0;
  const k = (ms - bubble * lifeMs) / lifeMs;
  const stage = STAGE_ENDS.findIndex((end) => k < end);
  return stage < 0 ? 0 : stage + 1;
}

/** The pixels of a bubble at a stage, world px, with their tones. */
export function poolBubbleDots(slot: PoolBubble, stage: number): Dot[] {
  return (STAGES[stage] ?? []).map(([dx, dy, tone]) => [
    slot.x + dx,
    slot.y + dy,
    tone,
  ]);
}

/** Every pixel a bubble ever lights, world px (its visibility test). */
export function poolBubbleReach(slot: PoolBubble): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const stage of STAGES)
    for (const [dx, dy] of stage) {
      const key = `${dx},${dy}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push([slot.x + dx, slot.y + dy]);
    }
  return out;
}

/**
 * Bubble slots in a picture of water: up to `want` points, apart, where
 * every stage of a bubble lies on `isWater` pixels, picked by a hash.
 */
export function bubbleSlots(
  w: number,
  h: number,
  isWater: (x: number, y: number) => boolean,
  want: number,
  salt: number,
): [number, number][] {
  const candidates: [number, number, number][] = [];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const ok = STAGES.every((stage) =>
        stage.every(([dx, dy]) => isWater(x + dx, y + dy)),
      );
      if (ok) candidates.push([x, y, hash4(salt, x, y, 0xb094)]);
    }
  candidates.sort((p, q) => p[2] - q[2]);
  const slots: [number, number][] = [];
  for (const [x, y] of candidates) {
    if (slots.length >= want) break;
    if (slots.some(([sx, sy]) => Math.abs(sx - x) < 7 && Math.abs(sy - y) < 3))
      continue;
    slots.push([x, y]);
  }
  return slots;
}

/**
 * The swamp's scenery pools (assets/scenery.ts) whose water bubbles like
 * the bog pools' (bead bzc.205).
 */
export const BUBBLING_SCENERY: ReadonlySet<string> = new Set([
  "duckweed-pool",
  "lily-pool",
]);

/**
 * Whether a pixel of a scenery pool is open water: its teal (blue at least
 * a little over red, green over red), neither the dark outline nor a light
 * pad, fleck or reed.
 */
export function isPoolWater(r: number, g: number, b: number): boolean {
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return b >= r + 6 && g >= r && l >= 45 && l <= 140;
}

/**
 * The bubble slots of a scenery pool image (as drawn, toned): open water
 * ({@link isPoolWater}) under every stage, one slot per 40 px of width, at
 * most three.
 */
export function sceneryBubbleSlots(
  image: PixelImage,
  salt: number,
): [number, number][] {
  const { width: w, height: h, data } = image;
  const water = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const o = (y * w + x) * 4;
    return (
      data[o + 3] === 255 &&
      isPoolWater(data[o] ?? 0, data[o + 1] ?? 0, data[o + 2] ?? 0)
    );
  };
  return bubbleSlots(w, h, water, Math.min(3, Math.ceil(w / 40)), salt);
}

/** A bubble slot at `x`, `y` (world px) with a phase from a hash. */
export function bubbleAt(
  x: number,
  y: number,
  a: number,
  b: number,
  k: number,
): PoolBubble {
  const seed = hash4(a, b, k, 0xb0c2);
  return { x, y, phase: ((seed >>> 8) & 0xffff) / 65536, seed };
}

// -------------------------------------------------------------------- art

const scale = (c: Rgb, k: number, add: Rgb = [0, 0, 0]): Rgb => [
  Math.round(c[0] * k + add[0]),
  Math.round(c[1] * k + add[1]),
  Math.round(c[2] * k + add[2]),
];

const arts = new Map<number, PoolArt>();

/**
 * A pool look, drawn by code: a rounded, slightly wobbly oval of murky
 * green-olive water in a two-step rim of wet mud (darker at the water, near
 * the ground's own colour outside), a shadow under its far bank, shallower
 * water toward the near bank, a soft band of sheen and a few flecks of
 * duckweed. Darker than the ground, never blue. Cached.
 */
export function poolArt(look: number): PoolArt {
  const cached = arts.get(look);
  if (cached !== undefined) return cached;
  const size = BOG_POOL.looks[look % BOG_POOL.looks.length] ?? {
    w: 34,
    h: 16,
  };
  const { w, h } = size;
  const ground = BOG_POOL.ground;
  const outerMud = scale(ground, 0.84);
  const mud = scale(ground, 0.68);
  const lowBank = scale(ground, 0.9);
  const water = scale(ground, 0.6, [8, 19, 8]);
  const deep = scale(ground, 0.5, [4, 12, 6]);
  const shallow = scale(ground, 0.66, [9, 20, 8]);
  const sheen = scale(ground, 0.8, [10, 24, 12]);
  const softSheen = scale(ground, 0.7, [9, 22, 10]);
  const weed: Rgb = [92, 112, 50];
  const darkWeed: Rgb = [74, 92, 42];
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const rx = w / 2 - 0.3;
  const ry = h / 2 - 0.3;
  const a = hashUnit(look, 1, 0xb091) * Math.PI * 2;
  const b = hashUnit(look, 2, 0xb091) * Math.PI * 2;
  /** Distance from the middle, 1 at the pool's rim (a superellipse). */
  const reach = (x: number, y: number): number => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    const th = Math.atan2(ny, nx);
    const wobble =
      1 + 0.08 * Math.sin(2 * th + a) + 0.05 * Math.sin(3 * th + b);
    const p = 2.4;
    return (Math.abs(nx) ** p + Math.abs(ny) ** p) ** (1 / p) / wobble;
  };
  const WATER = 0.76;
  const isWater = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h && reach(x, y) <= WATER;
  const data = new Uint8ClampedArray(w * h * 4);
  const put = (x: number, y: number, c: Rgb): void => {
    const o = (y * w + x) * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  };
  const deepAt = (x: number, y: number): boolean =>
    !isWater(x, y - 1) || !isWater(x, y - 2);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const d = reach(x, y);
      if (d > 1) continue;
      if (d > WATER) {
        // The rim of wet mud, fading out to the ground's colour; the near
        // bank (below the water) catches a little light.
        if (isWater(x, y - 1) || isWater(x, y - 2)) put(x, y, lowBank);
        else put(x, y, d > 0.9 ? outerMud : mud);
        continue;
      }
      // Under the far bank the water lies in shadow; toward the near bank
      // it is shallower.
      if (deepAt(x, y)) put(x, y, deep);
      else put(x, y, y > cy + ry * 0.42 ? shallow : water);
    }
  // A soft band of sheen across the near half, toward the light (lower
  // left): a lighter row with softer ends, a fainter row under its middle.
  const sy = Math.round(cy + ry * 0.22);
  const x0 = Math.round(cx - rx * 0.5);
  const x1 = Math.round(cx + rx * 0.2);
  for (let x = x0; x <= x1; x += 1) {
    if (!isWater(x, sy) || !isWater(x, sy + 1) || deepAt(x, sy)) continue;
    put(x, sy, x - x0 < 2 || x1 - x < 2 ? softSheen : sheen);
    if (x - x0 >= 3 && x1 - x >= 5) put(x, sy + 1, softSheen);
  }
  // A few flecks of duckweed drifted toward the rim.
  let flecks = 0;
  for (let k = 0; k < 80 && flecks < 4; k += 1) {
    const x = Math.floor(hashUnit(look, k, 0xb092) * w);
    const y = Math.floor(hashUnit(k, look, 0xb093) * h);
    const d = reach(x, y);
    if (d < 0.5 || d > WATER - 0.04 || deepAt(x, y)) continue;
    put(x, y, weed);
    if (isWater(x + 1, y) && hashUnit(x, y, 0xb095) < 0.6)
      put(x + 1, y, darkWeed);
    flecks += 1;
  }
  const want = w >= BOG_POOL.bubble.wide ? 3 : 2;
  const slots = bubbleSlots(w, h, isWater, want, look);
  const art: PoolArt = { image: { width: w, height: h, data }, slots };
  arts.set(look, art);
  return art;
}

// -------------------------------------------------------------- placement

const unit = (a: number, b: number, salt: number): number =>
  hash4(a, b, salt, 0xb0c1) / 0x1_0000_0000;

/**
 * Whether a cell may hold a pool: open swamp, no road, stream, obstacle
 * (forest, rock), prop, object or decoration.
 */
function openSwampCell(
  map: GameMap,
  featured: ReadonlySet<number>,
  index: number,
): boolean {
  const cell = map.cells[index];
  return (
    cell !== undefined &&
    cell.terrain === "swamp" &&
    cell.obstacle === "none" &&
    !cell.road &&
    cell.stream !== true &&
    cell.prop !== true &&
    !featured.has(index)
  );
}

/**
 * The bog pools of a map. `featured` cells (objects and the map's own
 * decorations) stay bare; `keep` boxes (the lone trees) are never covered.
 */
export function placeBogPools(
  map: GameMap,
  layout: GroundLayout,
  featured: ReadonlySet<number>,
  objects: readonly MapObject[],
  keep: readonly Box[] = [],
): BogPool[] {
  if (!map.cells.some((c) => c.terrain === "swamp")) return [];
  const { share, margin, offCentre, pad, looks } = BOG_POOL;
  const loot = lootCells(map, objects);
  const taken = bucketed(keep);
  const held = new Set<number>();
  const out: BogPool[] = [];
  for (let row = 0; row < map.height; row += 1)
    for (let col = 0; col < map.width; col += 1) {
      const index = row * map.width + col;
      if (!openSwampCell(map, featured, index) || loot.has(index)) continue;
      if (unit(col, row, 1) >= share) continue;
      // Sparse: never two pools in touching cells.
      let near = false;
      for (let dy = -1; dy <= 0 && !near; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1)
          if (held.has((row + dy) * map.width + col + dx)) near = true;
      if (near) continue;
      const look = Math.floor(unit(col, row, 2) * looks.length);
      const size = looks[look] ?? looks[0];
      // A few tries at a spot inside the cell, off its middle.
      for (let k = 0; k < 6; k += 1) {
        const x =
          col * CELL +
          margin +
          Math.floor(unit(col, row, 10 + k) * (CELL - 2 * margin - size.w));
        const y =
          row * CELL +
          margin +
          Math.floor(unit(col, row, 20 + k) * (CELL - 2 * margin - size.h));
        const mx = x + size.w / 2 - (col * CELL + CELL / 2);
        const my = y + size.h / 2 - (row * CELL + CELL / 2);
        if (Math.hypot(mx, my) < offCentre) continue;
        const box = {
          x0: x - pad,
          y0: y - pad,
          x1: x + size.w + pad,
          y1: y + size.h + pad,
        };
        if (taken.any(box)) continue;
        // Off the shore and the lava.
        const corners: [number, number][] = [
          [box.x0, box.y0],
          [box.x1 - 1, box.y0],
          [box.x0, box.y1 - 1],
          [box.x1 - 1, box.y1 - 1],
        ];
        const dry = corners.every(
          ([px, py]) =>
            cellField(layout.land, map.width, map.height, px, py).f >= 0.8 &&
            (layout.lava === null || lavaDepth(layout.lava, px, py) <= -14),
        );
        if (!dry) continue;
        const art = poolArt(look);
        const bubbles = art.slots.map(([sx, sy], s) =>
          bubbleAt(x + sx, y + sy, col, row, s),
        );
        out.push({ look, x, y, w: size.w, h: size.h, col, row, bubbles });
        held.add(index);
        break;
      }
    }
  return out;
}

/**
 * The scenery with the pieces in a pool's way left out: a patch under it, a
 * clump standing in it (its foot on the pool); a clump whose top only rises
 * over a pool's far side stays.
 */
export function clearScenery(
  scenery: Scenery,
  pools: readonly BogPool[],
): Scenery {
  if (pools.length === 0) return scenery;
  const wet = wetBoxes(pools);
  return {
    patches: scenery.patches.filter((p) => !wet.any(footprint(p, "patch"))),
    clumps: scenery.clumps.filter((p) => !wet.any(footprint(p, "clump"))),
  };
}

/** A lone tree of the doodad layer (a canopy tree), which no pool covers. */
export const isLoneTree = (d: DoodadPlacement): boolean =>
  d.spec.key.startsWith("tree-");

/**
 * The doodads with the small ones in a pool's way left out (a bush, a
 * stone or a flower on the pool); the lone trees always stay (the pools
 * keep off them).
 */
export function clearDoodads(
  doodads: readonly DoodadPlacement[],
  pools: readonly BogPool[],
): DoodadPlacement[] {
  if (pools.length === 0) return [...doodads];
  const wet = wetBoxes(pools);
  return doodads.filter(
    (d) =>
      isLoneTree(d) ||
      !wet.any({ x0: d.x, y0: d.y, x1: d.x + d.w, y1: d.y + d.h }),
  );
}

/** The pools' boxes with their clear space round them. */
function wetBoxes(pools: readonly BogPool[]): { any(box: Box): boolean } {
  const { pad } = BOG_POOL;
  return bucketed(
    pools.map((p) => ({
      x0: p.x - pad,
      y0: p.y - pad,
      x1: p.x + p.w + pad,
      y1: p.y + p.h + pad,
    })),
  );
}
