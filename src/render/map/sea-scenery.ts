/**
 * Sea scenery (bead border_marches-bzc.201): small non-interactive things
 * strewn over open water so the sea looks less empty (the user: "more
 * flotsam and jetsam ... don't go overboard"): a gull sitting on the
 * water, kelp just under the surface, a small rock in a ring of foam.
 * Drawing only, like the land scenery (scenery.ts): no map data, rules,
 * hit testing or hover know them, and they are a pure function of the map,
 * so a game never changes them.
 *
 * Since bead bzc.242 (the user: "Most of the stuff floating on the sea is
 * just decoration. it is supposed to be resources") nothing here looks
 * like loot: the planks and barrels went to the Flotsam pickups, and the
 * pieces are capped at a third of the sea's pickups, so what floats is
 * mostly something to take.
 *
 * Every piece is drawn IN the water (sea-paint.ts: sunk at a waterline with
 * foam, a rock in its foam collar, a weed under the surface) and calmed
 * toward the water's colour, so none reads as a thing to take. Pieces keep
 * to open water away from the shore, off reefs, currents, objects and the
 * cells round them (loot and guards stay clear to read), and apart from
 * each other.
 */
import { CELL_PX } from "../../assets/manifest";
import { SEA_SCENERY_ASSETS } from "../../assets/sea-scenery";
import type { SeaSceneryAsset } from "../../assets/sea-scenery";
import type { GameMap } from "../../core/map/types";
import { SEA_PICKUP_TYPES } from "../../data/sea-objects";
import { openWaterAt } from "./ground";
import type { GroundLayout } from "./ground";
import { hash4 } from "./hash";
import { drift } from "./road";
import { seaBox, type SeaBake } from "./sea-paint";
import { seaKey } from "./sea-look";

const CELL = CELL_PX;

export const SEA_SCENERY = {
  /** Candidate spacing, px. */
  grid: { x: 140, y: 120 },
  /** Chance a candidate is kept, before the noise field. */
  share: 0.5,
  /** Two pieces of one look keep this far apart, px. */
  repeatGap: 400,
  /** A piece keeps this far inside open water (from the shore's foam). */
  shoreMargin: 14,
  /** Objects keep this many cells of bare water round them. */
  objectRing: 1,
  /** Share of the way to the water's colour. */
  calm: 0.22,
  /**
   * Pieces per sea pickup on the water (bead bzc.242): the pickups
   * outnumber the scenery about three to one.
   */
  perPickup: 1 / 3,
} as const;

/** The sea pickups on the map's water cells (as made). */
export function seaPickupCount(map: GameMap): number {
  return map.objects.filter(
    (o) =>
      map.cells[o.y * map.width + o.x]?.terrain === "water" &&
      SEA_PICKUP_TYPES.has(String(o.data["type"] ?? "")),
  ).length;
}

/** The most scenery pieces a map's sea gets: a third of its pickups. */
export function seaSceneryCap(map: GameMap): number {
  return Math.round(seaPickupCount(map) * SEA_SCENERY.perPickup);
}

export interface SeaSceneryPlacement {
  readonly asset: SeaSceneryAsset;
  readonly bake: SeaBake;
  readonly key: string;
  /** The painted copy's world rectangle. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** World y of its waterline (it sorts by it). */
  readonly waterY: number;
  readonly waterX: number;
}

const unit = (a: number, b: number, salt: number, seed: number): number =>
  hash4(a, b, salt, seed ^ 0x5ea5) / 0x1_0000_0000;

/** The painting of a piece (sea-paint.ts). */
export function seaSceneryBake(asset: SeaSceneryAsset): SeaBake {
  return {
    base: asset.key,
    w: asset.w,
    h: asset.h,
    mode: asset.mode,
    footX: Math.floor(asset.w / 2),
    footY: asset.h - 1,
    depth: asset.depth,
    calm: SEA_SCENERY.calm,
  };
}

/**
 * The sea scenery of a map. `featured` cells (the map's objects as made)
 * keep a ring of bare water; `reef` marks the cells of the sea reefs.
 */
export function placeSeaScenery(
  map: GameMap,
  layout: GroundLayout,
  featured: ReadonlySet<number>,
  reef: Uint8Array,
  assets: readonly SeaSceneryAsset[] = SEA_SCENERY_ASSETS,
): SeaSceneryPlacement[] {
  const { width, height } = map;
  const out: SeaSceneryPlacement[] = [];
  // The sea of a naval map only: lakes and dry maps draw as before.
  if (map.naval !== true || assets.length === 0) return out;
  // Cells nothing is strewn on: objects and the ring round them, currents.
  const kept = new Uint8Array(width * height);
  const R = SEA_SCENERY.objectRing;
  for (const i of featured) {
    const x = i % width;
    const y = Math.floor(i / width);
    for (let dy = -R; dy <= R; dy += 1)
      for (let dx = -R; dx <= R; dx += 1) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx >= 0 && cy >= 0 && cx < width && cy < height)
          kept[cy * width + cx] = 1;
      }
  }
  for (const c of map.currents ?? [])
    for (const [x, y] of c.cells) kept[y * width + x] = 1;
  const open = (i: number): boolean =>
    map.cells[i]?.terrain === "water" && reef[i] !== 1 && kept[i] !== 1;

  const G = SEA_SCENERY.grid;
  const cols = Math.ceil((width * CELL) / G.x);
  const rows = Math.ceil((height * CELL) / G.y);
  const total = assets.reduce((sum, a) => sum + a.weight, 0);
  const seed = map.seed;
  // The candidates, then a hashed draw of them up to the cap, so the
  // pieces spread over the whole sea.
  const cap = seaSceneryCap(map);
  const candidates: { gi: number; gj: number; bx: number; by: number }[] = [];
  for (let gj = 0; gj < rows; gj += 1)
    for (let gi = 0; gi < cols; gi += 1) {
      const bx = Math.round((gi + unit(gi, gj, 1, seed)) * G.x);
      const by = Math.round((gj + unit(gi, gj, 2, seed)) * G.y);
      const col = Math.floor(bx / CELL);
      const row = Math.floor(by / CELL);
      if (col >= width || row >= height || !open(row * width + col)) continue;
      const noise = drift(bx, by, CELL * 4, 31);
      if (unit(gi, gj, 3, seed) >= SEA_SCENERY.share * (0.6 + 0.8 * noise))
        continue;
      candidates.push({ gi, gj, bx, by });
    }
  const rank = (c: { gi: number; gj: number }): number =>
    unit(c.gi, c.gj, 5, seed);
  candidates.sort((a, b) => rank(a) - rank(b) || a.gj - b.gj || a.gi - b.gi);
  for (const { gi, gj, bx, by } of candidates) {
    if (out.length >= cap) break;
    let roll = unit(gi, gj, 4, seed) * total;
    let pick = assets.findIndex((a) => (roll -= a.weight) < 0);
    if (pick < 0) pick = 0;
    // A look already near is passed over for the next one.
    for (let k = 0; k < assets.length; k += 1) {
      const asset = assets[(pick + k) % assets.length] as SeaSceneryAsset;
      const near = out.some(
        (p) =>
          p.asset.key === asset.key &&
          (p.waterX - bx) ** 2 + (p.waterY - by) ** 2 <
            SEA_SCENERY.repeatGap ** 2,
      );
      if (!near) {
        pick = (pick + k) % assets.length;
        break;
      }
    }
    const asset = assets[pick] as SeaSceneryAsset;
    const bake = seaSceneryBake(asset);
    const box = seaBox(bake);
    const x = Math.round(bx - box.waterX);
    const y = Math.round(by - box.waterY);
    // The source's own rectangle, on open water clear of the shore.
    const sx0 = x + box.ox;
    const sy0 = y + box.oy;
    const corners: readonly (readonly [number, number])[] = [
      [sx0, sy0 + asset.h * 0.4],
      [sx0 + asset.w - 1, sy0 + asset.h * 0.4],
      [sx0, sy0 + asset.h - 1],
      [sx0 + asset.w - 1, sy0 + asset.h - 1],
      [bx, by + 6],
    ];
    if (
      corners.some(([wx, wy]) => {
        const cx = Math.floor(wx / CELL);
        const cy = Math.floor(wy / CELL);
        return (
          cx < 0 ||
          cy < 0 ||
          cx >= width ||
          cy >= height ||
          !open(cy * width + cx) ||
          !openWaterAt(layout, wx, wy, SEA_SCENERY.shoreMargin)
        );
      })
    )
      continue;
    out.push({
      asset,
      bake,
      key: seaKey(bake),
      x,
      y,
      w: box.w,
      h: box.h,
      waterX: bx,
      waterY: by,
    });
  }
  return out;
}
