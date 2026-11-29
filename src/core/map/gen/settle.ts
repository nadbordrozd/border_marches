/**
 * Broad biomes (bead border_marches-bzc.186, the user: "the biome patches
 * on all the maps are a bit too small and jagged ... avoid these small
 * patches of one terrain in another"): the last pass over a finished map's
 * ground.
 *
 * It changes only which ground a land cell has. Water, obstacles, roads and
 * objects stay as they are, so it moves nothing and opens or closes no way.
 *
 * 1. Smooth: every land cell takes the ground with the most weight round it
 *    (a Gaussian vote of radius {@link REACH}), so the ragged cell outlines
 *    of the zone borders and the secondary patches become broad curves.
 * 2. No enclaves: a 4-connected region of one ground smaller than
 *    `minPatch` that touches another ground joins the neighbour it shares
 *    most edges with. Only a piece of land with no other ground beside it
 *    (an islet) may stay smaller.
 *
 * Some cells keep their ground ({@link keptGround}): a biome's sites stay on
 * their biome and the Candy and Deepforge buildings on their native ground
 * (gen/native-ground.ts). A small region round such a cell grows to
 * `minPatch` instead of being merged away. A naval map's strait reefs are
 * left out altogether, like water: they are drawn as rocks in the sea
 * (src/render/map/reefs.ts finds them by their grey rock).
 */
import { OBJECT_TYPES } from "../../../data/objectTypes.ts";
import { deriveSeed } from "../../rng.ts";
import type { ObjectTypeId } from "../../../data/objectTypes.ts";
import { objectCells } from "../types.ts";
import type { GameMap, MapObject, Terrain } from "../types.ts";
import { Grid, N4, N8, components, fbm } from "./grid.ts";
import { NATIVE_GROUND } from "./native-ground.ts";
import { T, TERRAIN_OF } from "./state.ts";

export interface SettleConfig {
  /** Fewest cells of a region of one ground that touches another ground. */
  readonly minPatch: number;
  /** Spread (cells) of the smoothing vote. */
  readonly sigma: number;
  /** Most cells a border is bent off its line, and over what length. */
  readonly bend: number;
  readonly bendScale: number;
}

/** How far (cells, each way) the smoothing vote reaches. */
const REACH = 3;

/** The landscapes whose sites stand nowhere else (catalogue `terrain`). */
const BIOMES: ReadonlySet<Terrain> = new Set([
  "volcanic",
  "snow",
  "sand",
  "frosting",
  "swamp",
]);

/** The ground an object's cells must keep, or undefined. */
function groundOf(o: MapObject): readonly Terrain[] | undefined {
  const type = o.data["type"];
  const listed =
    typeof type === "string"
      ? OBJECT_TYPES[type as ObjectTypeId]?.terrain
      : undefined;
  const only = listed?.length === 1 ? listed[0] : undefined;
  if (only !== undefined && BIOMES.has(only)) return [only];
  const faction = o.data["faction"];
  const native =
    typeof faction === "string" ? NATIVE_GROUND[faction] : undefined;
  return native === undefined ? undefined : [native.zone];
}

/**
 * The cells (row-major) that keep their ground: under a biome's sites and
 * under the native-ground buildings that stand on it.
 */
export function keptGround(map: GameMap): Set<number> {
  const out = new Set<number>();
  for (const o of map.objects) {
    const want = groundOf(o);
    if (want === undefined) continue;
    for (const [x, y] of objectCells(o)) {
      const i = y * map.width + x;
      const cell = map.cells[i];
      if (cell !== undefined && want.includes(cell.terrain)) out.add(i);
    }
  }
  return out;
}

/**
 * Step 1: the weighted vote, read from the ground as it was. The vote is
 * taken a little aside from the cell (a slow noise of `bend` cells), so a
 * long smoothed border curves instead of running ruler-straight.
 */
function smooth(
  g: Grid,
  ground: Uint8Array,
  fixed: Uint8Array,
  cfg: SettleConfig,
  seed: number,
): void {
  const { sigma, bend, bendScale } = cfg;
  const saltX = deriveSeed(seed, "noise", "settle-x") | 0;
  const saltY = deriveSeed(seed, "noise", "settle-y") | 0;
  const was = ground.slice();
  const vote = new Float64Array(TERRAIN_OF.length);
  for (let i = 0; i < g.n; i++) {
    const own = was[i] ?? 0;
    if (own === T.water || fixed[i] === 1) continue;
    const x = g.x(i);
    const y = g.y(i);
    // The centre of the vote, aside from the cell.
    const cx = x + (fbm(x, y, bendScale, saltX, 2) - 0.5) * 2 * bend;
    const cy = y + (fbm(x, y, bendScale, saltY, 2) - 0.5) * 2 * bend;
    vote.fill(0);
    const ox = Math.round(cx);
    const oy = Math.round(cy);
    for (let v = oy - REACH; v <= oy + REACH; v++) {
      for (let u = ox - REACH; u <= ox + REACH; u++) {
        if (!g.inside(u, v)) continue;
        const t = was[g.idx(u, v)] ?? 0;
        const d = (u - cx) ** 2 + (v - cy) ** 2;
        vote[t] = (vote[t] ?? 0) + Math.exp(-d / (2 * sigma * sigma));
      }
    }
    let best = own;
    for (let t = 0; t < T.water; t++) {
      if ((vote[t] ?? 0) > (vote[best] ?? 0) + 1e-9) best = t;
    }
    ground[i] = best;
  }
}

/** The 4-connected regions of one ground, over land. */
function regions(g: Grid, ground: Uint8Array): number[][] {
  const out: number[][] = [];
  for (let t = 0; t < T.water; t++) {
    if (!ground.includes(t)) continue;
    out.push(...components(g, (i) => ground[i] === t, 4).cells);
  }
  return out.sort((a, b) => a.length - b.length || (a[0] ?? 0) - (b[0] ?? 0));
}

/**
 * Grows a small region round kept cells to `min` cells, taking the
 * neighbouring land cell with most of the region round it each time; the
 * region's cells are fixed from then on. Returns whether it grew.
 */
function grow(
  g: Grid,
  ground: Uint8Array,
  fixed: Uint8Array,
  cells: readonly number[],
  min: number,
): boolean {
  const own = ground[cells[0] ?? 0] ?? 0;
  const inside = new Set(cells);
  const mx = cells.reduce((s, i) => s + g.x(i), 0) / cells.length;
  const my = cells.reduce((s, i) => s + g.y(i), 0) / cells.length;
  let grew = false;
  while (inside.size < min) {
    let best = -1;
    let bestScore = -Infinity;
    for (const i of inside) {
      for (const j of g.around(i, N4)) {
        if (inside.has(j) || fixed[j] === 1 || ground[j] === T.water) continue;
        const touching = g.around(j, N8).filter((k) => inside.has(k)).length;
        const score = touching * 100 - Math.hypot(g.x(j) - mx, g.y(j) - my);
        if (score > bestScore) {
          best = j;
          bestScore = score;
        }
      }
    }
    if (best < 0) break;
    ground[best] = own;
    inside.add(best);
    grew = true;
  }
  for (const i of inside) fixed[i] = 1;
  return grew;
}

/**
 * Step 2: smallest first, one region at a time, until every small region
 * left is an islet or cannot change. Each step either fixes more cells or
 * leaves one region fewer, so it ends.
 */
function mergeEnclaves(
  g: Grid,
  ground: Uint8Array,
  fixed: Uint8Array,
  min: number,
): void {
  const edges = new Int32Array(TERRAIN_OF.length);
  for (;;) {
    let changed = false;
    for (const cells of regions(g, ground)) {
      if (cells.length >= min) break;
      const own = ground[cells[0] ?? 0] ?? 0;
      edges.fill(0);
      for (const i of cells) {
        for (const j of g.around(i, N4)) {
          const t = ground[j] ?? 0;
          if (t !== own && t !== T.water) edges[t] = (edges[t] ?? 0) + 1;
        }
      }
      let best = -1;
      for (let t = 0; t < T.water; t++) {
        if ((edges[t] ?? 0) > (best < 0 ? 0 : (edges[best] ?? 0))) best = t;
      }
      if (best < 0) continue;
      if (cells.some((i) => fixed[i] === 1)) {
        changed = grow(g, ground, fixed, cells, min);
      } else {
        for (const i of cells) ground[i] = best;
        changed = true;
      }
      if (changed) break;
    }
    if (!changed) return;
  }
}

export interface SettleCells {
  /** Further cells that keep their ground (a named map's hand edits). */
  readonly painted?: Iterable<number>;
  /** The sea reefs: left as they are and counted as water. */
  readonly reefs?: Iterable<number>;
}

/**
 * Settles the ground of a finished map in place (see the module comment).
 * Returns how many cells changed.
 */
export function settleGround(
  map: GameMap,
  cfg: SettleConfig,
  keep: SettleCells = {},
): number {
  const g = new Grid(map.width, map.height);
  const ground = Uint8Array.from(map.cells, (c) => T[c.terrain]);
  const fixed = new Uint8Array(g.n);
  for (const i of keptGround(map)) fixed[i] = 1;
  for (const i of keep.painted ?? []) fixed[i] = 1;
  // A reef is a rock in the sea: it neither votes nor joins a region.
  for (const i of keep.reefs ?? []) ground[i] = T.water;
  smooth(g, ground, fixed, cfg, map.seed | 0);
  mergeEnclaves(g, ground, fixed, cfg.minPatch);
  let changed = 0;
  map.cells.forEach((cell, i) => {
    const terrain = TERRAIN_OF[ground[i] ?? 0];
    // A reef stood in as water: it keeps the ground it had.
    if (terrain === undefined || terrain === "water") return;
    if (terrain === cell.terrain) return;
    map.cells[i] = { ...cell, terrain };
    changed++;
  });
  return changed;
}
