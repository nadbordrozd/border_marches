/**
 * Inland lakes and streams (bead bzc.182, docs/design/MAP_COMPOSITION.md
 * section 14). The user: "add (passable) water streams as well as inland
 * lakes".
 *
 * Both are poured on a finished map (after its objects; a named map's after
 * its edits), so they move no object and shift no generated or authored
 * map.
 *
 * 1. Lakes (maps without a sea): irregular bodies of water of three size
 *    classes. They lie mostly where the woods stood (water blocks as the
 *    trees did) and spread onto open ground where there is room: an open
 *    cell is taken only away from objects, roads, corridors and town yards,
 *    and only if the ground stays joined round it and no way gets narrower
 *    than two cells ({@link mayDrown}), so nothing is cut off and no
 *    passage closes. Mountains are never touched.
 * 2. Streams: one cell wide, from a spring at a mountain or a lake's
 *    outflow to a lake, the sea, the map's edge or another stream. They
 *    block nothing (wading costs more, pathfinding.ts) and cross a road
 *    only straight on, where the road gets a bridge.
 *
 * Both take a {@link Liquid}, the rules of where a liquid may lie, and lava
 * (bead bzc.183, docs/design/MAP_COMPOSITION.md section 15) is poured by
 * the same two steps on volcanic ground, after the water and from a random
 * stream of its own:
 *
 * - lava lakes (`obstacle: "lava"`, on naval maps too) are shared out over
 *   each volcanic area; besides open ground and woods they may eat into a
 *   range (it blocked the same way), keeping every mountain left in its
 *   2x2 block;
 * - lava streams (`liquid: "lava"`, `molten` cells) run from a mountain or
 *   a lava lake to a lava lake, the map's edge or another lava stream.
 */
import { createRng, deriveSeed } from "../../rng.ts";
import type { Rng } from "../../rng.ts";
import { SMALL_MAP_SIDE } from "../../../data/naval.ts";
import { isPickup } from "../../game/site-state.ts";
import { TERRAINS, objectCells } from "../types.ts";
import type { GameMap, MapCell, MapStream, Terrain } from "../types.ts";
import { Grid, MinHeap, N4, N8, components, fbm } from "./grid.ts";

/** How much of one liquid is poured, and in what sizes. */
export interface PourConfig {
  /** Cells per lake, and per stream (one of each at least). */
  readonly cellsPerLake: number;
  readonly cellsPerStream: number;
  /** Lake sizes in cells (inclusive ranges): small, medium, large. */
  readonly lakeCells: ReadonlyArray<readonly [number, number]>;
  /** How often each size class is drawn. */
  readonly lakeWeights: readonly number[];
  /** Least and most cells of a stream. */
  readonly streamCells: readonly [number, number];
}

/** Water's amounts (per map cells), and lava's (per volcanic cells). */
export interface WatersConfig extends PourConfig {
  /** Off: no new lakes and no streams (a named map's base). */
  readonly enabled: boolean;
  /**
   * Lava (bead bzc.183): its lakes are counted per cells of each volcanic
   * area of at least `minRegion` cells, its streams per cells of all such.
   */
  readonly lava: PourConfig & { readonly minRegion: number };
}

/** Where a liquid may lie, and how gladly a lake starts there. */
export interface Liquid {
  /** Water fills cells as terrain; lava blocks volcanic ground. */
  readonly kind: "water" | "lava";
  /** Ground it never lies on (water never on lava's ground). */
  readonly never: ReadonlySet<Terrain>;
  /** Weight of a ground as the place a lake starts (absent: 1). */
  readonly liking: Readonly<Partial<Record<Terrain, number>>>;
}

/**
 * Water: never on volcanic ground (that is lava's), rarely in the desert,
 * a little more often on snow (frozen lakes) and in the swamp.
 */
export const WATER_LIQUID: Liquid = {
  kind: "water",
  never: new Set<Terrain>(["volcanic"]),
  liking: { sand: 0.2, badlands: 0.5, wasteland: 0.6, snow: 1.4, swamp: 1.4 },
};

/** Lava: on volcanic ground and nowhere else (bead bzc.183). */
export const LAVA_LIQUID: Liquid = {
  kind: "lava",
  never: new Set<Terrain>(TERRAINS.filter((t) => t !== "volcanic")),
  liking: {},
};

/** Whether a cell is part of a lake (or sea) of the liquid. */
function isBody(cell: MapCell | undefined, liquid: Liquid): boolean {
  return liquid.kind === "water"
    ? cell?.terrain === "water"
    : cell?.obstacle === "lava";
}

export interface WatersReport {
  /** Cells of each lake. */
  lakes: number[];
  /** Cells of each stream. */
  streams: number[];
}

/**
 * Cells a lake's open ground keeps from the things round it (Chebyshev).
 * Where it takes the place of woods it may lie against anything: they
 * blocked the same way.
 */
const KEEP = {
  object: 1,
  town: 3,
  start: 3,
  exit: 1,
  /** From other water, so lakes never merge into seas. */
  water: 2,
  /** From the map's edge. */
  edge: 1,
} as const;

/** Half-width of the window the ground must stay joined in. */
const WINDOW = 3;
/** Seeds tried for each lake before giving it up. */
const TRIES = 40;
/** Streams keep this far apart at their springs (Chebyshev). */
const SPRING_GAP = 7;
/** Most bridges on one stream, and the least stream between two. */
const MAX_BRIDGES = 2;
const BRIDGE_GAP = 7;
/**
 * Streams keep this far from a town's entrance, and from a start's (less on
 * the smallest maps).
 */
const STREAM_TOWN_GAP = 3;
const STREAM_HOME_GAP = { small: 7, other: 12 } as const;
/** Lava's areas are small: its streams may rise a little closer. */
const LAVA_SPRING_GAP = 5;
/** Lava keeps this far (Chebyshev) from ground that is not volcanic. */
const LAVA_GROUND_EDGE = 1;
/** Share of a stream's cells that may lie under trees. */
const WOODED = { water: 0.4, lava: 0.25 } as const;

interface Ctx {
  map: GameMap;
  g: Grid;
  rng: Rng;
  cfg: PourConfig;
  liquid: Liquid;
  /** Footprint cells of objects, and every object cell. */
  footprint: Uint8Array;
  taken: Uint8Array;
  corridor: Uint8Array;
}

/** What the lake grower works on: one flag per cell, kept up to date. */
interface Basin {
  g: Grid;
  rng: Rng;
  /** Cells no lake takes. */
  kept: Uint8Array;
  /** Open ground, and the part walked without a fight or a visit. */
  open: Uint8Array;
  quiet: Uint8Array;
  /** How much a lake shuns a cell (in cells of distance from its seed). */
  shun: (i: number) => number;
}

/** Marks the cells within `r` (Chebyshev) of i. */
function stamp(g: Grid, mask: Uint8Array, i: number, r: number): void {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const x = g.x(i) + dx;
      const y = g.y(i) + dy;
      if (g.inside(x, y)) mask[g.idx(x, y)] = 1;
    }
  }
}

/** 1 on dry, unblocked ground: no water, obstacle, prop or footprint. */
function openMask(ctx: Ctx): Uint8Array {
  const out = new Uint8Array(ctx.g.n);
  ctx.map.cells.forEach((c, i) => {
    if (
      c.terrain !== "water" &&
      c.obstacle === "none" &&
      c.prop !== true &&
      ctx.footprint[i] !== 1
    )
      out[i] = 1;
  });
  return out;
}

/**
 * The open ground a hero walks without a fight or a visit: pickups,
 * buildings' entrances and guards' zones of control are walls too.
 */
function quietMask(ctx: Ctx, open: Uint8Array): Uint8Array {
  const out = open.slice();
  for (const o of ctx.map.objects) {
    const e = o.y * ctx.g.w + o.x;
    if (o.kind === "monster") {
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (ctx.g.inside(o.x + dx, o.y + dy))
            out[ctx.g.idx(o.x + dx, o.y + dy)] = 0;
    } else if (o.kind !== "hero-start" && o.kind !== "buried") out[e] = 0;
    else if (isPickup(o)) out[e] = 0;
  }
  return out;
}

/** Whether (x, y) lies in an all-open 2x2 block, `gone` counted as shut. */
function wide(g: Grid, open: Uint8Array, i: number, gone: number): boolean {
  const x = g.x(i);
  const y = g.y(i);
  const is = (cx: number, cy: number): boolean => {
    if (!g.inside(cx, cy)) return false;
    const k = g.idx(cx, cy);
    return k !== gone && open[k] === 1;
  };
  for (const [ox, oy] of [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
  ] as const) {
    const bx = x + ox;
    const by = y + oy;
    if (is(bx, by) && is(bx + 1, by) && is(bx, by + 1) && is(bx + 1, by + 1))
      return true;
  }
  return false;
}

/**
 * Whether the open neighbours of `c` stay joined, in a window round it,
 * without it (a diagonal step needs one of its two sides).
 */
function joinedWithout(g: Grid, open: Uint8Array, c: number): boolean {
  const cx = g.x(c);
  const cy = g.y(c);
  const ok = (x: number, y: number): boolean =>
    g.inside(x, y) &&
    Math.abs(x - cx) <= WINDOW &&
    Math.abs(y - cy) <= WINDOW &&
    (x !== cx || y !== cy) &&
    open[g.idx(x, y)] === 1;
  const ring = g.around(c, N8).filter((j) => open[j] === 1);
  const first = ring[0];
  if (first === undefined) return true;
  const seen = new Set<number>([first]);
  const stack = [first];
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = g.x(i);
    const y = g.y(i);
    for (const [dx, dy] of N8) {
      if (!ok(x + dx, y + dy)) continue;
      if (dx !== 0 && dy !== 0 && !ok(x + dx, y) && !ok(x, y + dy)) continue;
      const j = g.idx(x + dx, y + dy);
      if (seen.has(j)) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return ring.every((j) => seen.has(j));
}

/**
 * Whether open cell `c` may go under: the ground round it stays joined
 * (both for any walk and for a walk without fights or visits) and every
 * neighbour that had room two cells across keeps it.
 */
function mayDrown(
  g: Grid,
  open: Uint8Array,
  quiet: Uint8Array,
  c: number,
): boolean {
  if (open[c] !== 1) return true;
  if (!joinedWithout(g, open, c)) return false;
  if (quiet[c] === 1 && !joinedWithout(g, quiet, c)) return false;
  return g
    .around(c, N8)
    .every(
      (j) => open[j] !== 1 || !wide(g, open, j, -1) || wide(g, open, j, c),
    );
}

/** The cells no lake may take. */
function lakeKept(ctx: Ctx): Uint8Array {
  const { map, g } = ctx;
  // Kept from open ground only.
  const dry = new Uint8Array(g.n);
  for (const o of map.objects) {
    const r = o.kind === "hero-start" ? KEEP.start : KEEP.object;
    for (const [x, y] of objectCells(o)) stamp(g, dry, g.idx(x, y), r);
    const exit = o.data["exit"];
    if (Array.isArray(exit))
      stamp(g, dry, g.idx(Number(exit[0]), Number(exit[1])), KEEP.exit);
  }
  const kept = new Uint8Array(g.n);
  map.cells.forEach((c, i) => {
    if (c.terrain === "water") stamp(g, kept, i, KEEP.water);
    const x = g.x(i);
    const y = g.y(i);
    if (
      c.obstacle === "mountain" ||
      c.prop === true ||
      c.road ||
      c.stream === true ||
      ctx.taken[i] === 1 ||
      ctx.liquid.never.has(c.terrain) ||
      Math.min(x, y, g.w - 1 - x, g.h - 1 - y) < KEEP.edge ||
      (c.obstacle !== "forest" && (ctx.corridor[i] === 1 || dry[i] === 1))
    )
      kept[i] = 1;
  });
  // A town's yard stays as it is.
  for (const o of map.objects)
    if (o.kind === "town") stamp(g, kept, g.idx(o.x, o.y), KEEP.town);
  return kept;
}

/**
 * Grows one lake from `seed` toward `size` cells, an irregular, stretched
 * and turned blob, open ground before woods. Returns its cells, or
 * undefined (nothing changed).
 */
function growLake(
  basin: Basin,
  seed: number,
  size: number,
  least: number,
): number[] | undefined {
  const { g, rng, kept, open, quiet } = basin;
  const angle = rng.float(0, Math.PI);
  const stretch = rng.float(0.7, 1.6);
  const salt = rng.int(1, 1 << 30);
  const sx = g.x(seed);
  const sy = g.y(seed);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const score = (i: number): number => {
    const dx = g.x(i) - sx;
    const dy = g.y(i) - sy;
    const u = dx * cos + dy * sin;
    const v = dy * cos - dx * sin;
    const noise = fbm(g.x(i), g.y(i), 3, salt, 2) - 0.5;
    return Math.hypot(u / stretch, v * stretch) + noise * 4.5 + basin.shun(i);
  };
  const open0 = open.slice();
  const quiet0 = quiet.slice();
  const lake: number[] = [];
  const queued = new Set<number>([seed]);
  const heap = new MinHeap();
  heap.push(0, seed);
  while (heap.size > 0 && lake.length < size) {
    const i = heap.pop().value;
    if (kept[i] === 1 || !mayDrown(g, open, quiet, i)) continue;
    lake.push(i);
    open[i] = 0;
    quiet[i] = 0;
    for (const j of g.around(i, N4)) {
      if (queued.has(j) || kept[j] === 1) continue;
      queued.add(j);
      heap.push(score(j), j);
    }
  }
  // Big enough and broad enough somewhere (never a mere crooked line).
  const inside = new Set(lake);
  const broad = lake.some(
    (i) =>
      g.x(i) + 1 < g.w &&
      inside.has(i + 1) &&
      inside.has(i + g.w) &&
      inside.has(i + g.w + 1),
  );
  if (lake.length < least || !broad) {
    open.set(open0);
    quiet.set(quiet0);
    return undefined;
  }
  return lake;
}

/** One lake (or stream) per this many map cells, one at least. */
function share(cells: number, per: number): number {
  return Math.max(1, Math.round(cells / per));
}

/** The lakes of a finished map, in the room its objects leave. */
function pourLakes(ctx: Ctx): number[] {
  const { map, g, rng, cfg, liquid } = ctx;
  const open = openMask(ctx);
  const kept = lakeKept(ctx);
  const basin: Basin = {
    g,
    rng,
    kept,
    open,
    quiet: quietMask(ctx, open),
    // Open ground first: a lake shows best on it.
    shun: (i) => (open[i] === 1 ? 0 : 1.5),
  };
  const flood = (i: number): void => {
    map.cells[i] = { terrain: "water", obstacle: "none", road: false };
  };
  const sizes: number[] = [];
  const count = share(g.n, cfg.cellsPerLake);
  for (let k = 0; k < count; k++) {
    // A start in open room is likelier.
    const seeds: number[] = [];
    const weights: number[] = [];
    for (let i = 0; i < g.n; i++) {
      if (kept[i] === 1) continue;
      let room = 0;
      let dry = 0;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const x = g.x(i) + dx;
          const y = g.y(i) + dy;
          if (!g.inside(x, y) || kept[g.idx(x, y)] === 1) continue;
          room++;
          if (open[g.idx(x, y)] === 1) dry++;
        }
      if (room < 8) continue;
      const ground = map.cells[i]?.terrain ?? "grass";
      seeds.push(i);
      weights.push(room * room * (1 + dry) * (liquid.liking[ground] ?? 1));
    }
    if (seeds.length === 0) break;
    // The size asked for, then smaller classes if it finds no room.
    let tier = rng.weighted(
      cfg.lakeCells.map((_, n) => n),
      cfg.lakeWeights,
    );
    let made: number[] | undefined;
    for (let t = 0; t < TRIES && made === undefined; t++) {
      if (t > 0 && t % 12 === 0 && tier > 0) tier--;
      const range = cfg.lakeCells[tier] ?? [9, 13];
      made = growLake(
        basin,
        rng.weighted(seeds, weights),
        rng.int(range[0], range[1]),
        range[0],
      );
    }
    if (made === undefined) continue;
    for (const i of made) flood(i);
    for (const i of takeStragglers(map, g, made, kept, liquid)) {
      flood(i);
      made.push(i);
    }
    sizes.push(made.length);
    // The next lake keeps its distance.
    for (const i of made) stamp(g, kept, i, KEEP.water);
  }
  return sizes;
}

/** A copse a lake cuts off this small, or smaller, goes under too. */
const STRAGGLE = 8;

/**
 * Trees a new lake left behind go under too (they blocked, and water does):
 * a tree with no other tree beside it, one joined to its wood or a range
 * only corner to corner across the water, and a copse of a few cells cut
 * off by the lake.
 */
function takeStragglers(
  map: GameMap,
  g: Grid,
  lake: readonly number[],
  kept: Uint8Array,
  liquid: Liquid,
): number[] {
  const wet = new Set(lake);
  const taken: number[] = [];
  const solid = (i: number): boolean =>
    !wet.has(i) &&
    !isBody(map.cells[i], liquid) &&
    map.cells[i]?.terrain !== "water" &&
    map.cells[i]?.obstacle !== "none";
  const solidAt = (x: number, y: number): boolean =>
    g.inside(x, y) && solid(g.idx(x, y));
  const tree = (i: number): boolean =>
    !wet.has(i) && map.cells[i]?.obstacle === "forest";
  const take = (i: number): void => {
    wet.add(i);
    taken.push(i);
  };
  /** The copse of `start`, if small and all trees that may go under. */
  const copse = (start: number): number[] => {
    const seen = new Set<number>([start]);
    const cells = [start];
    for (let k = 0; k < cells.length; k++) {
      for (const j of g.around(cells[k] ?? 0, N8)) {
        if (seen.has(j) || !solid(j)) continue;
        if (!tree(j) || kept[j] === 1) return [];
        seen.add(j);
        cells.push(j);
        if (cells.length > STRAGGLE) return [];
      }
    }
    return cells;
  };
  const queue = [...lake];
  for (let k = 0; k < queue.length; k++) {
    const w = queue[k] ?? 0;
    for (const t of g.around(w, N8)) {
      if (!tree(t) || kept[t] === 1) continue;
      const x = g.x(t);
      const y = g.y(t);
      const alone = g.around(t, N8).every((j) => !tree(j));
      // A corner-only join through a square that holds this water.
      const cornered = N8.some(([dx, dy]) => {
        if (dx === 0 || dy === 0 || !solidAt(x + dx, y + dy)) return false;
        if (solidAt(x + dx, y) || solidAt(x, y + dy)) return false;
        return wet.has(g.idx(x + dx, y)) || wet.has(g.idx(x, y + dy));
      });
      // Cell by cell from the water's side, so the lake stays one piece.
      const gone = (alone || cornered ? [t] : copse(t)).filter(
        (i) => !wet.has(i),
      );
      for (;;) {
        const next = gone.findIndex((i) =>
          g.around(i, N4).some((j) => wet.has(j)),
        );
        if (next < 0) break;
        const [i] = gone.splice(next, 1);
        if (i === undefined) break;
        take(i);
        queue.push(i);
      }
    }
  }
  return taken;
}

/** The cells no lava lake may take. */
function lavaKept(ctx: Ctx): Uint8Array {
  const { map, g } = ctx;
  // Kept from open ground only (woods and rock block as lava does).
  const dry = new Uint8Array(g.n);
  for (const o of map.objects) {
    const r = o.kind === "hero-start" ? KEEP.start : KEEP.object;
    for (const [x, y] of objectCells(o)) stamp(g, dry, g.idx(x, y), r);
    const exit = o.data["exit"];
    if (Array.isArray(exit))
      stamp(g, dry, g.idx(Number(exit[0]), Number(exit[1])), KEEP.exit);
  }
  const kept = new Uint8Array(g.n);
  map.cells.forEach((c, i) => {
    // Never beside water, and its crusted shore stays on volcanic ground.
    if (c.terrain === "water" || c.stream === true || c.obstacle === "lava")
      stamp(g, kept, i, KEEP.water);
    else if (ctx.liquid.never.has(c.terrain))
      stamp(g, kept, i, LAVA_GROUND_EDGE);
    const x = g.x(i);
    const y = g.y(i);
    if (
      c.prop === true ||
      c.road ||
      ctx.taken[i] === 1 ||
      Math.min(x, y, g.w - 1 - x, g.h - 1 - y) < KEEP.edge ||
      (c.obstacle === "none" && (ctx.corridor[i] === 1 || dry[i] === 1))
    )
      kept[i] = 1;
  });
  for (const o of map.objects)
    if (o.kind === "town") stamp(g, kept, g.idx(o.x, o.y), KEEP.town);
  return kept;
}

/**
 * Mountains a new lava lake left too thin go under too (they blocked, and
 * lava does): every mountain that lay in an all-mountain 2x2 block keeps
 * one (the smallest mountain is 2x2 cells). Returns the cells taken, or
 * undefined when one of them may not go under.
 */
function takeThinRock(
  map: GameMap,
  g: Grid,
  lake: readonly number[],
  kept: Uint8Array,
): number[] | undefined {
  const wet = new Set(lake);
  const taken: number[] = [];
  const square = (i: number, gone: ReadonlySet<number>): boolean => {
    const x = g.x(i);
    const y = g.y(i);
    const rock = (cx: number, cy: number): boolean => {
      if (!g.inside(cx, cy)) return false;
      const k = g.idx(cx, cy);
      return !gone.has(k) && map.cells[k]?.obstacle === "mountain";
    };
    return [
      [0, 0],
      [-1, 0],
      [0, -1],
      [-1, -1],
    ].some(([ox = 0, oy = 0]) => {
      const bx = x + ox;
      const by = y + oy;
      return (
        rock(bx, by) &&
        rock(bx + 1, by) &&
        rock(bx, by + 1) &&
        rock(bx + 1, by + 1)
      );
    });
  };
  const none = new Set<number>();
  const queue = [...lake];
  for (let k = 0; k < queue.length; k++) {
    for (const j of g.around(queue[k] ?? 0, N8)) {
      if (wet.has(j) || map.cells[j]?.obstacle !== "mountain") continue;
      if (!square(j, none) || square(j, wet)) continue;
      if (kept[j] === 1) return undefined;
      wet.add(j);
      taken.push(j);
      queue.push(j);
    }
  }
  return taken;
}

/** The volcanic areas (4-connected) big enough for lava, biggest first. */
function lavaAreas(map: GameMap, g: Grid, least: number): number[][] {
  return components(g, (i) => map.cells[i]?.terrain === "volcanic", 4)
    .cells.filter((c) => c.length >= least)
    .sort((a, b) => b.length - a.length);
}

/** The lava lakes of a finished map, shared out over its volcanic areas. */
function pourLava(ctx: Ctx, least: number): number[] {
  const { map, g, rng, cfg, liquid } = ctx;
  const open = openMask(ctx);
  const kept = lavaKept(ctx);
  const basin: Basin = {
    g,
    rng,
    kept,
    open,
    quiet: quietMask(ctx, open),
    // Open ground first, then the woods, a range last.
    shun: (i) => {
      const ob = map.cells[i]?.obstacle;
      return ob === "mountain" ? 2.5 : ob === "forest" ? 1 : 0;
    },
  };
  const flood = (i: number): void => {
    map.cells[i] = { terrain: "volcanic", obstacle: "lava", road: false };
    open[i] = 0;
    basin.quiet[i] = 0;
  };
  const sizes: number[] = [];
  for (const area of lavaAreas(map, g, least)) {
    const count = share(area.length, cfg.cellsPerLake);
    for (let k = 0; k < count; k++) {
      // A start in open room is likelier.
      const seeds: number[] = [];
      const weights: number[] = [];
      for (const i of area) {
        if (kept[i] === 1) continue;
        let room = 0;
        let dry = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const x = g.x(i) + dx;
            const y = g.y(i) + dy;
            if (!g.inside(x, y) || kept[g.idx(x, y)] === 1) continue;
            room++;
            if (open[g.idx(x, y)] === 1) dry++;
          }
        if (room < 6) continue;
        seeds.push(i);
        weights.push(room * room * (2 + dry));
      }
      if (seeds.length === 0) break;
      let tier = rng.weighted(
        cfg.lakeCells.map((_, n) => n),
        cfg.lakeWeights,
      );
      let made: number[] | undefined;
      for (let t = 0; t < TRIES && made === undefined; t++) {
        if (t > 0 && t % 10 === 0 && tier > 0) tier--;
        const range = cfg.lakeCells[tier] ?? [6, 10];
        const open0 = open.slice();
        const quiet0 = basin.quiet.slice();
        const lake = growLake(
          basin,
          rng.weighted(seeds, weights),
          rng.int(range[0], range[1]),
          range[0],
        );
        if (lake === undefined) continue;
        const rock = takeThinRock(map, g, lake, kept);
        // A lake that would eat half a range is no lake.
        if (rock === undefined || rock.length > lake.length / 2) {
          open.set(open0);
          basin.quiet.set(quiet0);
          continue;
        }
        made = [...lake, ...rock];
      }
      if (made === undefined) continue;
      const wood = takeStragglers(map, g, made, kept, liquid);
      made.push(...wood);
      for (const i of made) flood(i);
      sizes.push(made.length);
      // The next lake keeps its distance.
      for (const i of made) stamp(g, kept, i, KEEP.water);
    }
  }
  return sizes;
}

/** Deep water inside the new lakes: no land among the eight neighbours. */
function deepen(map: GameMap, g: Grid, before: Uint8Array): void {
  const deep = (i: number): boolean =>
    before[i] !== 1 &&
    map.cells[i]?.terrain === "water" &&
    g.around(i, N8).every((j) => map.cells[j]?.terrain === "water");
  for (const cells of components(g, deep, 8).cells) {
    if (cells.length < 3) continue;
    for (const i of cells) {
      const cell = map.cells[i];
      if (cell !== undefined) map.cells[i] = { ...cell, deep: true };
    }
  }
}

/**
 * One stream from `spring`: the cheapest winding way (over a noise field,
 * open ground before woods, roads only straight across) to each place it
 * could end, one of the fair-length ones picked. Returns its cells.
 */
function traceStream(
  ctx: Ctx,
  spring: number,
  blocked: Uint8Array,
  body: Int32Array,
  wetBy: Uint8Array,
  salt: number,
): number[] | undefined {
  const { map, g, rng, cfg } = ctx;
  const [least, most] = cfg.streamCells;
  const isRoad = (i: number): boolean => map.cells[i]?.road === true;
  /** Water bodies beside a cell. */
  const beside = (i: number): number[] =>
    g
      .around(i, N4)
      .flatMap((j) => ((body[j] ?? -1) >= 0 ? [body[j] ?? 0] : []));
  const own = new Set(beside(spring));
  const onEdge = (i: number): boolean =>
    g.x(i) === 0 || g.y(i) === 0 || g.x(i) === g.w - 1 || g.y(i) === g.h - 1;
  const dist = new Float64Array(g.n).fill(Infinity);
  const prev = new Int32Array(g.n).fill(-1);
  const steps = new Int32Array(g.n);
  const heap = new MinHeap();
  dist[spring] = 0;
  heap.push(0, spring);
  interface End {
    cell: number;
    /** The stream cell it joins (a confluence), or -1. */
    join: number;
    weight: number;
  }
  const ends: End[] = [];
  while (heap.size > 0) {
    const { priority, value: i } = heap.pop();
    if (priority > (dist[i] ?? Infinity)) continue;
    const length = (steps[i] ?? 0) + 1;
    if (length >= least && !isRoad(i)) {
      const far = Math.hypot(g.x(i) - g.x(spring), g.y(i) - g.y(spring));
      const water = beside(i).some((b) => !own.has(b));
      const join = g.around(i, N4).find((j) => wetBy[j] === 1) ?? -1;
      const weight = water ? 5 : join >= 0 ? 3 : onEdge(i) ? 2 : 0;
      if (weight > 0 && far >= least * 0.6)
        ends.push({ cell: i, join: water ? -1 : join, weight });
    }
    // It ends where it meets water, a stream or the edge.
    if (
      i !== spring &&
      (onEdge(i) ||
        beside(i).some((b) => !own.has(b) || length > 3) ||
        g.around(i, N4).some((j) => wetBy[j] === 1))
    )
      continue;
    if (length >= most) continue;
    for (const j of g.around(i, N4)) {
      if (blocked[j] === 1) continue;
      // A road is crossed straight: in on one side, out on the other.
      if (isRoad(i)) {
        const from = prev[i] ?? -1;
        if (isRoad(j) || from < 0 || j - i !== i - from) continue;
      }
      const cell = map.cells[j];
      const noise = fbm(g.x(j), g.y(j), 4, salt, 2);
      const cost =
        0.4 +
        noise * noise * 9 +
        (cell?.obstacle === "forest" ? 1.5 : 0) +
        (cell?.road === true ? 9 : 0) +
        (beside(j).length > 0 ? 2 : 0);
      const nd = priority + cost;
      if (nd < (dist[j] ?? Infinity)) {
        dist[j] = nd;
        prev[j] = i;
        steps[j] = length;
        heap.push(nd, j);
      }
    }
  }
  while (ends.length > 0) {
    const end = rng.weighted(
      ends,
      ends.map((e) => e.weight * (steps[e.cell] ?? 1) ** 3),
    );
    ends.splice(ends.indexOf(end), 1);
    const path: number[] = [];
    for (let k = end.cell; k >= 0; k = prev[k] ?? -1) path.push(k);
    path.reverse();
    if (end.join >= 0) path.push(end.join);
    const set = new Set(path);
    // No knots (a 2x2 of stream), and mostly in the open, where it shows.
    const knot = path.some(
      (i) =>
        g.x(i) + 1 < g.w &&
        set.has(i + 1) &&
        set.has(i + g.w) &&
        set.has(i + g.w + 1),
    );
    const wooded = path.filter((i) => map.cells[i]?.obstacle === "forest");
    if (knot || wooded.length > path.length * WOODED[ctx.liquid.kind]) continue;
    // A stream does not snake over a road: few bridges, well apart.
    const fords = path.flatMap((i, k) => (isRoad(i) ? [k] : []));
    if (
      fords.length > MAX_BRIDGES ||
      fords.some((k, n) => n > 0 && k - (fords[n - 1] ?? 0) < BRIDGE_GAP)
    )
      continue;
    return path;
  }
  return undefined;
}

function runStreams(ctx: Ctx, count: number): MapStream[] {
  const { map, g, rng, liquid } = ctx;
  const lava = liquid.kind === "lava";
  const blocked = new Uint8Array(g.n);
  map.cells.forEach((c, i) => {
    if (
      c.terrain === "water" ||
      c.obstacle === "mountain" ||
      c.prop === true ||
      liquid.never.has(c.terrain) ||
      ctx.taken[i] === 1
    )
      blocked[i] = 1;
  });
  // Under a guard a stream may run (it holds a ford).
  for (const o of map.objects) {
    if (o.kind !== "monster") continue;
    const i = g.idx(o.x, o.y);
    if (!lava || map.cells[i]?.terrain === "volcanic") blocked[i] = 0;
  }
  // Lava keeps off water and water's streams, and runs round its own lakes.
  if (lava)
    map.cells.forEach((c, i) => {
      if (c.terrain === "water" || c.stream === true)
        stamp(g, blocked, i, KEEP.water);
      if (c.obstacle === "lava") blocked[i] = 1;
    });
  for (const o of map.objects) {
    if (o.kind !== "town") continue;
    // The homes stay dry further out: wading would tell on a start's first
    // days.
    const home = typeof o.data["start"] === "number";
    const small = g.w <= SMALL_MAP_SIDE;
    const gap = !home
      ? STREAM_TOWN_GAP
      : STREAM_HOME_GAP[small ? "small" : "other"];
    stamp(g, blocked, g.idx(o.x, o.y), gap);
  }
  // The water bodies (ids per cell, -1 on land).
  const body = new Int32Array(g.n).fill(-1);
  components(g, (i) => isBody(map.cells[i], liquid), 4).cells.forEach(
    (cells, k) => {
      for (const i of cells) body[i] = k;
    },
  );
  const springs: number[] = [];
  for (let i = 0; i < g.n; i++) {
    const c = map.cells[i];
    if (c === undefined || blocked[i] === 1) continue;
    if (c.obstacle !== "none" || c.road) continue;
    const x = g.x(i);
    const y = g.y(i);
    if (Math.min(x, y, g.w - 1 - x, g.h - 1 - y) < 3) continue;
    const near = g.around(i, N4);
    if (
      near.some(
        (j) =>
          map.cells[j]?.obstacle === "mountain" || isBody(map.cells[j], liquid),
      )
    )
      springs.push(i);
  }
  const salt = rng.int(1, 1 << 30);
  const out: MapStream[] = [];
  const wetBy = new Uint8Array(g.n);
  const used: number[] = [];
  const shut = blocked.slice();
  for (const spring of rng.shuffle(springs)) {
    if (out.length >= count) break;
    if (shut[spring] === 1) continue;
    // A sea guard's cell is no spring (bead bzc.202: a stream began on one
    // and the map failed validation). Skipped here, not left out of the
    // list, so every other map's streams are drawn as before.
    if (map.cells[spring]?.terrain === "water") continue;
    const gap = lava ? LAVA_SPRING_GAP : SPRING_GAP;
    if (used.some((s) => g.cheb(s, spring) < gap)) continue;
    const path = traceStream(ctx, spring, shut, body, wetBy, salt + out.length);
    if (path === undefined) continue;
    const cells = path.map((i): [number, number] => [g.x(i), g.y(i)]);
    out.push(lava ? { cells, liquid: "lava" } : { cells });
    used.push(spring);
    for (const i of path) {
      wetBy[i] = 1;
      const cell = map.cells[i];
      if (cell !== undefined)
        map.cells[i] = lava
          ? { ...cell, stream: true, molten: true }
          : { ...cell, stream: true };
      // Later streams keep a cell's width away.
      stamp(g, shut, i, 1);
    }
  }
  return out;
}

export interface WatersOptions {
  /**
   * Cells kept clear of lakes (the pass and gap corridors, a named map's
   * painted ground).
   */
  keep?: Iterable<number>;
  /** Pour lakes (water's never on a naval map, which has its seas). */
  lakes?: boolean;
  /** Run streams. */
  streams?: boolean;
  liquid?: Liquid;
}

/** Pours lakes, streams or both on `map` in place. */
export function addWaters(
  map: GameMap,
  cfg: WatersConfig,
  options: WatersOptions = {},
): WatersReport {
  const report: WatersReport = { lakes: [], streams: [] };
  if (!cfg.enabled) return report;
  const liquid = options.liquid ?? WATER_LIQUID;
  const lava = liquid.kind === "lava";
  if (lava && !map.cells.some((c) => c.terrain === "volcanic")) return report;
  const pour: PourConfig = lava ? cfg.lava : cfg;
  const g = new Grid(map.width, map.height);
  const footprint = new Uint8Array(g.n);
  const taken = new Uint8Array(g.n);
  for (const o of map.objects) {
    for (const [x, y] of o.blocked) footprint[g.idx(x, y)] = 1;
    for (const [x, y] of objectCells(o)) taken[g.idx(x, y)] = 1;
    const exit = o.data["exit"];
    if (Array.isArray(exit)) taken[g.idx(Number(exit[0]), Number(exit[1]))] = 1;
  }
  const corridor = new Uint8Array(g.n);
  for (const i of options.keep ?? []) if (i >= 0 && i < g.n) corridor[i] = 1;
  const ctx: Ctx = {
    map,
    g,
    rng: createRng(deriveSeed(map.seed, "mapgen", lava ? "lava" : "waters")),
    cfg: pour,
    liquid,
    footprint,
    taken,
    corridor,
  };
  if (options.lakes === true && (lava || map.naval !== true)) {
    if (lava) report.lakes = pourLava(ctx, cfg.lava.minRegion);
    else {
      const before = Uint8Array.from(map.cells, (c) =>
        c.terrain === "water" ? 1 : 0,
      );
      report.lakes = pourLakes(ctx);
      deepen(map, g, before);
    }
  }
  if (options.streams === true) {
    // Lava's share is of the volcanic areas only.
    const room = lava
      ? lavaAreas(map, g, cfg.lava.minRegion).reduce(
          (sum, a) => sum + a.length,
          0,
        )
      : g.n;
    const streams =
      room > 0 ? runStreams(ctx, share(room, pour.cellsPerStream)) : [];
    if (streams.length > 0) map.streams = [...(map.streams ?? []), ...streams];
    report.streams = streams.map((s) => s.cells.length);
  }
  return report;
}

/**
 * Pours a finished map's lava lakes and streams (bead bzc.183) in place,
 * after its water; nothing on a map without volcanic ground.
 */
export function addLava(
  map: GameMap,
  cfg: WatersConfig,
  keep: Iterable<number> = [],
): WatersReport {
  return addWaters(map, cfg, {
    keep,
    lakes: true,
    streams: true,
    liquid: LAVA_LIQUID,
  });
}
