/**
 * Scenery (bead border_marches-bzc.194): larger non-blocking pieces the
 * renderer strews over open ground so it is broken up as on a Heroes II
 * map. Drawing only: no map data, rules, hit testing or hover know them.
 *
 * - A patch is a wide flat piece (a drift of flowers, grass tufts, a puddle,
 *   pebbles). It is painted with the ground, under every shadow and sprite.
 * - A clump is a low standing piece (a bush, a stump, a log, rocks, reeds),
 *   drawn with the trees and doodads, sorted by its foot.
 *
 * Neither ever lies on water, a road, an obstacle, an object or a
 * decoration of the map, and a piece stays on its own ground. Clumps also
 * keep a cell away from loose loot and off the middle column of a cell,
 * where pickups stand, so nothing reads as a thing to take.
 *
 * Placement is one hashed candidate per grid square, kept with a
 * probability from the ground's share times a slow noise field (thickets
 * and bare stretches): a pure function of the map, so a game never changes
 * it (bead bzc.106).
 */
import { CELL_PX } from "../../assets/manifest";
import { SCENERY_ASSETS } from "../../assets/scenery";
import type { SceneryAsset, SceneryLayer } from "../../assets/scenery";
import type { GameMap, MapObject } from "../../core/map/types";
import { decorationCells, objectCells } from "../../core/map/types";
import { decorationKind } from "../../data/decorations";
import type { DoodadPlacement } from "./doodads";
import { lavaDepth } from "./lava";
import { cellField } from "./ground";
import type { GroundLayout } from "./ground";
import { hash4 } from "./hash";
import { drift } from "./road";

const CELL = CELL_PX;

export interface SceneryPlacement {
  readonly asset: SceneryAsset;
  /** Drawn rectangle, world px; always the image's own size. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The cell its middle (patch) or foot (clump) lies in. */
  readonly col: number;
  readonly row: number;
}

export interface Scenery {
  readonly patches: readonly SceneryPlacement[];
  readonly clumps: readonly SceneryPlacement[];
}

/** A world box: [x0, x1) x [y0, y1). */
export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export const SCENERY = {
  /** Candidate spacing of each layer, px. */
  grid: {
    patch: { x: 76, y: 56 },
    clump: { x: 44, y: 40 },
  },
  /** Chance a candidate is kept, before the noise field. */
  share: { patch: 0.8, clump: 0.85 },
  /** Closest two clump feet stand, px. */
  clumpGap: 54,
  /** Two pieces of one look keep this far apart, px. */
  repeatGap: 230,
  /** The share of its weight a look keeps beside one of its own. */
  repeatShare: 0.15,
  /** A clump's foot keeps this far from its cell's middle column, px. */
  offCentre: 13,
  /** Share of a piece's sides a cell test leaves out (its ragged rim). */
  inset: { patch: 0.22, clump: 0.12 },
} as const;

/** Patches of water (puddles and pools), which no clump stands in. */
const POOL = /puddle|pool/;

/** The pickup-seated catalogue types a clump keeps a cell away from. */
const LOOT_TYPES: ReadonlySet<unknown> = new Set([
  "resource-pile",
  "treasure-chest",
  "campfire",
  "loose-artifact",
  "loose-scroll",
  "mystery-bag",
  "sealed-box",
  "event-tile",
]);

const unit = (a: number, b: number, salt: number): number =>
  hash4(a, b, salt, 0x5ce4) / 0x1_0000_0000;

/** Cells of and round every loose thing on the map. */
export function lootCells(
  map: GameMap,
  objects: readonly MapObject[],
): Set<number> {
  const out = new Set<number>();
  for (const obj of objects) {
    if (
      obj.kind !== "pickup" &&
      obj.kind !== "artifact" &&
      !LOOT_TYPES.has(obj.data["type"])
    )
      continue;
    for (const [x, y] of objectCells(obj))
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) {
          const cx = x + dx;
          const cy = y + dy;
          if (cx >= 0 && cy >= 0 && cx < map.width && cy < map.height)
            out.add(cy * map.width + cx);
        }
  }
  return out;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** The part of a piece that lies on the ground (what the cell test reads). */
export function footprint(p: SceneryPlacement, layer: SceneryLayer): Box {
  const side = Math.round(p.w * SCENERY.inset[layer]);
  // A clump stands on its lower part; its top rises over what is behind.
  const top = layer === "clump" ? Math.round(p.h * 0.4) : 2;
  return {
    x0: p.x + side,
    y0: p.y + top,
    x1: p.x + p.w - side,
    y1: p.y + p.h - 2,
  };
}

interface Field {
  readonly map: GameMap;
  readonly layout: GroundLayout;
  readonly featured: ReadonlySet<number>;
}

/**
 * Whether every cell under `box` is bare ground of `terrain`: no road, no
 * stream, no object or decoration. Woods and rock are allowed at the rim (their trees
 * and peaks are drawn over a patch, and a bush at a forest's edge belongs);
 * the cell a piece stands in is always open (placeLayer).
 */
function clear(
  { map, layout, featured }: Field,
  box: Box,
  terrain: string,
): boolean {
  if (
    box.x0 < 0 ||
    box.y0 < 0 ||
    box.x1 > map.width * CELL ||
    box.y1 > map.height * CELL
  )
    return false;
  const cx1 = Math.floor((box.x1 - 1) / CELL);
  const cy1 = Math.floor((box.y1 - 1) / CELL);
  for (let cy = Math.floor(box.y0 / CELL); cy <= cy1; cy += 1)
    for (let cx = Math.floor(box.x0 / CELL); cx <= cx1; cx += 1) {
      const index = cy * map.width + cx;
      const cell = map.cells[index];
      if (
        cell === undefined ||
        cell.terrain !== terrain ||
        cell.road ||
        cell.stream === true ||
        cell.obstacle === "lava" ||
        featured.has(index)
      )
        return false;
    }
  // Off the shore: the drawn water runs into the land cells beside it.
  for (const [x, y] of [
    [box.x0, box.y0],
    [box.x1 - 1, box.y0],
    [box.x0, box.y1 - 1],
    [box.x1 - 1, box.y1 - 1],
  ] as const)
    if (
      cellField(layout.land, map.width, map.height, x, y).f < 0.8 ||
      (layout.lava !== null && lavaDepth(layout.lava, x, y) > -14)
    )
      return false;
  return true;
}

/** The pieces of one layer, in scan order. */
function placeLayer(
  field: Field,
  layer: SceneryLayer,
  pools: ReadonlyMap<string, readonly SceneryAsset[]>,
  reject: (p: SceneryPlacement, baseX: number, baseY: number) => boolean,
): SceneryPlacement[] {
  const { map } = field;
  const grid = SCENERY.grid[layer];
  const salt = layer === "patch" ? 100 : 200;
  const cols = Math.ceil((map.width * CELL) / grid.x);
  const rows = Math.ceil((map.height * CELL) / grid.y);
  const out: SceneryPlacement[] = [];
  /** Placed pieces by grid square, for the spacing and repeat tests. */
  const placed = new Map<number, [SceneryPlacement, number, number]>();
  const reach = Math.ceil(SCENERY.repeatGap / Math.min(grid.x, grid.y));
  for (let gj = 0; gj < rows; gj += 1)
    for (let gi = 0; gi < cols; gi += 1) {
      const bx = Math.round((gi + unit(gi, gj, salt + 1)) * grid.x);
      const by = Math.round((gj + unit(gi, gj, salt + 2)) * grid.y);
      const col = Math.floor(bx / CELL);
      // A clump's foot on a cell's top edge stands in the cell above.
      const row = Math.floor((layer === "clump" ? by - 1 : by) / CELL);
      if (col >= map.width || row < 0 || row >= map.height) continue;
      const stood = map.cells[row * map.width + col];
      if (stood === undefined || stood.obstacle !== "none") continue;
      const terrain = stood.terrain;
      const pool = pools.get(terrain);
      if (pool === undefined) continue;
      const noise = drift(bx, by, CELL * 3.4, salt + 7);
      if (unit(gi, gj, salt + 3) >= SCENERY.share[layer] * (0.75 + 0.5 * noise))
        continue;
      // Neighbours already placed: the gap, and the looks to avoid.
      const used = new Set<string>();
      let crowded = false;
      for (let dj = -reach; dj <= 0; dj += 1)
        for (let di = -reach; di <= reach; di += 1) {
          if (dj === 0 && di >= 0) break;
          if (gi + di < 0 || gi + di >= cols || gj + dj < 0) continue;
          const other = placed.get((gj + dj) * cols + gi + di);
          if (other === undefined) continue;
          const [piece, ox, oy] = other;
          const d2 = (ox - bx) ** 2 + (oy - by) ** 2;
          if (layer === "clump" && d2 < SCENERY.clumpGap ** 2) crowded = true;
          if (d2 < SCENERY.repeatGap ** 2) used.add(piece.asset.key);
        }
      if (crowded) continue;
      // A look already near is much rarer (its weight still counts).
      const weight = (a: SceneryAsset): number =>
        a.weight * (used.has(a.key) ? SCENERY.repeatShare : 1);
      const total = pool.reduce((sum, a) => sum + weight(a), 0);
      let roll = unit(gi, gj, salt + 4) * total;
      // Try the rolled look, then the next ones (a narrower one may fit).
      let start = pool.findIndex((a) => (roll -= weight(a)) < 0);
      if (start < 0) start = 0;
      for (let k = 0; k < Math.min(3, pool.length); k += 1) {
        const asset = pool[(start + k) % pool.length] as SceneryAsset;
        const piece: SceneryPlacement = {
          asset,
          x: Math.round(bx - asset.w / 2),
          // A clump stands on its base; a patch lies centred on it.
          y: layer === "clump" ? by - asset.h + 2 : by - (asset.h >> 1),
          w: asset.w,
          h: asset.h,
          col,
          row,
        };
        if (!clear(field, footprint(piece, layer), terrain)) continue;
        if (reject(piece, bx, by)) continue;
        placed.set(gj * cols + gi, [piece, bx, by]);
        out.push(piece);
        break;
      }
    }
  return out;
}

/** The assets of each ground's layer. */
function poolsOf(
  assets: readonly SceneryAsset[],
  layer: SceneryLayer,
): Map<string, SceneryAsset[]> {
  const out = new Map<string, SceneryAsset[]>();
  for (const asset of assets) {
    if (asset.layer !== layer) continue;
    const list = out.get(asset.terrain);
    if (list === undefined) out.set(asset.terrain, [asset]);
    else list.push(asset);
  }
  return out;
}

/**
 * The scenery of a map. `featured` cells (objects and the map's own
 * decorations) stay bare; clumps also keep off `keep` boxes (the lone
 * trees of the doodad layer, which they never hide).
 */
export function placeScenery(
  map: GameMap,
  layout: GroundLayout,
  featured: ReadonlySet<number>,
  objects: readonly MapObject[],
  keep: readonly Box[] = [],
  assets: readonly SceneryAsset[] = SCENERY_ASSETS,
): Scenery {
  const field: Field = { map, layout, featured };
  // A flat patch may lie under the map's small passable decorations (a
  // crow among pebbles), which are drawn over it.
  const under = new Set(featured);
  for (const d of map.decorations ?? [])
    if (decorationKind(d.id)?.passable === true)
      for (const [x, y] of decorationCells(d)) under.delete(y * map.width + x);
  const patches = placeLayer(
    { map, layout, featured: under },
    "patch",
    poolsOf(assets, "patch"),
    () => false,
  );
  const loot = lootCells(map, objects);
  const water = bucketed(
    patches
      .filter((p) => POOL.test(p.asset.name))
      .map((p) => footprint(p, "patch")),
  );
  const trees = bucketed(keep);
  const clumps = placeLayer(
    field,
    "clump",
    poolsOf(assets, "clump"),
    (piece, bx, by) => {
      if (Math.abs((bx % CELL) - CELL / 2) < SCENERY.offCentre) return true;
      const box = footprint(piece, "clump");
      for (let cy = Math.floor(box.y0 / CELL); cy * CELL < box.y1; cy += 1)
        for (let cx = Math.floor(box.x0 / CELL); cx * CELL < box.x1; cx += 1)
          if (loot.has(cy * map.width + cx)) return true;
      if (trees.any(box)) return true;
      // Never a bush standing in a puddle.
      return water.any({ x0: bx - 16, y0: by - 12, x1: bx + 16, y1: by });
    },
  );
  return { patches, clumps };
}

/** Boxes found by the squares of a coarse grid. */
export function bucketed(boxes: readonly Box[]): { any(box: Box): boolean } {
  const SIDE = CELL * 2;
  const grid = new Map<string, Box[]>();
  const squares = (box: Box, visit: (key: string) => void): void => {
    for (let j = Math.floor(box.y0 / SIDE); j * SIDE < box.y1; j += 1)
      for (let i = Math.floor(box.x0 / SIDE); i * SIDE < box.x1; i += 1)
        visit(`${i},${j}`);
  };
  for (const box of boxes)
    squares(box, (key) => {
      const list = grid.get(key);
      if (list === undefined) grid.set(key, [box]);
      else list.push(box);
    });
  return {
    any(box) {
      let found = false;
      squares(box, (key) => {
        if (grid.get(key)?.some((other) => overlaps(box, other))) found = true;
      });
      return found;
    },
  };
}

/** A lone tree of the doodad layer (a canopy tree, trees.ts). */
const isLoneTree = (d: DoodadPlacement): boolean =>
  d.spec.key.startsWith("tree-");

/** A map's scenery, keeping off the lone trees among its doodads. */
export function mapScenery(
  map: GameMap,
  layout: GroundLayout,
  featured: ReadonlySet<number>,
  objects: readonly MapObject[],
  doodads: readonly DoodadPlacement[],
): Scenery {
  const trees = doodads
    .filter(isLoneTree)
    .map((d) => ({ x0: d.x, y0: d.y, x1: d.x + d.w, y1: d.y + d.h }));
  return placeScenery(map, layout, featured, objects, trees);
}

/**
 * The doodads drawn beside the scenery: a small one whose base falls under a
 * clump is left out (two pieces on one spot read as noise). Lone trees are
 * never left out.
 */
export function shownDoodads(
  doodads: readonly DoodadPlacement[],
  scenery: Scenery,
): DoodadPlacement[] {
  const under = bucketed(
    scenery.clumps.map((p) => ({
      x0: p.x,
      y0: p.y + Math.round(p.h * 0.2),
      x1: p.x + p.w,
      y1: p.y + p.h + 4,
    })),
  );
  return doodads.filter((d) => {
    if (isLoneTree(d)) return true;
    const x = d.x + d.w / 2;
    const y = d.y + d.h - 4;
    return !under.any({ x0: x - 1, y0: y - 1, x1: x + 1, y1: y + 1 });
  });
}
